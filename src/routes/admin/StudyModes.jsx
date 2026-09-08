import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
	createStudyMode,
	deleteStudyMode,
	listPolicyChips,
	listStudyModes,
	setStudyModePolicyChips,
	updateStudyMode,
} from "../../api/guardian";
import { formatTimeOfDay } from "../../utils/format";

const MODE_DOT_CLASSES = ["blue", "purple", "navy"];

const emptyForm = { name: null, modeName: "", startTime: "09:00", endTime: "11:00", policyChips: [] };

export default function StudyModes() {
	const { institution, reloadOverview } = useOutletContext();

	const [modes, setModes] = useState(null);
	const [error, setError] = useState(null);
	const [policyChips, setPolicyChips] = useState([]);
	const [form, setForm] = useState(null);
	const [saving, setSaving] = useState(false);
	const [saveError, setSaveError] = useState(null);

	function reload() {
		if (!institution) return;
		setError(null);
		listStudyModes(institution)
			.then(setModes)
			.catch((err) => setError(err));
	}

	useEffect(reload, [institution]);

	useEffect(() => {
		if (!institution) return;
		listPolicyChips(institution)
			.then(setPolicyChips)
			.catch(() => setPolicyChips([]));
	}, [institution]);

	function openCreate() {
		setSaveError(null);
		setForm({ ...emptyForm });
	}

	function openEdit(mode) {
		setSaveError(null);
		setForm({
			name: mode.name,
			modeName: mode.mode_name,
			startTime: String(mode.start_time).slice(0, 5),
			endTime: String(mode.end_time).slice(0, 5),
			policyChips: mode.policy_chip_names ?? [],
		});
	}

	function togglePolicyChip(chipName) {
		setForm((f) => ({
			...f,
			policyChips: f.policyChips.includes(chipName)
				? f.policyChips.filter((n) => n !== chipName)
				: [...f.policyChips, chipName],
		}));
	}

	async function handleSave(e) {
		e.preventDefault();
		if (!form) return;
		setSaving(true);
		setSaveError(null);
		try {
			let name = form.name;
			if (name) {
				await updateStudyMode(name, { modeName: form.modeName, startTime: form.startTime, endTime: form.endTime });
			} else {
				const created = await createStudyMode(institution, form.modeName, form.startTime, form.endTime);
				name = created.name;
			}
			// Always sent, even with zero chips selected, so unchecking every
			// chip actually clears the mode's existing assignment server-side
			// rather than leaving it stale.
			await setStudyModePolicyChips(name, form.policyChips);
			setForm(null);
			reload();
			reloadOverview?.();
		} catch (err) {
			setSaveError(err);
		} finally {
			setSaving(false);
		}
	}

	async function handleDelete(mode) {
		await deleteStudyMode(mode.name);
		reload();
		reloadOverview?.();
	}

	return (
		<>
			<section className="welcome">
				<div>
					<div className="eyebrow">STUDY MODES</div>
					<h2>Study modes</h2>
					<p>Create and schedule the daily study windows applied across the hostel.</p>
				</div>
				<div className="quick">
					<button className="btn primary" type="button" onClick={openCreate}>
						+ Create study mode
					</button>
				</div>
			</section>

			{error && <div className="state-banner error">Couldn't load study modes: {error.message}</div>}

			{!error && (
				<section className="card modes-card">
					<div className="card-head">
						<div>
							<h3>Schedules</h3>
							<p>All study modes for this hostel</p>
						</div>
					</div>
					{modes === null && <div className="empty-state">Loading study modes…</div>}
					{modes !== null && modes.length === 0 && <div className="empty-state">No study modes yet.</div>}
					{modes?.map((mode, i) => (
						<div className="mode-row" key={mode.name}>
							<span className={`mode-dot ${MODE_DOT_CLASSES[i % MODE_DOT_CLASSES.length]}`} />
							<div>
								<b>{mode.mode_name}</b>
								<small>
									{formatTimeOfDay(mode.start_time)} – {formatTimeOfDay(mode.end_time)}
								</small>
							</div>
							<button className="link-btn" type="button" onClick={() => openEdit(mode)}>
								Edit
							</button>
							<button className="link-btn danger" type="button" onClick={() => handleDelete(mode)}>
								Delete
							</button>
						</div>
					))}
				</section>
			)}

			{form && (
				<div className="drawer-backdrop" onClick={() => setForm(null)}>
					<form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSave}>
						<div className="drawer-head">
							<h3>{form.name ? "Edit study mode" : "Create study mode"}</h3>
							<button className="icon-btn" type="button" onClick={() => setForm(null)}>
								×
							</button>
						</div>

						<div className="drawer-body">
							<div className="field">
								<label htmlFor="modeName">Name</label>
								<input
									id="modeName"
									required
									value={form.modeName}
									onChange={(e) => setForm({ ...form, modeName: e.target.value })}
									placeholder="Evening Study"
								/>
							</div>
							<div className="field-row">
								<div className="field">
									<label htmlFor="startTime">Start time</label>
									<input
										id="startTime"
										type="time"
										required
										value={form.startTime}
										onChange={(e) => setForm({ ...form, startTime: e.target.value })}
									/>
								</div>
								<div className="field">
									<label htmlFor="endTime">End time</label>
									<input
										id="endTime"
										type="time"
										required
										value={form.endTime}
										onChange={(e) => setForm({ ...form, endTime: e.target.value })}
									/>
								</div>
							</div>

							<div className="field">
								<label>Policy chips applied during this mode</label>
								<div className="checklist">
									{policyChips.length === 0 && <div className="empty-state">No policy chips defined yet.</div>}
									{policyChips.map((chip) => (
										<label className="checklist-item" key={chip.name}>
											<input
												type="checkbox"
												checked={form.policyChips.includes(chip.name)}
												onChange={() => togglePolicyChip(chip.name)}
											/>
											{chip.item_name}
											<small>{chip.status}</small>
										</label>
									))}
								</div>
							</div>

							{saveError && <div className="login-error">{saveError.message}</div>}
						</div>

						<div className="drawer-footer">
							<button className="btn" type="button" onClick={() => setForm(null)}>
								Cancel
							</button>
							<button className="btn primary" type="submit" disabled={saving}>
								{saving ? "Saving…" : "Save"}
							</button>
						</div>
					</form>
				</div>
			)}
		</>
	);
}
