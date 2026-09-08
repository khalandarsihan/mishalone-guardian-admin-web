import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import {
	createPolicyChip,
	deletePolicyChip,
	listDomainBlocklistSources,
	listPolicyChips,
	updatePolicyChip,
} from "../../api/guardian";

const STATUS_OPTIONS = ["Allowed", "Blocked", "Educational Use Only"];

const emptyForm = { name: null, itemName: "", status: "Blocked", strictOnly: false };

export default function AppsWeb() {
	const { institution } = useOutletContext();

	const [chips, setChips] = useState(null);
	const [error, setError] = useState(null);
	const [domainSources, setDomainSources] = useState([]);
	const [form, setForm] = useState(null);
	const [saving, setSaving] = useState(false);
	const [saveError, setSaveError] = useState(null);

	function reload() {
		if (!institution) return;
		setError(null);
		listPolicyChips(institution)
			.then(setChips)
			.catch((err) => setError(err));
	}

	useEffect(reload, [institution]);

	useEffect(() => {
		listDomainBlocklistSources()
			.then(setDomainSources)
			.catch(() => setDomainSources([]));
	}, []);

	function openCreate() {
		setSaveError(null);
		setForm({ ...emptyForm });
	}

	function openEdit(chip) {
		setSaveError(null);
		setForm({ name: chip.name, itemName: chip.item_name, status: chip.status, strictOnly: !!chip.strict_only });
	}

	async function handleSave(e) {
		e.preventDefault();
		setSaving(true);
		setSaveError(null);
		try {
			// create_policy_chip/update_policy_chip don't exist on the backend
			// yet — these calls will 404 until a backend session adds them (see
			// this session's gap summary). Built now per an explicit product
			// decision to have the full CRUD UI in place ahead of the backend.
			if (form.name) {
				await updatePolicyChip(form.name, { itemName: form.itemName, status: form.status, strictOnly: form.strictOnly });
			} else {
				await createPolicyChip(institution, form.itemName, form.status, form.strictOnly);
			}
			setForm(null);
			reload();
		} catch (err) {
			setSaveError(err);
		} finally {
			setSaving(false);
		}
	}

	async function handleDelete(chip) {
		await deletePolicyChip(chip.name);
		reload();
	}

	const grouped = {
		Allowed: (chips ?? []).filter((c) => c.status === "Allowed"),
		Blocked: (chips ?? []).filter((c) => c.status === "Blocked"),
		"Educational Use Only": (chips ?? []).filter((c) => c.status === "Educational Use Only"),
	};

	return (
		<>
			<section className="welcome">
				<div>
					<div className="eyebrow">APPS &amp; WEB</div>
					<h2>Apps &amp; web policy</h2>
					<p>Manage which apps and categories are allowed, blocked, or Strict-tier only.</p>
				</div>
				<div className="quick">
					<button className="btn primary" type="button" onClick={openCreate}>
						+ Add policy chip
					</button>
				</div>
			</section>

			{error && <div className="state-banner error">Couldn't load policy chips: {error.message}</div>}

			{!error && chips === null && <div className="empty-state">Loading policy chips…</div>}

			{!error &&
				chips !== null &&
				Object.entries(grouped).map(([status, rows]) => (
					<section className="card policy-card" key={status}>
						<div className="card-head">
							<div>
								<h3>{status}</h3>
								<p>{rows.length} chip(s)</p>
							</div>
						</div>
						{rows.length === 0 && <div className="empty-state">Nothing in this category yet.</div>}
						{rows.length > 0 && (
							<div className="policy-chips">
								{rows.map((chip) => (
									<div
										className={`policy-chip editable ${status === "Blocked" ? "block" : "allow"}`}
										key={chip.name}
										onClick={() => openEdit(chip)}
									>
										<span>{status === "Blocked" ? "×" : "✓"}</span>
										<div>
											<b>{chip.item_name}</b>
											<small>{chip.strict_only ? "Strict tier only" : "All tiers"}</small>
										</div>
										<button
											className="chip-delete"
											type="button"
											onClick={(e) => {
												e.stopPropagation();
												handleDelete(chip);
											}}
										>
											×
										</button>
									</div>
								))}
							</div>
						)}
					</section>
				))}

			<section className="card">
				<div className="card-head">
					<div>
						<h3>Network-level blocklist categories</h3>
						<p>Always-on DNS filtering categories (Step 7) — read-only, configured platform-wide</p>
					</div>
				</div>
				{domainSources.length === 0 && <div className="empty-state">No blocklist categories configured.</div>}
				{domainSources.length > 0 && (
					<div className="activity-list">
						{domainSources.map((src) => (
							<div className="activity-row" key={src.category}>
								<span className="activity-badge amber">◌</span>
								<div>
									<b>{src.category}</b> <span>{src.always_block ? "Always blocked" : "Blocked by policy"}</span>
								</div>
							</div>
						))}
					</div>
				)}
			</section>

			{form && (
				<div className="drawer-backdrop" onClick={() => setForm(null)}>
					<form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSave}>
						<div className="drawer-head">
							<h3>{form.name ? "Edit policy chip" : "Add policy chip"}</h3>
							<button className="icon-btn" type="button" onClick={() => setForm(null)}>
								×
							</button>
						</div>
						<div className="drawer-body">
							<div className="field">
								<label htmlFor="itemName">App / category name</label>
								<input
									id="itemName"
									required
									value={form.itemName}
									onChange={(e) => setForm({ ...form, itemName: e.target.value })}
									placeholder="Social media"
								/>
							</div>
							<div className="field">
								<label htmlFor="status">Status</label>
								<select id="status" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
									{STATUS_OPTIONS.map((s) => (
										<option key={s} value={s}>
											{s}
										</option>
									))}
								</select>
							</div>
							<label className="checklist-item">
								<input
									type="checkbox"
									checked={form.strictOnly}
									onChange={(e) => setForm({ ...form, strictOnly: e.target.checked })}
								/>
								Strict tier only
							</label>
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
