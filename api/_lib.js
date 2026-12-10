// Shared server helpers. The Supabase URL and publishable key are public values;
// every Pitch Arena database function checks the Team Former admin token itself.
export const SB_URL = process.env.SUPABASE_URL || "https://xkmcmzqadwbvstrkomfm.supabase.co";
export const SB_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_6I3tw_V107xV4FTLdm3WZg_CVOvXBLJ";
// Free model (no cost per token) for text pitches and the winner decision.
export const MODEL = process.env.JUDGE_MODEL || "nvidia/nemotron-3.5-lightning-free";
// The free model cannot see images, so pitches with slides/photos use the
// cheapest vision model (a fraction of a cent, covered by Vercel's free monthly AI credit).
export const VISION_MODEL = process.env.JUDGE_VISION_MODEL || "anthropic/claude-haiku-5.5";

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
