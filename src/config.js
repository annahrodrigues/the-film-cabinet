// Address of the sync server (the Cloudflare Worker in /worker).
// Override it at build time with VITE_SYNC_URL, e.g. for local testing:
//   VITE_SYNC_URL=http://localhost:8787 npm run dev
// When empty, sign-in is hidden and everything stays in the browser only.
export const SYNC_URL = (import.meta.env.VITE_SYNC_URL ?? '').replace(/\/$/, '');
