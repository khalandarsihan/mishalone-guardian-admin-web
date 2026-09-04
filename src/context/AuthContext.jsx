import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
	clearApiCredentials,
	hasCredentials,
	loadPersistedCredentials,
	setApiCredentials,
	setUnauthorizedHandler,
} from "../api/client";
import { adminLogin, getCurrentUser } from "../api/auth";

const SESSION_KEY = "guardian_admin_session";

const AuthContext = createContext(undefined);

function readCachedSession() {
	try {
		const raw = localStorage.getItem(SESSION_KEY);
		return raw ? JSON.parse(raw) : null;
	} catch {
		return null;
	}
}

function writeCachedSession(session) {
	if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
	else localStorage.removeItem(SESSION_KEY);
}

export function AuthProvider({ children }) {
	const [session, setSession] = useState(null);
	const [institution, setInstitution] = useState(null);
	const [status, setStatus] = useState("loading"); // "loading" | "idle" | "error"
	const [error, setError] = useState(null);

	const applySession = useCallback((userData) => {
		const next = {
			user: userData.user,
			fullName: userData.full_name,
			roles: userData.roles,
			institutions: userData.institutions ?? [],
		};
		setSession(next);
		writeCachedSession(next);
		setInstitution((current) => current ?? next.institutions[0]?.name ?? null);
		return next;
	}, []);

	// Boot: restore a persisted session without forcing a re-login every
	// page load, but always re-verify against the backend (roles/institution
	// access can change server-side between visits).
	useEffect(() => {
		let cancelled = false;
		(async () => {
			loadPersistedCredentials();
			if (!hasCredentials()) {
				setStatus("idle");
				return;
			}
			try {
				const userData = await getCurrentUser();
				if (cancelled) return;
				applySession(userData);
				setStatus("idle");
			} catch {
				if (cancelled) return;
				clearApiCredentials();
				writeCachedSession(null);
				setStatus("idle");
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [applySession]);

	const signOut = useCallback(() => {
		clearApiCredentials();
		writeCachedSession(null);
		setSession(null);
		setInstitution(null);
		setStatus("idle");
	}, []);

	// A stale/invalid token surfaces as a 401 on any authenticated call, not
	// just at login — self-heal by signing out so the UI drops back to the
	// login screen instead of repeatedly failing.
	useEffect(() => {
		setUnauthorizedHandler(() => signOut());
	}, [signOut]);

	const signIn = useCallback(
		async (usr, pwd) => {
			setStatus("loading");
			setError(null);
			try {
				const result = await adminLogin(usr, pwd);
				setApiCredentials(result.api_key, result.api_secret);
				applySession(result);
				setStatus("idle");
				return result;
			} catch (err) {
				setStatus("error");
				setError(err);
				throw err;
			}
		},
		[applySession],
	);

	const value = useMemo(
		() => ({
			session,
			status,
			error,
			isAuthenticated: Boolean(session),
			institution,
			setInstitution,
			signIn,
			signOut,
		}),
		[session, status, error, institution, signIn, signOut],
	);

	return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
	const ctx = useContext(AuthContext);
	if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
	return ctx;
}
