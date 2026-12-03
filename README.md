# DreamShare frontend

Deploy this folder as a static site, or serve its contents with any static host. In `config.js`, set `window.DREAMSHARE_API_URL` to the backend origin (for example `https://your-api.vercel.app`), without a trailing slash. Set `window.DREAMSHARE_APP_DOWNLOAD_URL` to your public APK or app-store URL; the footer switches from its “coming soon” text to a download link. The backend must allow browser requests from the frontend origin through its `FRONTEND_ORIGIN` setting.
