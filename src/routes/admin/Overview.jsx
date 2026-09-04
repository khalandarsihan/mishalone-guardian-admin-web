import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getActivityLog, getSiteActivity, listStudyModes, setEnforcementTier } from "../../api/guardian";
import {
	eventTypeLabel,
	firstName,
	formatClockTime,
	formatEyebrowDate,
	formatMinutes,
	formatTimeOfDay,
	greetingForHour,
} from "../../utils/format";

const SITE_ICON_COLORS = {
	Learning: "#2FA37D",
	Social: "#E1306C",
	Messaging: "#20B977",
	Games: "#8A6FE8",
	"Search & Browsing": "#4C79E8",
	Other: "#E74C3C",
};

function pad(n) {
	return String(n).padStart(2, "0");
}

function dayBounds(offsetDays) {
	const d = new Date();
	d.setDate(d.getDate() + offsetDays);
	const start = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} 00:00:00`;
	const end = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} 23:59:59`;
	return [start, end];
}

function timeToDateToday(value, base) {
	const [h, m, s] = String(value).split(":").map(Number);
	const d = new Date(base);
	d.setHours(h || 0, m || 0, s || 0, 0);
	return d;
}

function withModeStatus(modes) {
	const now = new Date();
	const withTimes = modes.map((mode) => {
		const start = timeToDateToday(mode.start_time, now);
		let end = timeToDateToday(mode.end_time, now);
		if (end <= start) end = new Date(end.getTime() + 24 * 60 * 60 * 1000);
		let status = "scheduled";
		if (now >= start && now < end) status = "now";
		else if (now >= end) status = "done";
		return { ...mode, start, status };
	});

	const scheduled = withTimes.filter((m) => m.status === "scheduled").sort((a, b) => a.start - b.start);
	if (scheduled[0]) scheduled[0].status = "next";

	return withTimes;
}

const MODE_DOT_CLASSES = ["blue", "purple", "navy"];
const ALERT_ICON_CLASSES = ["bad", "amber", "blue"];

const EVENT_BADGE = {
	"Disable Attempt": { tone: "bad", icon: "!" },
	Removed: { tone: "bad", icon: "!" },
	"Offline Detected": { tone: "amber", icon: "◔" },
	"Time Extension Request": { tone: "amber", icon: "↗" },
	"Study Block Started": { tone: "good", icon: "✓" },
	// Step 6 (mobile): a silently-revoked Accessibility Service/overlay
	// permission (e.g. an OEM's "battery cleanup") — deliberately amber,
	// not the red "bad" tone Disable Attempt/Removed use, since Android
	// gives no way to confirm student intent behind this one.
	"Permission Lapsed": { tone: "amber", icon: "⚠" },
};

function eventBadge(eventType) {
	return EVENT_BADGE[eventType] ?? { tone: "amber", icon: "?" };
}

export default function Overview() {
	const { overview, overviewError, institution, reloadOverview } = useOutletContext();
	const { session } = useAuth();

	const [siteActivity, setSiteActivity] = useState([]);
	const [studyModes, setStudyModes] = useState([]);
	const [activityRange, setActivityRange] = useState("today");
	const [activityLog, setActivityLog] = useState(null);
	const [activityLogError, setActivityLogError] = useState(null);
	const [tierSaving, setTierSaving] = useState(false);

	useEffect(() => {
		if (!institution) return;
		getSiteActivity(institution).then(setSiteActivity).catch(() => setSiteActivity([]));
		listStudyModes(institution).then(setStudyModes).catch(() => setStudyModes([]));
	}, [institution]);

	useEffect(() => {
		if (!institution) return;
		const [dateFrom, dateTo] = dayBounds(activityRange === "today" ? 0 : -1);
		setActivityLogError(null);
		getActivityLog(institution, { dateFrom, dateTo })
			.then(setActivityLog)
			.catch((err) => setActivityLogError(err));
	}, [institution, activityRange]);

	const modesWithStatus = useMemo(() => withModeStatus(studyModes), [studyModes]);
	const maxSiteMinutes = Math.max(1, ...siteActivity.map((a) => a.total_minutes_today));
	const totalSiteMinutes = siteActivity.reduce((sum, a) => sum + (a.total_minutes_today || 0), 0);

	const isStrict = overview?.enforcement_tier === "Strict";
	const recentActivity = activityLog ?? overview?.recent_activity ?? [];

	async function handleTierChange(tier) {
		if (!institution || tierSaving || overview?.enforcement_tier === tier) return;
		setTierSaving(true);
		try {
			await setEnforcementTier(institution, tier);
			await reloadOverview();
		} finally {
			setTierSaving(false);
		}
	}

	if (overviewError) {
		return <div className="state-banner error">Couldn't load the overview: {overviewError.message}</div>;
	}
	if (!overview) {
		return <div className="state-banner">Loading overview…</div>;
	}

	return (
		<>
			<section className="welcome">
				<div>
					<div className="eyebrow">{formatEyebrowDate()}</div>
					<h2>
						{greetingForHour()}, {firstName(session?.fullName)}
					</h2>
					<p>Here's how the hostel's managed devices are doing today.</p>
				</div>
				<div className="quick">
					<button className="btn" type="button">
						+ Add device
					</button>
					<button className="btn primary" type="button">
						Create study mode
					</button>
				</div>
			</section>

			{overview.next_study_mode ? (
				<section className="hero-mode">
					<div className="mode-icon">◷</div>
					<div className="mode-copy">
						<div className="mode-kicker">NEXT SCHEDULED MODE</div>
						<h3>{overview.next_study_mode.mode_name}</h3>
						<p>
							Starts at <b>{formatTimeOfDay(overview.next_study_mode.start_time)}</b> ·{" "}
							{overview.managed_students} students · {overview.protected_now} devices ready
						</p>
					</div>
					<div className="mode-progress">
						<div className="progress-label">
							<span>Prepared</span>
							<b>{overview.next_study_mode.readiness_pct}%</b>
						</div>
						<div className="progress">
							<i style={{ width: `${overview.next_study_mode.readiness_pct}%` }} />
						</div>
					</div>
					<button className="mode-action" type="button">
						Review policy →
					</button>
				</section>
			) : (
				<section className="hero-mode">
					<div className="mode-icon">◷</div>
					<div className="mode-copy">
						<div className="mode-kicker">STUDY MODES</div>
						<h3>No study modes scheduled</h3>
						<p>Create a study mode to see its readiness here.</p>
					</div>
				</section>
			)}

			<section className="card siteact-card">
				<div className="card-head">
					<div>
						<h3>Site &amp; app activity</h3>
						<p>Hostel-wide, today — categories only, not per-student browsing logs</p>
					</div>
					<button className="link-btn" type="button">
						Open full activity →
					</button>
				</div>
				<div className="siteact-list">
					{siteActivity.length === 0 && <div className="empty-state">No site activity recorded today yet.</div>}
					{siteActivity.map((row) => (
						<div className="siteact-row" key={row.name}>
							<div
								className="siteact-icon"
								style={{ background: SITE_ICON_COLORS[row.category] ?? "#6B7280" }}
							>
								◔
							</div>
							<div className="siteact-name">
								{row.app_or_site_name}
								<small>{row.category}</small>
							</div>
							<div className="siteact-bar">
								<i style={{ width: `${(row.total_minutes_today / maxSiteMinutes) * 100}%` }} />
							</div>
							<div className="siteact-time">{formatMinutes(row.total_minutes_today)}</div>
						</div>
					))}
				</div>
			</section>

			<section className="stats">
				<div className="stat">
					<div className="stat-icon blue">◉</div>
					<div>
						<small>Managed students</small>
						<strong>{overview.managed_students}</strong>
						<span>&nbsp;</span>
					</div>
				</div>
				<div className="stat">
					<div className="stat-icon green">✓</div>
					<div>
						<small>Protected now</small>
						<strong>{overview.protected_now}</strong>
						<span className="good">{overview.compliance_pct}% compliant</span>
					</div>
				</div>
				<div className="stat">
					<div className="stat-icon red">!</div>
					<div>
						<small>Needs attention</small>
						<strong>{overview.flagged_count}</strong>
						<span className="bad">{overview.offline_count} offline</span>
					</div>
				</div>
				<div className="stat">
					<div className="stat-icon amber">◔</div>
					<div>
						<small>Site &amp; app activity today</small>
						<strong>{formatMinutes(totalSiteMinutes)}</strong>
						<span>Hostel-wide total</span>
					</div>
				</div>
			</section>

			<section className="grid-main">
				<div className="card">
					<div className="card-head">
						<div>
							<h3>Device health</h3>
							<p>Live status across your hostel</p>
						</div>
						<button className="link-btn" type="button">
							View all devices →
						</button>
					</div>
					<div className="device-grid">
						<div className="device-card">
							<div className="device-head">
								<span className="device-dot on" />
								<b>Online &amp; protected</b>
								<strong>{overview.protected_now}</strong>
							</div>
							<div className="mini-progress">
								<i style={{ width: `${overview.compliance_pct}%` }} />
							</div>
							<small>Policies actively enforced</small>
						</div>
						<div className="device-card">
							<div className="device-head">
								<span className="device-dot warn" />
								<b>Offline</b>
								<strong>{overview.offline_count}</strong>
							</div>
							<div className="mini-progress amber">
								<i
									style={{
										width: `${overview.managed_students ? (overview.offline_count / overview.managed_students) * 100 : 0}%`,
									}}
								/>
							</div>
							<small>Not reporting in recently</small>
						</div>
						<div className="device-card">
							<div className="device-head">
								<span className="device-dot bad" />
								<b>Needs attention</b>
								<strong>{overview.flagged_count}</strong>
							</div>
							<div className="mini-progress red">
								<i
									style={{
										width: `${overview.managed_students ? (overview.flagged_count / overview.managed_students) * 100 : 0}%`,
									}}
								/>
							</div>
							<small>Action recommended</small>
						</div>
					</div>
					<div className="section-divider" />
					<div className="card-head compact">
						<div>
							<h3>Recent device activity</h3>
						</div>
						<select value={activityRange} onChange={(e) => setActivityRange(e.target.value)}>
							<option value="today">Today</option>
							<option value="yesterday">Yesterday</option>
						</select>
					</div>
					<div className="activity-list">
						{activityLogError && (
							<div className="empty-state">Couldn't load activity: {activityLogError.message}</div>
						)}
						{!activityLogError && recentActivity.length === 0 && (
							<div className="empty-state">No activity for this period.</div>
						)}
						{!activityLogError &&
							recentActivity.map((event) => {
								const badge = eventBadge(event.event_type);
								return (
									<div className="activity-row" key={event.name}>
										<span className={`activity-badge ${badge.tone}`}>{badge.icon}</span>
										<div>
											<b>{event.student}</b> <span>{eventTypeLabel(event.event_type, event.detail)}</span>
											<small>{formatClockTime(event.timestamp)}</small>
										</div>
										<button type="button">Review</button>
									</div>
								);
							})}
					</div>
				</div>

				<div className="right-stack">
					<div className="card alerts-card">
						<div className="card-head">
							<div>
								<h3>Attention needed</h3>
								<p>Things worth your attention</p>
							</div>
							{overview.top_alerts.length > 0 && <span className="badge-red">{overview.top_alerts.length}</span>}
						</div>
						{overview.top_alerts.length === 0 && <div className="empty-state">Nothing needs attention right now.</div>}
						{overview.top_alerts.map((alert, i) => (
							<div className="alert-item" key={`${alert.label}-${i}`}>
								<span className={`alert-icon ${ALERT_ICON_CLASSES[i % ALERT_ICON_CLASSES.length]}`}>
									{i === 0 ? "!" : i === 1 ? "◔" : "↗"}
								</span>
								<div>
									<b>{alert.label}</b>
									<small>{alert.detail}</small>
								</div>
								<span>›</span>
							</div>
						))}
						<button className="full-btn" type="button">
							Open alert centre
						</button>
					</div>

					<div className="card modes-card">
						<div className="card-head">
							<div>
								<h3>Study modes</h3>
								<p>Schedules running today</p>
							</div>
							<button className="plus" type="button">
								+
							</button>
						</div>
						{modesWithStatus.length === 0 && <div className="empty-state">No study modes yet.</div>}
						{modesWithStatus.map((mode, i) => (
							<div className="mode-row" key={mode.name}>
								<span className={`mode-dot ${MODE_DOT_CLASSES[i % MODE_DOT_CLASSES.length]}`} />
								<div>
									<b>{mode.mode_name}</b>
									<small>
										{formatTimeOfDay(mode.start_time)} – {formatTimeOfDay(mode.end_time)} ·{" "}
										{overview.managed_students} devices
									</small>
								</div>
								{mode.status === "now" && <span className="live">Now</span>}
								{mode.status === "done" && <span className="live">Done</span>}
								{mode.status === "next" && <span className="next">Next</span>}
								{mode.status === "scheduled" && <span className="next">Scheduled</span>}
							</div>
						))}
					</div>
				</div>
			</section>

			{overview.next_study_mode && (
				<section className={`card policy-card${isStrict ? " strict-mode" : ""}`}>
					<div className="card-head">
						<div>
							<h3>{overview.next_study_mode.mode_name} policy</h3>
							<p>
								What students can access during {formatTimeOfDay(overview.next_study_mode.start_time)} –{" "}
								{formatTimeOfDay(overview.next_study_mode.end_time)}
							</p>
						</div>
						<div className="tier-toggle">
							<button
								className={`tier-btn standard${!isStrict ? " active" : ""}`}
								type="button"
								disabled={tierSaving}
								onClick={() => handleTierChange("Standard")}
							>
								Standard
							</button>
							<button
								className={`tier-btn strict${isStrict ? " active" : ""}`}
								type="button"
								disabled={tierSaving}
								onClick={() => handleTierChange("Strict")}
							>
								Strict
							</button>
						</div>
					</div>
					{isStrict && (
						<div className="tier-note strict-only" style={{ display: "flex" }}>
							<span style={{ fontSize: 15 }}>⚠</span>
							<div>
								<b>Strict mode is active for this hostel</b>
								Phones re-lock automatically if reopened during study hours, and calls/SMS are limited to
								the emergency allowlist. Students see this warning on their own device before it applies.
							</div>
						</div>
					)}
					<div className="policy-chips">
						<div className="policy-chip allow">
							<span>✓</span>
							<div>
								<b>Learning</b>
								<small>Allowed</small>
							</div>
						</div>
						<div className="policy-chip allow">
							<span>✓</span>
							<div>
								<b>Google Search</b>
								<small>Allowed</small>
							</div>
						</div>
						<div className="policy-chip allow">
							<span>✓</span>
							<div>
								<b>YouTube</b>
								<small>Educational use</small>
							</div>
						</div>
						<div className="policy-chip block">
							<span>×</span>
							<div>
								<b>Social media</b>
								<small>Blocked</small>
							</div>
						</div>
						<div className="policy-chip block">
							<span>×</span>
							<div>
								<b>Games</b>
								<small>Blocked</small>
							</div>
						</div>
						<div className="policy-chip block">
							<span>×</span>
							<div>
								<b>Adult content</b>
								<small>Always blocked</small>
							</div>
						</div>
						{isStrict && (
							<div className="policy-chip block strict-only" style={{ display: "flex" }}>
								<span>×</span>
								<div>
									<b>Calls &amp; SMS</b>
									<small>Emergency numbers only</small>
								</div>
							</div>
						)}
						{isStrict && (
							<div className="policy-chip block strict-only" style={{ display: "flex" }}>
								<span>↻</span>
								<div>
									<b>Re-lock on reopen</b>
									<small>Phone re-locks each attempt</small>
								</div>
							</div>
						)}
					</div>
				</section>
			)}
		</>
	);
}
