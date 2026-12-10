import { generateText } from "ai";
import { rpc, MODEL, VISION_MODEL, cfgOf, parseJSON, arr, body } from "./_lib.js";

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

    const prompt = `You are the impartial AI judge at "NHDCL's AIM", a business-idea pitch event for the National Housing Development Corporation Ltd (NHDCL), Bhutan.
NHDCL goals:
${cfg.goals.map((g, i) => `${i + 1}. ${g}`).join("\n")}

Score this team on each criterion from 0 to 10 (decimals allowed). Be fair, specific and consistent; a vague or off-goal idea scores low on alignment. Do not reward length. If the transcript has speech-recognition errors, judge the meaning.
Criteria (key: name): ${cfg.rubric.map(r => `${r.k}: ${r.n}`).join("; ")}

Team: ${t.name || "Team " + t.team}
Members: ${(t.members || []).join(", ") || "not given"}
Idea title: ${t.idea || "not given"}
Pitch transcript:
"""${transcript || "(no spoken pitch; judge from the images)"}"""
${pics.length ? `${pics.length} image(s) are attached: slides, sketches or photos of a model. Read them and use what they show.` : "No images."}

Reply with JSON only, in this shape:
{"scores":{${cfg.rubric.map(r => `"${r.k}":0`).join(",")}},"summary":"2-3 sentence verdict","goals_matched":["goal text"],"strengths":["..."],"risks":["..."],"questions":["question a judge would ask"],"visual_notes":"what the images show, or empty"}`;

    const model = pics.length ? VISION_MODEL : MODEL;
    const { text } = await generateText({
      model,
      maxOutputTokens: 6000,
      messages: [{
        role: "user",
        content: [
          { type: "text", text: prompt },
          ...pics.map(d => ({ type: "file", mediaType: "image/jpeg", data: d.replace(/^data:[^,]+,/, "") }))
        ]
      }]
    });
    const out = parseJSON(text);
    const scores = {};
    for (const r of cfg.rubric) scores[r.k] = Math.max(0, Math.min(10, Number(out.scores?.[r.k]) || 0));
    const total = Math.round(cfg.rubric.reduce((s, r) => s + (scores[r.k] / 10) * (Number(r.w) || 0), 0));
    const result = {
      scores, total,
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
import { generateText } from "ai";
import { rpc, MODEL, cfgOf, parseJSON, arr, body } from "./_lib.js";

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

    const prompt = `You are the impartial AI judge at "NHDCL's AIM", a business-idea pitch event for the National Housing Development Corporation Ltd (NHDCL), Bhutan.
NHDCL goals:
${cfg.goals.map((g, i) => `${i + 1}. ${g}`).join("\n")}

Score this team on each criterion from 0 to 10 (decimals allowed). Be fair, specific and consistent; a vague or off-goal idea scores low on alignment. Do not reward length. If the transcript has speech-recognition errors, judge the meaning.
Criteria (key: name): ${cfg.rubric.map(r => `${r.k}: ${r.n}`).join("; ")}

Team: ${t.name || "Team " + t.team}
Members: ${(t.members || []).join(", ") || "not given"}
Idea title: ${t.idea || "not given"}
Pitch transcript:
"""${transcript || "(no spoken pitch; judge from the images)"}"""
${pics.length ? `${pics.length} image(s) are attached: slides, sketches or photos of a model. Read them and use what they show.` : "No images."}

Reply with JSON only, in this shape:
{"scores":{${cfg.rubric.map(r => `"${r.k}":0`).join(",")}},"summary":"2-3 sentence verdict","goals_matched":["goal text"],"strengths":["..."],"risks":["..."],"questions":["question a judge would ask"],"visual_notes":"what the images show, or empty"}`;

    const { text } = await generateText({
      model: MODEL,
      maxOutputTokens: 2500,
      messages: [{
        role: "user",
        content: [
          { type: "text", text: prompt },
          ...pics.map(d => ({ type: "file", mediaType: "image/jpeg", data: d.replace(/^data:[^,]+,/, "") }))
        ]
      }]
    });
    const out = parseJSON(text);
    const scores = {};
    for (const r of cfg.rubric) scores[r.k] = Math.max(0, Math.min(10, Number(out.scores?.[r.k]) || 0));
    const total = Math.round(cfg.rubric.reduce((s, r) => s + (scores[r.k] / 10) * (Number(r.w) || 0), 0));
    const result = {
      scores, total,
      summary: String(out.summary || "").slice(0, 1200),
      goals_matched: arr(out.goals_matched), strengths: arr(out.strengths),
      risks: arr(out.risks), questions: arr(out.questions),
      visual_notes: String(out.visual_notes || "").slice(0, 1200),
      images: pics.length, by: me.username, at: Date.now()
    };
    const saved = await rpc("pa_save_result", { p_token: token, p_code: st.code, p_team: t.team, p_result: result });
    if (saved.error) return res.status(400).json({ error: saved.error });
    return res.status(200).json({ ok: true, result });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e).slice(0, 300) });
  }
}
