import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { getWeeklyReport } from "../../api/guardian";
import { formatMinutes } from "../../utils/format";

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

function isoDate(d) {
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function mondayOf(date) {
	const d = new Date(date);
	const day = d.getDay();
	const diff = day === 0 ? -6 : 1 - day;
	d.setDate(d.getDate() + diff);
	return d;
}

function formatWeekLabel(weekStart) {
	const start = new Date(`${weekStart}T00:00:00`);
	const end = new Date(start);
	end.setDate(end.getDate() + 6);
	const fmt = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
	return `${fmt(start)} – ${fmt(end)}`;
}

export default function Reports() {
	const { institution } = useOutletContext();

	const [weekStart, setWeekStart] = useState(() => isoDate(mondayOf(new Date())));
	const [report, setReport] = useState(null);
	const [error, setError] = useState(null);
	const [loading, setLoading] = useState(false);

	useEffect(() => {
		if (!institution) return;
		let cancelled = false;
		setLoading(true);
		setError(null);
		// get_weekly_report doesn't exist on the backend yet — get_site_activity
		// only ever returns today's date (hardcoded server-side), and there's no
		// endpoint that aggregates a date range or joins Guardian Compliance
		// Event against class_section. This call will 404 until a backend
		// session adds it — see this session's gap summary for the designed
		// response contract.
		getWeeklyReport(institution, weekStart)
			.then((data) => {
				if (!cancelled) setReport(data);
			})
			.catch((err) => {
				if (!cancelled) setError(err);
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, [institution, weekStart]);

	function shiftWeek(deltaWeeks) {
		const d = new Date(`${weekStart}T00:00:00`);
		d.setDate(d.getDate() + deltaWeeks * 7);
		setWeekStart(isoDate(mondayOf(d)));
	}

	const maxCategoryMinutes = Math.max(1, ...(report?.category_totals ?? []).map((c) => c.total_minutes));

	return (
		<>
			<section className="welcome">
				<div>
					<div className="eyebrow">REPORTS</div>
					<h2>Weekly digest</h2>
					<p>Category breakdown and most-compliant classes for the selected week.</p>
				</div>
				<div className="quick">
					<button className="btn" type="button" onClick={() => shiftWeek(-1)}>
						← Prev week
					</button>
					<div className="week-label mono">{formatWeekLabel(weekStart)}</div>
					<button className="btn" type="button" onClick={() => shiftWeek(1)}>
						Next week →
					</button>
				</div>
			</section>

			{loading && <div className="state-banner">Loading weekly report…</div>}
			{error && (
				<div className="state-banner error">
					Couldn't load the weekly report: {error.message}
					<div className="field-note">
						This page depends on a backend endpoint (get_weekly_report) that hasn't been built yet — see this
						session's gap summary.
					</div>
				</div>
			)}

			{!loading && !error && report && (
				<section className="grid-main">
					<div className="card siteact-card">
						<div className="card-head">
							<div>
								<h3>Category breakdown</h3>
								<p>Hostel-wide site &amp; app activity for the week</p>
							</div>
						</div>
						<div className="siteact-list">
							{(report.category_totals ?? []).length === 0 && (
								<div className="empty-state">No activity recorded this week.</div>
							)}
							{(report.category_totals ?? []).map((row) => (
								<div className="siteact-row" key={row.category}>
									<div className="siteact-icon" style={{ background: SITE_ICON_COLORS[row.category] ?? "#6B7280" }}>
										◔
									</div>
									<div className="siteact-name">{row.category}</div>
									<div className="siteact-bar">
										<i style={{ width: `${(row.total_minutes / maxCategoryMinutes) * 100}%` }} />
									</div>
									<div className="siteact-time">{formatMinutes(row.total_minutes)}</div>
								</div>
							))}
						</div>
						<div className="section-divider" />
						<div className="stats" style={{ padding: 16 }}>
							<div className="stat">
								<div className="stat-icon amber">◔</div>
								<div>
									<small>Total screen time</small>
									<strong>{formatMinutes(report.total_screen_time_minutes)}</strong>
								</div>
							</div>
							<div className="stat">
								<div className="stat-icon red">!</div>
								<div>
									<small>Flagged events</small>
									<strong>{report.total_flagged_events ?? 0}</strong>
								</div>
							</div>
						</div>
					</div>

					<div className="right-stack">
						<div className="card modes-card">
							<div className="card-head">
								<div>
									<h3>Most compliant classes</h3>
									<p>Ranked by compliance this week</p>
								</div>
							</div>
							{(report.most_compliant_classes ?? []).length === 0 && (
								<div className="empty-state">No class data available.</div>
							)}
							{(report.most_compliant_classes ?? []).map((row, i) => (
								<div className="mode-row" key={row.class_section}>
									<span className="mode-dot blue" />
									<div>
										<b>{row.class_section}</b>
										<small>#{i + 1} this week</small>
									</div>
									<span className="live">{row.compliant_pct}%</span>
								</div>
							))}
						</div>
					</div>
				</section>
			)}
		</>
	);
}
