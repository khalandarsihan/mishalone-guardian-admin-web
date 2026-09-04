import { client } from "./client";

export function adminLogin(usr, pwd) {
	return client.post("/api/method/mishalone_guardian.auth.admin_login", { usr, pwd });
}

export function getCurrentUser() {
	return client.get("/api/method/mishalone_guardian.auth.get_current_user");
}
