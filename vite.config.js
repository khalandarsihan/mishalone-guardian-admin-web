import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// admin-web is a standalone client (its own repo, its own dev server) that
// authenticates against the mishalone_guardian Frappe backend over
// Authorization: token {api_key}:{api_secret} — see src/api/client.js, not
// a session cookie. That alone doesn't avoid CORS preflights though: a
// cross-origin OPTIONS preflight reaches Frappe's site-resolution step
// (frappe/app.py's init_request) BEFORE any CORS header is ever set, and a
// preflight never carries the app's own X-Frappe-Site-Name header (only
// lists it in Access-Control-Request-Headers) — so on a shared multi-site
// bench with no site directory literally named "localhost", the preflight
// 404s on site resolution itself and the browser never sends the real
// request. Proxying /api (+ /files, /private for Attach-field links) to
// the bench here, the same way apps/mishalone/frontend's proxyOptions.js
// does, sidesteps this entirely in dev: same-origin requests are never
// preflighted at all, regardless of what headers they carry. The proxy
// itself sets X-Frappe-Site-Name so the bench still knows which site to
// route to. Production (a real VITE_API_BASE_URL, genuinely cross-origin)
// relies on guardian.mishalone.com's site_config.json allow_cors instead.
export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, process.cwd(), "");
	const target = env.VITE_DEV_PROXY_TARGET || "http://localhost:8000";
	const siteName = env.VITE_FRAPPE_SITE_NAME || "guardian.mishalone.com";

	const withSiteHeader = {
		target,
		changeOrigin: true,
		configure(proxy) {
			proxy.on("proxyReq", (proxyReq) => {
				proxyReq.setHeader("X-Frappe-Site-Name", siteName);
			});
		},
	};

	return {
		plugins: [react()],
		server: {
			host: true,
			port: 5173,
			proxy: {
				"/api": withSiteHeader,
				"/files": withSiteHeader,
				"/private": withSiteHeader,
			},
		},
	};
});
