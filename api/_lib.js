// Shared server helpers. The Supabase URL and publishable key are public values;
// every Pitch Arena database function checks the Team Former admin token itself.
export const SB_URL = process.env.SUPABASE_URL || "https://xkmcmzqadwbvstrkomfm.supabase.co";
export const SB_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_6I3tw_V107xV4FTLdm3WZg_CVOvXBLJ";
import { generateText } from "ai";

// AI judge engine.
// Default: Google Gemini on its free tier (no credit card). Set GEMINI_API_KEY in Vercel.
// Gemini Flash models read text and images. They are tried in order, so the judge
// keeps working if one model is busy or not on the free plan.
const GEMINI_KEY = process.env.GEMINI_API_KEY || "";
const GEMINI_MODELS = (process.env.GEMINI_MODEL || "gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite")
  .split(",").map(s => s.trim()).filter(Boolean);
// Fallback when no Gemini key is set: Vercel AI Gateway (needs a card on the Vercel account).
export const MODEL = process.env.JUDGE_MODEL || "nvidia/nemotron-3.5-lightning-free";
export const VISION_MODEL = process.env.JUDGE_VISION_MODEL || "anthropic/claude-haiku-5.5";

async function gemini(prompt, images, maxTokens) {
  const parts = [{ text: prompt }, ...images.map(d => ({ inline_data: { mime_type: "image/jpeg", data: d.replace(/^data:[^,]+,/, "") } }))];
  let lastErr = "";
  for (const model of GEMINI_MODELS) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_KEY },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.3, maxOutputTokens: maxTokens }
      })
    });
    const j = await r.json().catch(() => ({}));
    if (r.ok) {
      const text = (j.candidates?.[0]?.content?.parts || []).filter(p => !p.thought && p.text).map(p => p.text).join("");
      if (text) return { text, model: "google/" + model };
      lastErr = `${model}: empty reply (${j.candidates?.[0]?.finishReason || "no candidates"})`;
      continue;
    }
    const msg = j.error?.message || `HTTP ${r.status}`;
    if (r.status === 400 && /api key/i.test(msg)) throw new Error("The Gemini API key in Vercel is not valid — check GEMINI_API_KEY");
    if (r.status === 403) throw new Error("Gemini refused the key (403): " + msg.slice(0, 160));
    lastErr = `${model}: ${msg.slice(0, 160)}`;
    // 404 (model not available), 429 (free-tier limit) and 5xx: try the next model.
  }
  if (/429|quota|RESOURCE_EXHAUSTED/i.test(lastErr)) throw new Error("Gemini's free limit is used up for now — wait a minute and press Judge again");
  throw new Error("Gemini could not judge: " + lastErr);
}

// Asks the AI judge. Returns { text, model }.
export async function askAI(prompt, images = [], maxTokens = 4000) {
  if (GEMINI_KEY) return gemini(prompt, images, maxTokens);
  const model = images.length ? VISION_MODEL : MODEL;
  const { text } = await generateText({
    model, maxOutputTokens: maxTokens + 2000,
    messages: [{ role: "user", content: [{ type: "text", text: prompt },
      ...images.map(d => ({ type: "file", mediaType: "image/jpeg", data: d.replace(/^data:[^,]+,/, "") }))] }]
  });
  return { text, model };
}

export const DEF = {
  goals: [
    "Affordable and adequate housing for Bhutanese families",
    "Efficient facility and estate management of NHDCL properties",
    "Sustainable, climate-resilient and green construction",
    "Digital transformation and AI in NHDCL operations",
    "Financial sustainability and new revenue for NHDCL",
    "Tenant wellbeing, safety and community life"
  ],
  rubric: [
    { k: "alignment", n: "Alignment with NHDCL goals", w: 30 },
    { k: "innovation", n: "Innovation and originality", w: 20 },
    { k: "feasibility", n: "Feasibility and cost in Bhutan", w: 20 },
    { k: "impact", n: "Impact on residents and NHDCL", w: 20 },
    { k: "clarity", n: "Pitch clarity and visuals", w: 10 }
  ]
};

export async function rpc(fn, args) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: SB_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(args)
  });
  if (!r.ok) throw new Error(`Database error ${r.status}`);
  return r.json();
}

export function cfgOf(state) {
  const c = state.config || {};
  return {
    goals: Array.isArray(c.goals) && c.goals.length ? c.goals : DEF.goals,
    rubric: Array.isArray(c.rubric) && c.rubric.length ? c.rubric : DEF.rubric
  };
}

// Reasoning models may think aloud before the JSON, so strip <think> blocks and
// code fences, then take the last parseable {...} object in the reply.
export function parseJSON(text) {
  const s = String(text || "").replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/```(?:json)?/gi, "");
  const end = s.lastIndexOf("}");
  for (let i = s.lastIndexOf("{", end); i >= 0; i = s.lastIndexOf("{", i - 1)) {
    try { const v = JSON.parse(s.slice(i, end + 1)); if (v && typeof v === "object") return v; } catch {}
  }
  throw new Error("The AI did not return a scorecard — try Judge again");
}

export const arr = v => [].concat(v || []).map(x => String(x)).slice(0, 8);

// Reads the JSON body whether or not the platform already parsed it.
export async function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  let raw = "";
  for await (const chunk of req) raw += chunk;
  try { return JSON.parse(raw || "{}"); } catch { return {}; }
}
