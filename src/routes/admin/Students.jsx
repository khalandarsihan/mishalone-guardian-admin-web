import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { getStudentList } from "../../api/guardian";
import { formatRelativeTime } from "../../utils/format";

const PAGE_SIZE = 20;

const ACTIVITY_FILTERS = [
	{ value: "", label: "All students" },
	{ value: "Active Today", label: "Active Today" },
	{ value: "Inactive 24h+", label: "Inactive 24h+" },
	{ value: "Inactive 3+ Days", label: "Inactive 3+ Days" },
];

const STATUS_PILL = {
	Compliant: { tone: "ok", label: "Compliant" },
	Offline: { tone: "watch", label: "Offline" },
	Disabled: { tone: "flag", label: "Disabled" },
	Removed: { tone: "flag", label: "Removed" },
};

export default function Students() {
	const { institution } = useOutletContext();

	const [searchInput, setSearchInput] = useState("");
	const [search, setSearch] = useState("");
	const [activityFilter, setActivityFilter] = useState("");
	const [page, setPage] = useState(0);
	const [students, setStudents] = useState(null);
	const [error, setError] = useState(null);

	// Debounce the search box so every keystroke doesn't fire its own
	// get_student_list call — the activity filter and pagination reset
	// immediately since those are discrete clicks, not typed text.
	useEffect(() => {
		const id = setTimeout(() => {
			setSearch(searchInput.trim());
			setPage(0);
		}, 300);
		return () => clearTimeout(id);
	}, [searchInput]);

	useEffect(() => {
		if (!institution) return;
		let cancelled = false;
		setError(null);
		getStudentList(institution, {
			search: search || undefined,
			activityFilter: activityFilter || undefined,
			limitStart: page * PAGE_SIZE,
			limitPageLength: PAGE_SIZE,
		})
			.then((rows) => {
				if (!cancelled) setStudents(rows);
			})
			.catch((err) => {
				if (!cancelled) setError(err);
			});
		return () => {
			cancelled = true;
		};
	}, [institution, search, activityFilter, page]);

	function handleFilterChange(value) {
		setActivityFilter(value);
		setPage(0);
	}

	return (
		<section className="card">
			<div className="card-head">
				<div>
					<h3>Students</h3>
					<p>Roster, devices, and compliance status</p>
				</div>
			</div>

			<div className="toolbar">
				<div className="search">
					⌕
					<input
						placeholder="Search by name or room…"
						value={searchInput}
						onChange={(e) => setSearchInput(e.target.value)}
					/>
				</div>
				<div className="filter-tabs">
					{ACTIVITY_FILTERS.map((f) => (
						<button
							key={f.value || "all"}
							type="button"
							className={`filter-tab${activityFilter === f.value ? " active" : ""}`}
							onClick={() => handleFilterChange(f.value)}
						>
							{f.label}
						</button>
					))}
				</div>
			</div>

			{error && <div className="empty-state">Couldn't load students: {error.message}</div>}
			{!error && students === null && <div className="empty-state">Loading students…</div>}
			{!error && students !== null && students.length === 0 && (
				<div className="empty-state">No students match this search/filter.</div>
			)}

			{!error && students && students.length > 0 && (
				<div style={{ overflowX: "auto" }}>
					<table className="roster-table">
						<thead>
							<tr>
								<th>Student</th>
								<th>Device</th>
								<th>Last active</th>
								<th>Status</th>
							</tr>
						</thead>
						<tbody>
							{students.map((s) => {
								const pill = STATUS_PILL[s.compliance_status] ?? { tone: "watch", label: s.compliance_status };
								return (
									<tr key={s.name}>
										<td className="student-name">
											{s.student_name}
											<small>
												Room {s.room_number || "—"} · {s.class_section || "—"}
											</small>
										</td>
										<td className="mono">{s.device_id || "—"}</td>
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

			<div className="pager">
				<button className="btn" type="button" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
					← Prev
				</button>
				<button
					className="btn"
					type="button"
					disabled={!students || students.length < PAGE_SIZE}
					onClick={() => setPage((p) => p + 1)}
				>
					Next →
				</button>
			</div>
		</section>
	);
}
