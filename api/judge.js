import { rpc, askAI, cfgOf, parseJSON, arr, body } from "./_lib.js";

export const config = { maxDuration: 60 };

// POST { token, code, team, images: [base64 jpeg, ...] }
// Scores one team's saved pitch with the AI and saves the scorecard to Supabase.
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  try {
    const { token, code, team, images = [] } = await body(req);
    const me = await rpc("tf_me", { p_token: token || "" });
    if (!me || me.error) return res.status(401).json({ error: "auth" });

    const st = await rpc("pa_state", { p_token: token, p_code: code || "" });
    if (st.error) return res.status(400).json({ error: st.error });
    const t = (st.teams || []).find(x => x.team === Number(team));
    if (!t) return res.status(404).json({ error: "Team not found" });
    const cfg = cfgOf(st);
    const pics = (Array.isArray(images) ? images : []).filter(s => typeof s === "string" && s.length < 3_000_000).slice(0, 6);
    const transcript = String(t.transcript || "").trim();
    if (!transcript && !pics.length) return res.status(400).json({ error: "Record or type a pitch, or add images, first" });

    const ANCHORS = {
      alignment: "0-2 no link to any NHDCL goal; 3-4 loose or generic link; 5-6 clearly serves one goal; 7-8 directly serves one goal strongly or several well; 9-10 squarely advances core NHDCL goals with a clear line from idea to outcome",
      innovation: "0-2 already common or copied as-is; 3-4 small tweak of a known idea; 5-6 known idea applied freshly to NHDCL; 7-8 original approach for Bhutan; 9-10 genuinely new and inventive",
      feasibility: "0-2 not workable in Bhutan or no plan; 3-4 big unaddressed blockers (cost, skills, approvals, supply); 5-6 workable but key costs or steps missing; 7-8 realistic plan with rough cost and steps; 9-10 clear low-risk plan, costed, could pilot within a year",
      impact: "0-2 negligible benefit; 3-4 small or unclear benefit; 5-6 real benefit for some residents or one NHDCL function; 7-8 large benefit for many residents or clear savings or revenue; 9-10 transformative and measurable",
      clarity: "0-2 confusing or incomplete; 3-4 hard to follow; 5-6 understandable with gaps; 7-8 clear problem, solution and ask; 9-10 compelling and well structured, visuals support it"
    };
    const others = (st.teams || []).filter(x => x.result && x.team !== t.team).slice(0, 8)
      .map(x => `- ${x.name || "Team " + x.team} (${x.idea || "idea not given"}): total ${x.result.total}; ${cfg.rubric.map(r => r.k + " " + (Number(x.result.scores?.[r.k]) || 0).toFixed(1)).join(", ")}`).join("\n");
    const words = (transcript.match(/\S+/g) || []).length;
    const prompt = `You are the impartial head judge at "NHDCL's AIM", a business-idea pitch event.
NHDCL (National Housing Development Corporation Ltd) is Bhutan's state-owned housing company. It builds and rents affordable homes to Bhutanese families, manages housing colonies and estates across the dzongkhags, and maintains its buildings. Ideas are judged for Bhutan: a small market, mountain terrain, imported building materials, cold winters, monsoon rains and landslides, limited budgets, Gross National Happiness values, and staff who may be new to digital tools.

NHDCL goals:
${cfg.goals.map((g, i) => `${i + 1}. ${g}`).join("\n")}

How to score: ${pics.length ? "first read the attached images (slides, sketches or photos of a model) and note what they show. Then, " : ""}for each criterion write one short line of evidence from the pitch (what the team actually said or showed), then give a score from 0 to 10 (one decimal) using the bands below. Most decent pitches land between 4 and 7; give 8 or more only with clear evidence, and below 3 when the pitch does not address the criterion at all. Judge the idea, not polish or length. The transcript comes from speech recognition: fix obvious mishearings and judge the meaning. If something was not said, do not assume it.
Criteria:
${cfg.rubric.map(r => `- ${r.k} (${r.n}, weight ${r.w}%): ${ANCHORS[r.k] || "0-2 very weak; 3-4 weak; 5-6 adequate; 7-8 strong; 9-10 exceptional"}`).join("\n")}
${others ? `\nTeams already scored, for consistency (score this team on the same scale; do not copy their numbers):\n${others}\n` : ""}
Team: ${t.name || "Team " + t.team}
Members: ${(t.members || []).join(", ") || "not given"}
Idea title: ${t.idea || "not given"}
Pitch transcript (${words} words):
"""${transcript || "(no spoken pitch; judge from the images)"}"""
${pics.length ? `${pics.length} image(s) are attached.` : "No images were shown."}

Reply with JSON only, in this shape:
{"criteria":{${cfg.rubric.map(r => `"${r.k}":{"evidence":"one line","score":0}`).join(",")}},"summary":"2-3 sentence verdict a judge would say aloud","goals_matched":["goal text"],"strengths":["..."],"risks":["biggest practical risks in Bhutan"],"questions":["2-3 sharp judge questions"],"visual_notes":"what the images show, or empty"}`;

    const { text, model } = await askAI(prompt, pics, 4000);
    const out = parseJSON(text);
    const scores = {}, evidence = {};
    for (const r of cfg.rubric) {
      const c = out.criteria?.[r.k] || {};
      const v = c.score ?? out.scores?.[r.k];
      scores[r.k] = Math.round(Math.max(0, Math.min(10, Number(v) || 0)) * 10) / 10;
      evidence[r.k] = String(c.evidence || "").slice(0, 240);
    }
    const total = Math.round(cfg.rubric.reduce((s, r) => s + (scores[r.k] / 10) * (Number(r.w) || 0), 0));
    const result = {
      scores, evidence, total,
      summary: String(out.summary || "").slice(0, 1200),
      goals_matched: arr(out.goals_matched), strengths: arr(out.strengths),
      risks: arr(out.risks), questions: arr(out.questions),
      visual_notes: String(out.visual_notes || "").slice(0, 1200),
      images: pics.length, model, by: me.username, at: Date.now()
    };
    const saved = await rpc("pa_save_result", { p_token: token, p_code: st.code, p_team: t.team, p_result: result });
    if (saved.error) return res.status(400).json({ error: saved.error });
    return res.status(200).json({ ok: true, result });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e).slice(0, 300) });
  }
}
