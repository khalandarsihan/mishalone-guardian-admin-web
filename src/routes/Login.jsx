import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
	const { signIn, status, error } = useAuth();
	const navigate = useNavigate();
	const [usr, setUsr] = useState("");
	const [pwd, setPwd] = useState("");

	async function handleSubmit(e) {
		e.preventDefault();
		try {
			await signIn(usr, pwd);
			navigate("/", { replace: true });
		} catch {
			// error is already surfaced via useAuth().error
		}
	}

	return (
		<div className="login-shell">
			<div className="login-card">
				<div className="side-brand">
					<div className="brand-mark">G</div>
					<div>
						<b>Mishalone</b>
						<small>Guardian</small>
					</div>
				</div>
				<h1>Warden sign in</h1>
				<p className="sub">Enter your Admin ID or email to manage your hostel.</p>

				{status === "error" && (
					<div className="login-error">{error?.message ?? "Couldn't sign in. Please try again."}</div>
				)}

				<form onSubmit={handleSubmit}>
					<div className="field">
						<label htmlFor="usr">Admin ID or email</label>
						<input
							id="usr"
							value={usr}
							onChange={(e) => setUsr(e.target.value)}
							autoComplete="username"
							required
						/>
					</div>
					<div className="field">
						<label htmlFor="pwd">Password</label>
						<input
							id="pwd"
							type="password"
							value={pwd}
							onChange={(e) => setPwd(e.target.value)}
							autoComplete="current-password"
							required
						/>
					</div>
					<button className="btn primary block" type="submit" disabled={status === "loading"}>
						{status === "loading" ? "Signing in…" : "Sign in"}
					</button>
				</form>
			</div>
		</div>
	);
}
