import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
	getActivityLog,
	getDetailRequestStatus,
	getStudentList,
	requestStudentDetail,
	respondToAlert,
} from "../../api/guardian";
import { eventTypeLabel, formatClockTime, formatRelativeTime } from "../../utils/format";

const STATUS_PILL = {
	Compliant: { tone: "ok", label: "Compliant" },
	Offline: { tone: "watch", label: "Offline" },
	Disabled: { tone: "flag", label: "Disabled" },
	Removed: { tone: "flag", label: "Removed" },
};

const EVENT_BADGE = {
	"Disable Attempt": { tone: "bad", icon: "!" },
	Removed: { tone: "bad", icon: "!" },
	"Offline Detected": { tone: "amber", icon: "◔" },
	"Time Extension Request": { tone: "amber", icon: "↗" },
	"Study Block Started": { tone: "good", icon: "✓" },
	"Permission Lapsed": { tone: "amber", icon: "⚠" },
	"Unknown SMS Flagged": { tone: "amber", icon: "⚑" },
};

function eventBadge(eventType) {
	return EVENT_BADGE[eventType] ?? { tone: "amber", icon: "?" };
}

function pad(n) {
	return String(n).padStart(2, "0");
}

function daysAgoBounds(days) {
	const end = new Date();
	const start = new Date();
	start.setDate(start.getDate() - days);
	const fmtStart = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} 00:00:00`;
	const fmtEnd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} 23:59:59`;
	return [fmtStart(start), fmtEnd(end)];
}

export default function Devices() {
	const { institution } = useOutletContext();

	const [students, setStudents] = useState(null);
	const [error, setError] = useState(null);
	const [selected, setSelected] = useState(null);
	const [activityLog, setActivityLog] = useState(null);
	const [activityLogError, setActivityLogError] = useState(null);
	const [detailRequest, setDetailRequest] = useState(null);
	const [detailRequesting, setDetailRequesting] = useState(false);

	useEffect(() => {
		if (!institution) return;
		let cancelled = false;
		setError(null);
		getStudentList(institution, { limitStart: 0, limitPageLength: 200 })
			.then((rows) => {
				if (!cancelled) setStudents(rows);
			})
			.catch((err) => {
				if (!cancelled) setError(err);
			});
		return () => {
			cancelled = true;
		};
	}, [institution]);

	// The institution-wide activity log has no per-student filter on the
	// backend (get_activity_log takes institution + date range + event_type
	// only) — fetched once for the whole institution over the last 30 days
	// and filtered client-side per selected device below, rather than adding
	// a server round trip per row click.
	useEffect(() => {
		if (!institution) return;
		const [dateFrom, dateTo] = daysAgoBounds(30);
		setActivityLogError(null);
		getActivityLog(institution, { dateFrom, dateTo })
			.then(setActivityLog)
			.catch((err) => setActivityLogError(err));
	}, [institution]);

	const enrolled = useMemo(() => (students ?? []).filter((s) => s.device_id), [students]);
	const online = useMemo(() => enrolled.filter((s) => s.compliance_status === "Compliant"), [enrolled]);
	const offline = useMemo(() => enrolled.filter((s) => s.compliance_status === "Offline"), [enrolled]);
	const flagged = useMemo(
		() => enrolled.filter((s) => s.compliance_status === "Disabled" || s.compliance_status === "Removed"),
		[enrolled],
	);

	const selectedEvents = useMemo(() => {
		if (!selected || !activityLog) return [];
		return activityLog.filter((event) => event.student === selected.name);
	}, [selected, activityLog]);

	function openDevice(student) {
		setSelected(student);
		setDetailRequest(null);
	}

	async function handleRequestDetail() {
		if (!selected || detailRequesting) return;
		setDetailRequesting(true);
		try {
			const req = await requestStudentDetail(selected.name);
			setDetailRequest(req);
			if (req.status === "Fulfilled") return;
			// Poll a few times — the request is fulfilled asynchronously by the
			// device's next heartbeat (or an Expo push, when that path works),
			// not synchronously by this call.
			for (let i = 0; i < 5; i++) {
				await new Promise((r) => setTimeout(r, 4000));
				const status = await getDetailRequestStatus(req.name);
				setDetailRequest(status);
				if (status.status === "Fulfilled") break;
			}
		} finally {
			setDetailRequesting(false);
		}
	}

	async function handleMarkReviewed(event) {
		await respondToAlert(event.name, "Reviewed");
		const [dateFrom, dateTo] = daysAgoBounds(30);
		getActivityLog(institution, { dateFrom, dateTo }).then(setActivityLog).catch(setActivityLogError);
	}

	return (
		<>
			<section className="welcome">
				<div>
					<div className="eyebrow">DEVICES</div>
					<h2>Device health</h2>
					<p>Live status, last-seen, and compliance history across every enrolled device.</p>
				</div>
			</section>

			{error && <div className="state-banner error">Couldn't load devices: {error.message}</div>}

			{!error && (
				<section className="card">
					<div className="device-grid">
						<div className="device-card">
							<div className="device-head">
								<span className="device-dot on" />
								<b>Online &amp; protected</b>
								<strong>{online.length}</strong>
							</div>
							<div className="mini-progress">
								<i style={{ width: enrolled.length ? `${(online.length / enrolled.length) * 100}%` : "0%" }} />
							</div>
							<small>Policies actively enforced</small>
						</div>
						<div className="device-card">
							<div className="device-head">
								<span className="device-dot warn" />
								<b>Offline</b>
								<strong>{offline.length}</strong>
							</div>
							<div className="mini-progress amber">
								<i style={{ width: enrolled.length ? `${(offline.length / enrolled.length) * 100}%` : "0%" }} />
							</div>
							<small>Not reporting in recently</small>
						</div>
						<div className="device-card">
							<div className="device-head">
								<span className="device-dot bad" />
								<b>Needs attention</b>
								<strong>{flagged.length}</strong>
							</div>
							<div className="mini-progress red">
								<i style={{ width: enrolled.length ? `${(flagged.length / enrolled.length) * 100}%` : "0%" }} />
							</div>
							<small>Action recommended</small>
						</div>
					</div>

					<div className="section-divider" />

					{students === null && <div className="empty-state">Loading devices…</div>}
					{students !== null && enrolled.length === 0 && (
						<div className="empty-state">No enrolled devices yet.</div>
					)}
					{enrolled.length > 0 && (
						<div style={{ overflowX: "auto" }}>
							<table className="roster-table">
								<thead>
									<tr>
										<th>Student</th>
										<th>Device</th>
										<th>Model / OS</th>
										<th>Last seen</th>
										<th>Status</th>
									</tr>
								</thead>
								<tbody>
									{enrolled.map((s) => {
										const pill = STATUS_PILL[s.compliance_status] ?? { tone: "watch", label: s.compliance_status };
										return (
											<tr key={s.name} className="clickable-row" onClick={() => openDevice(s)}>
												<td className="student-name">
													{s.student_name}
													<small>
														Room {s.room_number || "—"} · {s.class_section || "—"}
													</small>
												</td>
												<td className="mono">{s.device_id || "—"}</td>
												<td className="muted-cell">{s.device_model ?? "Not tracked yet"}</td>
												<td>{formatRelativeTime(s.last_active)}</td>
												<td>
													<span className={`pill ${pill.tone}`}>
														<span className="dot" /> {pill.label}
													</span>
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>
					)}
				</section>
			)}

			{selected && (
				<div className="drawer-backdrop" onClick={() => setSelected(null)}>
					<div className="drawer" onClick={(e) => e.stopPropagation()}>
						<div className="drawer-head">
							<div>
								<h3>{selected.student_name}</h3>
								<p>
									Room {selected.room_number || "—"} · {selected.device_id || "no device"}
								</p>
							</div>
							<button className="icon-btn" type="button" onClick={() => setSelected(null)}>
								×
							</button>
						</div>

						<div className="drawer-body">
							<div className="drawer-actions">
								<button className="btn" type="button" disabled={detailRequesting} onClick={handleRequestDetail}>
									{detailRequesting ? "Requesting…" : "Request detail refresh"}
								</button>
								{detailRequest && (
									<span className="mono drawer-request-status">
										{detailRequest.status === "Fulfilled" ? "Refreshed just now" : "Waiting for device…"}
									</span>
								)}
							</div>

							<h4>Compliance history (last 30 days)</h4>
							{activityLogError && (
								<div className="empty-state">Couldn't load history: {activityLogError.message}</div>
							)}
							{!activityLogError && selectedEvents.length === 0 && (
								<div className="empty-state">No compliance events for this device.</div>
							)}
							{!activityLogError && selectedEvents.length > 0 && (
								<div className="activity-list">
									{selectedEvents.map((event) => {
										const badge = eventBadge(event.event_type);
										return (
											<div className="activity-row" key={event.name}>
												<span className={`activity-badge ${badge.tone}`}>{badge.icon}</span>
												<div>
													<b>{eventTypeLabel(event.event_type, null)}</b>{" "}
													<span>{event.detail ? event.detail.split("\n")[0] : ""}</span>
													<small>{formatClockTime(event.timestamp)}</small>
												</div>
												<button type="button" onClick={() => handleMarkReviewed(event)}>
													Mark reviewed
												</button>
											</div>
										);
									})}
								</div>
							)}
						</div>
					</div>
				</div>
			)}
		</>
	);
}
