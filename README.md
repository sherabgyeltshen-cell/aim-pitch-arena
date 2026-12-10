# AIM Pitch Arena

The AI judging stage for **NHDCL's AIM**. Teams formed in **Team Former** pitch their business ideas by voice or with images (slides, sketches, model photos). An AI judge scores each pitch against NHDCL's goals, and the leaderboard picks the winner.

## How it fits together

- **Front end:** `index.html` (static, no build step). Voice uses the browser's speech recognition, which works in Chrome, Edge and Safari.
- **Data:** the Team Former Supabase project (`nhdcl-team-former`). Teams and members are read live from `tf_attendees`. Pitches, scores and settings are stored in `pa_pitches`, `pa_config` and `pa_winner`. These tables have RLS turned on, and the app reaches them only through `pa_*` database functions, which check the Team Former admin token.
- **Sign-in:** the Team Former admin accounts (`tf_login`).
- **AI judge:** `api/judge.js` and `api/winner.js` are Vercel Functions. Text pitches and the winner decision use the free `nvidia/nemotron-3.5-lightning-free` model through the Vercel AI Gateway. Pitches with images use `anthropic/claude-haiku-5.5` (`JUDGE_VISION_MODEL`), which can read images and costs a fraction of a cent per pitch. Both and authenticate with the project's Vercel OIDC token, so no API key is needed.

## Optional environment variables

| Name | Default |
| --- | --- |
| `JUDGE_MODEL` | `nvidia/nemotron-3.5-lightning-free` (free) |
| `AI_GATEWAY_API_KEY` | not set (OIDC is used instead) |
| `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` | the Team Former project |
# AIM Pitch Arena

The AI judging stage for **NHDCL's AIM**. Teams formed in **Team Former** pitch their business ideas by voice or with images (slides, sketches, model photos). An AI judge scores each pitch against NHDCL's goals, and the leaderboard picks the winner.

## How it fits together

- **Front end:** `index.html` (static, no build step). Voice uses the browser's speech recognition, which works in Chrome, Edge and Safari.
- **Data:** the Team Former Supabase project (`nhdcl-team-former`). Teams and members are read live from `tf_attendees`. Pitches, scores and settings are stored in `pa_pitches`, `pa_config` and `pa_winner`. These tables have RLS turned on, and the app reaches them only through `pa_*` database functions, which check the Team Former admin token.
- **Sign-in:** the Team Former admin accounts (`tf_login`).
- **AI judge:** `api/judge.js` and `api/winner.js` are Vercel Functions. They call `anthropic/claude-sonnet-5.5` through the Vercel AI Gateway, and authenticate with the project's Vercel OIDC token, so no API key is needed.

## Optional environment variables

| Name | Default |
| --- | --- |
| `JUDGE_MODEL` | `anthropic/claude-sonnet-5.5` |
| `AI_GATEWAY_API_KEY` | not set (OIDC is used instead) |
| `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` | the Team Former project |
