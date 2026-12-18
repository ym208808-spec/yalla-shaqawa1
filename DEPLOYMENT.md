# Vercel static deployment

The game is a Vite static site and does not require a separate API server,
WebSocket service, or Vercel environment variable.

1. Import this repository into Vercel.
2. Use `npm run build` as the build command and `dist` as the output directory.
3. Deploy. The game stores player names, profiles, currency, and progress in the
   browser's local storage.

Local profiles are only available in the browser and device where they were
created. Multiplayer, cross-device accounts, and shared social/moderation
features require a server and are not available in this offline build.
