import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getAdminOverview } from "../../api/guardian";

const NAV_ITEMS = [
	{ group: "MANAGE", items: [
		{ to: "/", label: "Overview", icon: "⌂", end: true },
		{ to: "/students", label: "Students", icon: "◉", badgeKey: "managed_students" },
		{ to: "/devices", label: "Devices", icon: "▣", badgeKey: "protected_now", badgeTone: "green" },
		{ to: "/study-modes", label: "Study Modes", icon: "◈" },
		{ to: "/apps-web", label: "Apps & Web", icon: "◌" },
	]},
	{ group: "INSIGHTS", items: [
		{ to: "/activity", label: "Activity", icon: "◔" },
		{ to: "/alerts", label: "Alerts", icon: "⚑", badgeKey: "alert_count", badgeTone: "red" },
		{ to: "/reports", label: "Reports", icon: "▤" },
	]},
	{ group: "SYSTEM", items: [
		{ to: "/settings", label: "Settings", icon: "⚙" },
	]},
];

function initials(name) {
	if (!name) return "?";
	const parts = name.trim().split(/\s+/);
	return (parts[0]?.[0] ?? "").concat(parts[1]?.[0] ?? "").toUpperCase() || name.slice(0, 2).toUpperCase();
}

export default function AdminLayout() {
	const { session, institution, setInstitution, signOut } = useAuth();
	const location = useLocation();
	const [overview, setOverview] = useState(null);
	const [overviewError, setOverviewError] = useState(null);

	const institutions = session?.institutions ?? [];
	const currentInstitution = institutions.find((i) => i.name === institution);

	async function loadOverview() {
		if (!institution) return;
		try {
			setOverviewError(null);
			const data = await getAdminOverview(institution);
			setOverview(data);
		} catch (err) {
			setOverviewError(err);
		}
	}

	useEffect(() => {
		loadOverview();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [institution]);

	const badgeValues = {
		managed_students: overview?.managed_students,
		protected_now: overview?.protected_now,
		alert_count: overview?.top_alerts?.length,
	};

	const crumbLabel = NAV_ITEMS.flatMap((g) => g.items).find((item) =>
		item.end ? location.pathname === item.to : location.pathname.startsWith(item.to),
	)?.label ?? "Overview";

	return (
		<div className="shell">
			<aside className="sidebar">
				<div className="side-brand">
					<div className="brand-mark">G</div>
					<div>
						<b>Mishalone</b>
						<small>Guardian</small>
					</div>
				</div>

				{institutions.length > 0 && (
					<div
						className="side-school"
						title={institutions.length > 1 ? "Switch institution" : undefined}
						onClick={() => {
							if (institutions.length < 2) return;
							const idx = institutions.findIndex((i) => i.name === institution);
							const next = institutions[(idx + 1) % institutions.length];
							setInstitution(next.name);
						}}
					>
						<div className="avatar">{initials(currentInstitution?.institution_name)}</div>
						<div>
							<b>{currentInstitution?.institution_name ?? "—"}</b>
							<small>{currentInstitution?.trust_name ?? ""}</small>
						</div>
						{institutions.length > 1 && <span>⌄</span>}
					</div>
				)}

				<nav>
					{NAV_ITEMS.map((group) => (
						<div key={group.group}>
							<div className="nav-label">{group.group}</div>
							{group.items.map((item) => {
								const badgeValue = item.badgeKey ? badgeValues[item.badgeKey] : undefined;
								return (
									<NavLink
										key={item.to}
										to={item.to}
										end={item.end}
										className={({ isActive }) => `nav${isActive ? " active" : ""}`}
									>
										<span>{item.icon}</span> {item.label}
										{typeof badgeValue === "number" && (
											<em className={item.badgeTone === "green" ? "green" : item.badgeTone === "red" ? "alert-count" : undefined}>
												{badgeValue}
											</em>
										)}
									</NavLink>
								);
							})}
						</div>
					))}
				</nav>

				<div className="side-help">
					<div>Need help?</div>
					<small>Guardian support centre</small>
					<button type="button">Open support →</button>
				</div>

				<div className="side-user">
					<div className="avatar dark">{initials(session?.fullName)}</div>
					<div>
						<b>{session?.fullName ?? "—"}</b>
						<small>{session?.roles?.includes("Guardian Warden") ? "Warden" : "Administrator"}</small>
					</div>
					<button type="button" className="signout" title="Sign out" onClick={signOut}>
						⎋
					</button>
				</div>
			</aside>

			<main className="main">
				<header className="topbar">
					<div className="crumb">
						{currentInstitution?.institution_name ?? "Guardian"} <span>/</span> {crumbLabel}
					</div>
					<div className="top-actions">
						<div className="search">
							⌕ <span>Search students, devices…</span>
						</div>
						<button className="icon-btn" type="button">
							◔
						</button>
						<button className="icon-btn" type="button">
							?
						</button>
						<div className="avatar">{initials(session?.fullName)}</div>
					</div>
				</header>

				<div className="page">
					<Outlet context={{ overview, overviewError, institution, reloadOverview: loadOverview }} />
				</div>
			</main>
		</div>
	);
}
