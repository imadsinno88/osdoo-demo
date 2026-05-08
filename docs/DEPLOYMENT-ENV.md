# Deployment environment (Osdoo)

## Frontend (Vite)

### Required: `VITE_API_BASE_URL`

- **Meaning:** Absolute origin of the Laravel application (scheme + host + optional port). The SPA appends `/api` internally for JSON requests; do not put `/api` twice in this value.
- **Example (local):** `http://127.0.0.1:8000`
- **Example (same server as the site):** `https://your-domain.com`
- **Example (API subdomain):** `https://api.your-domain.com`
- **Production:** Never ship a build with this missing. If it is unset, the app throws at startup when loading the API client, and relative `/storage/...` paths will not be turned into correct absolute URLs (images may appear broken until fixed).

### Rebuild after changes

Vite bakes `VITE_*` variables in at **build** time. After changing `.env` or CI secrets, run `npm run build` again and deploy the new `dist` output.

---

## Backend (Laravel)

### `APP_URL`

Set to the public URL of the Laravel app. Used for URL generation, storage links, and CORS-related behavior in many setups. It should match how clients reach the API (e.g. same value as the frontend’s `VITE_API_BASE_URL` origin when the API is the same host).

### Storage and media

Public disk assets are typically served under `/storage/...` on the Laravel host. The frontend resolves those paths to a full URL using the **origin** of `VITE_API_BASE_URL`, not the current browser origin, so split deployments (static site + API) still load images correctly when the env is set.

---

## Checklist

1. Set `VITE_API_BASE_URL` in the environment used for `npm run build`.
2. Set `APP_URL` (and storage/filesystem config) on Laravel.
3. Rebuild the frontend after any `VITE_*` change; redeploy `dist`.
4. Confirm the browser can call `VITE_API_BASE_URL` + `/api/...` and that storage URLs point at the same host serving files.
