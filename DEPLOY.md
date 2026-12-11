# Deploying Sanad

Sanad ships as **one Docker image**: FastAPI serves the API and the built React app on `$PORT` (default 10000). The image holds no ML model, and the demo index is pre-computed, so it starts in seconds and stays around 125 MB of RAM. That fits **Render's free web service** (512 MB RAM, 0.1 CPU, no credit card).

The only secret is `GEMINI_API_KEY`, a free key from https://aistudio.google.com/apikey. You enter it in the Render dashboard; it is never committed.

## Render (free)

The repository contains a Blueprint (`render.yaml`): one free Docker web service in Frankfurt, with a health check on `/api/health`.

1. Go to https://dashboard.render.com and **sign up with GitHub**. No card is needed for the free plan.
2. Click **New** (top right), then **Blueprint**.
3. **Connect the `sanad` repository.** If it isn't listed, click *Configure account* and give Render access to it.
4. Render reads `render.yaml` and shows one service, **sanad** (Docker, Free, Frankfurt). Enter a Blueprint name (e.g. `sanad`).
5. In the environment section, paste your key into **`GEMINI_API_KEY`**. The other variables (`GEMINI_MODEL=gemini-3.5-flash-lite`, `GEMINI_FALLBACK_MODEL=gemini-3.5-flash`, `VITE_UPWORK_URL`) are already filled in.
6. Click **Apply**. The first build takes about 5–8 minutes: it builds the frontend, installs the Python packages and copies the index.
7. When the service shows **Live**, open its URL, `https://sanad-xxxx.onrender.com`. Check that:
   - `https://<service>.onrender.com/api/health` returns `{"status":"ok","documents":4}`
   - clicking a suggested question gives an instant cited answer (it's pre-computed)
   - asking your own question, e.g. *"Quelle est la tolérance de retard à l'arrivée ?"*, gives a cited answer in a second or two.

Every push to `main` redeploys automatically (`autoDeploy: true`). To change a variable later, open the service, then **Environment**, then **Save, rebuild and deploy**.

**Footer links:** `VITE_UPWORK_URL` and `VITE_PORTFOLIO_URL` are read when the frontend is built. Render passes service environment variables to the Docker build as build arguments of the same name. Add `VITE_PORTFOLIO_URL` in **Environment** if you want a portfolio link.

### Keep it awake

A free Render service sleeps after 15 minutes without traffic, and the next visitor then waits about a minute. A free external ping every 10 minutes keeps it awake. One service running all month (about 730 hours) fits inside Render's 750 free instance hours.

1. Sign up at https://cron-job.org (free).
2. Click **Create cronjob**:
   - **Title:** `sanad keep-alive`
   - **URL:** `https://<service>.onrender.com/api/health`
   - **Schedule:** every **10 minutes**
3. Save. `/api/health` is cheap: it makes no LLM or embedding call and doesn't count against the Gemini quota.

### If something goes wrong

- **Build fails:** open the service, then **Events**, then the failed deploy's logs. The GitHub Actions workflow (`.github/workflows/ci.yml`) builds the same image on every push, so a broken Dockerfile shows up there first.
- **Answers fail with "busy" or "rate limit":** the Gemini free-tier quota is used up for the day or minute. Suggested questions keep working, because they're pre-computed. Wait, or enable billing on the Google AI Studio project.
- **Upload fails:** uploads need the embedding API. The free tier counts each text in a batch, so a 20-page PDF can take up to a minute while the app backs off.

## Run the image locally

```bash
docker build -t sanad .
docker run -p 10000:10000 -e GEMINI_API_KEY=your-key sanad
# open http://localhost:10000
```

To smoke-test it: `cd frontend && BASE_URL=http://localhost:10000 npx playwright test`.

## Other hosts

Any host that runs a Docker image with at least 256 MB of RAM works. Set `GEMINI_API_KEY`, expose `$PORT` and point the health check at `/api/health`. The server runs one Uvicorn worker and keeps rate limits and upload sessions in memory, so run a single instance.
