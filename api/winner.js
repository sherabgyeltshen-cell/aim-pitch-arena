import { generateText } from "ai";
import { rpc, MODEL, cfgOf, parseJSON, arr, body } from "./_lib.js";

export const config = { maxDuration: 60 };

// POST { token, code } — asks the AI head judge to confirm the winner and saves it.
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  try {
    const { token, code } = await body(req);
    const me = await rpc("tf_me", { p_token: token || "" });
    if (!me || me.error) return res.status(401).json({ error: "auth" });
    const st = await rpc("pa_state", { p_token: token, p_code: code || "" });
    if (st.error) return res.status(400).json({ error: st.error });
    const cfg = cfgOf(st);
    const ranked = (st.teams || []).filter(t => t.result).sort((a, b) =>
      b.result.total - a.result.total || (b.result.scores?.alignment || 0) - (a.result.scores?.alignment || 0));
    if (ranked.length < 2) return res.status(400).json({ error: "Judge at least two teams first" });

    const name = t => t.name || `Team ${t.team}`;
    const { text } = await generateText({
      model: MODEL,
      maxOutputTokens: 1200,
      prompt: `You are the head judge of NHDCL's AIM business-idea pitch event (National Housing Development Corporation Ltd, Bhutan).
NHDCL goals: ${cfg.goals.join("; ")}.
Each team was scored out of 100 with weights: ${cfg.rubric.map(x => `${x.n} ${x.w}%`).join(", ")}.
Teams:
${ranked.map(t => `- ${name(t)} | idea: ${t.idea || "n/a"} | total ${t.result.total} | scores ${JSON.stringify(t.result.scores)} | verdict: ${t.result.summary}`).join("\n")}
Confirm the winner. Normally the highest total wins; if totals are within 2 points, decide by alignment with NHDCL goals and real-world feasibility, and say so.
Reply JSON only: {"winner":"team name","reason":"3-4 sentences an MC can read aloud","runners":["2nd: team — one line","3rd: team — one line"],"note":"tie-break note or empty"}`
    });
    const out = parseJSON(text);
    const data = {
      winner: String(out.winner || name(ranked[0])).slice(0, 80),
      reason: String(out.reason || "").slice(0, 1500),
      runners: arr(out.runners), note: String(out.note || "").slice(0, 600),
      by: me.username, at: Date.now()
    };
    const saved = await rpc("pa_save_winner", { p_token: token, p_code: st.code, p_data: data });
    if (saved.error) return res.status(400).json({ error: saved.error });
    return res.status(200).json({ ok: true, winner: data });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e).slice(0, 300) });
  }
}
