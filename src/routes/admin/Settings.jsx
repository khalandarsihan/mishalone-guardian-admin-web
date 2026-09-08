import { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
	addEmergencyContact,
	listEmergencyAllowlist,
	removeEmergencyContact,
	setEnforcementTier,
	updateInstitutionDetails,
} from "../../api/guardian";

export default function Settings() {
	const { institution, overview, reloadOverview } = useOutletContext();
	const { session } = useAuth();

	const currentInstitution = (session?.institutions ?? []).find((i) => i.name === institution);

	const [tierSaving, setTierSaving] = useState(false);

	const [detailsForm, setDetailsForm] = useState({ institutionName: "", trustName: "" });
	const [detailsSaving, setDetailsSaving] = useState(false);
	const [detailsError, setDetailsError] = useState(null);
	const [detailsSaved, setDetailsSaved] = useState(false);

	const [allowlist, setAllowlist] = useState(null);
	const [allowlistError, setAllowlistError] = useState(null);
	const [newContact, setNewContact] = useState({ contactName: "", phoneNumber: "" });
	const [contactSaving, setContactSaving] = useState(false);
	const [contactError, setContactError] = useState(null);

	useEffect(() => {
		if (currentInstitution) {
			setDetailsForm({
				institutionName: currentInstitution.institution_name ?? "",
				trustName: currentInstitution.trust_name ?? "",
			});
		}
	}, [currentInstitution]);

	function reloadAllowlist() {
		if (!institution) return;
		setAllowlistError(null);
		listEmergencyAllowlist(institution)
			.then(setAllowlist)
			.catch((err) => setAllowlistError(err));
	}

	useEffect(reloadAllowlist, [institution]);

	const isStrict = overview?.enforcement_tier === "Strict";

	async function handleTierChange(tier) {
		if (!institution || tierSaving || overview?.enforcement_tier === tier) return;
		setTierSaving(true);
		try {
			await setEnforcementTier(institution, tier);
			await reloadOverview?.();
		} finally {
			setTierSaving(false);
		}
	}

	async function handleSaveDetails(e) {
		e.preventDefault();
		setDetailsSaving(true);
		setDetailsError(null);
		setDetailsSaved(false);
		try {
			// update_institution_details doesn't exist on the backend yet — only
			// set_enforcement_tier can write to Guardian Institution today. This
			// call will 404 until a backend session adds it.
			await updateInstitutionDetails(institution, detailsForm);
			setDetailsSaved(true);
		} catch (err) {
			setDetailsError(err);
		} finally {
			setDetailsSaving(false);
		}
	}

	async function handleAddContact(e) {
		e.preventDefault();
		setContactSaving(true);
		setContactError(null);
		try {
			// add_emergency_contact doesn't exist on the backend yet —
			// list_emergency_allowlist is read-only today. This call will 404
			// until a backend session adds it.
			await addEmergencyContact(institution, newContact.contactName, newContact.phoneNumber);
			setNewContact({ contactName: "", phoneNumber: "" });
			reloadAllowlist();
		} catch (err) {
			setContactError(err);
		} finally {
			setContactSaving(false);
		}
	}

	async function handleRemoveContact(row) {
		try {
			// remove_emergency_contact doesn't exist on the backend yet, and
			// list_emergency_allowlist doesn't return a row identifier to target
			// for removal either — this call will 404 until both are added.
			await removeEmergencyContact(institution, row.name ?? row.contact_name);
			reloadAllowlist();
		} catch (err) {
			setContactError(err);
		}
	}

	return (
		<>
			<section className="welcome">
				<div>
					<div className="eyebrow">SETTINGS</div>
					<h2>Institution settings</h2>
					<p>Enforcement tier, institution details, and the emergency allowlist.</p>
				</div>
			</section>

			<section className="card policy-card">
				<div className="card-head">
					<div>
						<h3>Enforcement tier</h3>
						<p>Institution-wide — applies during every study mode</p>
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
					<div className="tier-note" style={{ display: "flex" }}>
						<span style={{ fontSize: 15 }}>⚠</span>
						<div>
							<b>Strict mode is active for this hostel</b>
							Phones re-lock automatically if reopened during study hours, and calls/SMS are limited to the
							emergency allowlist below.
						</div>
					</div>
				)}
			</section>

			<section className="card">
				<div className="card-head">
					<div>
						<h3>Institution details</h3>
						<p>General information for this institution</p>
					</div>
				</div>
				<form className="drawer-body" onSubmit={handleSaveDetails}>
					<div className="field">
						<label htmlFor="institutionName">Institution name</label>
						<input
							id="institutionName"
							value={detailsForm.institutionName}
							onChange={(e) => setDetailsForm({ ...detailsForm, institutionName: e.target.value })}
						/>
					</div>
					<div className="field">
						<label htmlFor="trustName">Trust name</label>
						<input
							id="trustName"
							value={detailsForm.trustName}
							onChange={(e) => setDetailsForm({ ...detailsForm, trustName: e.target.value })}
						/>
					</div>
					{detailsError && <div className="login-error">{detailsError.message}</div>}
					{detailsSaved && <div className="field-note">Saved.</div>}
					<div className="drawer-footer" style={{ padding: 0, marginTop: 8 }}>
						<button className="btn primary" type="submit" disabled={detailsSaving}>
							{detailsSaving ? "Saving…" : "Save details"}
						</button>
					</div>
				</form>
			</section>

			<section className="card">
				<div className="card-head">
					<div>
						<h3>Emergency allowlist</h3>
						<p>Phone numbers always reachable regardless of enforcement tier</p>
					</div>
				</div>

				{allowlistError && <div className="empty-state">Couldn't load allowlist: {allowlistError.message}</div>}
				{!allowlistError && allowlist === null && <div className="empty-state">Loading allowlist…</div>}
				{!allowlistError && allowlist !== null && allowlist.length === 0 && (
					<div className="empty-state">No emergency contacts yet.</div>
				)}
				{!allowlistError && allowlist && allowlist.length > 0 && (
					<div className="activity-list">
						{allowlist.map((row, i) => (
							<div className="activity-row" key={row.name ?? `${row.contact_name}-${i}`}>
								<span className="activity-badge good">☎</span>
								<div>
									<b>{row.contact_name}</b> <span>{row.phone_number}</span>
								</div>
								<button type="button" onClick={() => handleRemoveContact(row)}>
									Remove
								</button>
							</div>
						))}
					</div>
				)}

				<form className="drawer-body" onSubmit={handleAddContact}>
					<div className="field-row">
						<div className="field">
							<label htmlFor="contactName">Contact name</label>
							<input
								id="contactName"
								required
								value={newContact.contactName}
								onChange={(e) => setNewContact({ ...newContact, contactName: e.target.value })}
								placeholder="Warden (Yusuf Rahman)"
							/>
						</div>
						<div className="field">
							<label htmlFor="phoneNumber">Phone number</label>
							<input
								id="phoneNumber"
								required
								value={newContact.phoneNumber}
								onChange={(e) => setNewContact({ ...newContact, phoneNumber: e.target.value })}
								placeholder="+91…"
							/>
						</div>
					</div>
					{contactError && <div className="login-error">{contactError.message}</div>}
					<div className="drawer-footer" style={{ padding: 0, marginTop: 8 }}>
						<button className="btn" type="submit" disabled={contactSaving}>
							{contactSaving ? "Adding…" : "+ Add contact"}
						</button>
					</div>
				</form>
			</section>
		</>
	);
}
