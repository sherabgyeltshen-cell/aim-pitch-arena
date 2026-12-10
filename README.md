# AIM Pitch Arena

The AI judging stage for **NHDCL's AIM**. Teams formed in **Team Former** pitch their business ideas by voice or with images (slides, sketches, model photos). An AI judge scores each pitch against NHDCL's goals, and the leaderboard picks the winner.

## How it fits together

- **Front end:** `index.html` (static, no build step). Voice uses the browser's speech recognition, which works in Chrome, Edge and Safari.
- **Data:** the Team Former Supabase project (`nhdcl-team-former`). Teams and members are read live from `tf_attendees`. Pitches, scores and settings are stored in `pa_pitches`, `pa_config` and `pa_winner`. These tables have RLS turned on, and the app reaches them only through `pa_*` database functions, which check the Team Former admin token.
- **Sign-in:** the Team Former admin accounts (`tf_login`).
- **AI judge:** `api/judge.js` and `api/winner.js` are Vercel Functions. They use **Google Gemini on its free tier**, which needs no credit card. Put a free API key from aistudio.google.com in Vercel as `GEMINI_API_KEY`. Gemini Flash reads both the pitch text and the slide or model photos. The functions try `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.5-flash-lite` and `gemini-3.1-flash-lite` in that order. Without a key, they fall back to the Vercel AI Gateway, which needs a card on the Vercel account.

## Environment variables

| Name | Default |
| --- | --- |
| `GEMINI_API_KEY` | **required for the free AI judge** |
| `GEMINI_MODEL` | comma-separated list of models to try, in order (default as above) |
| `JUDGE_MODEL` / `JUDGE_VISION_MODEL` | AI Gateway fallback models: `nvidia/nemotron-3.5-lightning-free` and `anthropic/claude-haiku-5.5` |
| `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` | the Team Former project |
