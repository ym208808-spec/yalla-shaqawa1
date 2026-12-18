# Online deployment

The Vite frontend is hosted on Vercel, while the Express/WebSocket game server runs
on Railway. Vercel serves the static frontend; Railway is required for multiplayer
WebSockets and the persistent server process.

## Railway backend

1. Create a Railway service from this repository. `railway.json` configures the
   build, start command, and `/api/health` health check.
2. Add a Railway Volume mounted at `/app/.sanaland-data` so accounts and game data
   survive service restarts.
3. Set `DATA_DIR=/app/.sanaland-data` and `APP_ORIGIN` to the exact Vercel site
   origin, such as `https://your-game.vercel.app`. Separate multiple allowed
   origins with commas.
4. Generate a public domain for the Railway service and confirm that
   `https://<railway-domain>/api/health` returns JSON with `"ok": true`.

## Vercel frontend

Import the same repository into Vercel and use the Vite defaults (`npm run build`,
output directory `dist`). Set the `VITE_API_URL` environment variable to the
Railway public origin, without a trailing slash, then redeploy. The frontend uses
this value for all API and WebSocket connections; if it is unset, it uses the
current site origin for local or single-origin hosting.
