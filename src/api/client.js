/**
 * Thin fetch wrapper around the mishalone_guardian Frappe backend.
 *
 * Auth is Authorization: token {api_key}:{api_secret} (see AuthContext's
 * signIn), not a session cookie — admin-web is a standalone client whose
 * dev server (and any production deploy) is a different origin than the
 * Frappe backend, so there's no shared cookie jar the way
 * apps/mishalone/frontend's same-origin-served SPA has. Mirrors
 * mishalone-mobile's src/api/client.ts for the same reason.
 *
 * X-Frappe-Site-Name tells Frappe which site to resolve on the shared bench
 * (guardian.mishalone.com is one central multi-tenant site, not one site
 * per school) — same header mishalone-mobile sends, for the same reason.
 */
// Empty by default: relative paths hit this same origin, which vite.config.js
// proxies to the bench in dev (no CORS, no preflight) and which a production
// deploy is expected to front the same way. Set VITE_API_BASE_URL only for a
// build that talks to a genuinely different origin (relies on the backend's
// allow_cors, see vite.config.js's own comment).
const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "";
const SITE_NAME = import.meta.env.VITE_FRAPPE_SITE_NAME ?? "guardian.mishalone.com";

const CREDENTIALS_KEY = "guardian_admin_credentials";

let credentials = null;

export function setApiCredentials(apiKey, apiSecret) {
	credentials = { apiKey, apiSecret };
	localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(credentials));
}

export function loadPersistedCredentials() {
	const stored = localStorage.getItem(CREDENTIALS_KEY);
	if (stored) credentials = JSON.parse(stored);
	return credentials;
}

export function clearApiCredentials() {
	credentials = null;
	localStorage.removeItem(CREDENTIALS_KEY);
}

export function hasCredentials() {
	return credentials !== null;
}

function authHeaders() {
	const headers = { "X-Frappe-Site-Name": SITE_NAME };
	if (credentials) headers.Authorization = `token ${credentials.apiKey}:${credentials.apiSecret}`;
	return headers;
}

/** Same reasoning as apps/mishalone/frontend's frappeClient.js: only
 * `_server_messages` is a deliberate frappe.throw()'s own clean text —
 * `exception`/`exc_type` are framework internals (bare exception class
 * name, or a full traceback string when "Allow Error Traceback" is on),
 * never fit to show a school admin. */
function extractServerMessage(payload) {
	const serverMessages = payload?._server_messages;
	if (typeof serverMessages !== "string") return null;
	try {
		const messages = JSON.parse(serverMessages);
		if (Array.isArray(messages)) {
			for (const raw of messages) {
				if (typeof raw !== "string") continue;
				const parsed = JSON.parse(raw);
				if (parsed?.message) return parsed.message;
			}
		}
	} catch {
		// Malformed/unexpected shape — nothing safe to extract.
	}
	return null;
}

const GENERIC_ERROR_MESSAGE = "Something went wrong. Please try again.";

export class FrappeApiError extends Error {
	constructor(message, { status, excType, payload } = {}) {
		super(message);
		this.name = "FrappeApiError";
		this.status = status;
		this.excType = excType;
		this.payload = payload;
	}
}

/**
 * A 401 on any authenticated request means the stored key/secret is dead —
 * self-heals by clearing it (mirrors mishalone-mobile's client.ts) rather
 * than leaving a permanently-broken token attached to every future request.
 */
let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
	onUnauthorized = fn;
}

async function request(method, path, { params, body } = {}) {
	const url = new URL(BASE_URL + path, window.location.origin);
	if (params) {
		for (const [key, value] of Object.entries(params)) {
			if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, value);
		}
	}

	const headers = { Accept: "application/json", ...authHeaders() };
	if (body !== undefined) headers["Content-Type"] = "application/json";

	let response;
	try {
		response = await fetch(url.toString(), {
			method,
			headers,
			body: body !== undefined ? JSON.stringify(body) : undefined,
		});
	} catch {
		throw new FrappeApiError("Couldn't connect. Please check your connection and try again.", {
			status: 0,
		});
	}

	const text = await response.text();
	const payload = text ? JSON.parse(text) : undefined;

	if (response.status === 401) {
		clearApiCredentials();
		onUnauthorized();
	}

	if (!response.ok) {
		throw new FrappeApiError(extractServerMessage(payload) ?? GENERIC_ERROR_MESSAGE, {
			status: response.status,
			excType: payload?.exc_type,
			payload,
		});
	}

	if (payload && typeof payload === "object") {
		if ("message" in payload) return payload.message;
		if ("data" in payload) return payload.data;
	}
	return payload;
}

export const client = {
	get: (path, params) => request("GET", path, { params }),
	post: (path, body) => request("POST", path, { body }),
};
