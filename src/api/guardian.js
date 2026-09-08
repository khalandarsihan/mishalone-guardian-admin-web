import { client } from "./client";

const METHOD = (name) => `/api/method/mishalone_guardian.api.${name}`;

export function getAdminOverview(institution) {
	return client.get(METHOD("get_admin_overview"), { institution });
}

export function getSiteActivity(institution) {
	return client.get(METHOD("get_site_activity"), { institution });
}

export function getActivityLog(institution, { dateFrom, dateTo, eventType } = {}) {
	return client.get(METHOD("get_activity_log"), {
		institution,
		date_from: dateFrom,
		date_to: dateTo,
		event_type: eventType,
	});
}

export function getStudentList(institution, { search, activityFilter, limitStart, limitPageLength } = {}) {
	return client.get(METHOD("get_student_list"), {
		institution,
		search,
		activity_filter: activityFilter,
		limit_start: limitStart,
		limit_page_length: limitPageLength,
	});
}

export function setEnforcementTier(institution, tier) {
	return client.post(METHOD("set_enforcement_tier"), { institution, tier });
}

export function listStudyModes(institution) {
	return client.get(METHOD("list_study_modes"), { institution });
}

export function createStudyMode(institution, modeName, startTime, endTime) {
	return client.post(METHOD("create_study_mode"), {
		institution,
		mode_name: modeName,
		start_time: startTime,
		end_time: endTime,
	});
}

export function updateStudyMode(name, { modeName, startTime, endTime } = {}) {
	return client.post(METHOD("update_study_mode"), {
		name,
		mode_name: modeName,
		start_time: startTime,
		end_time: endTime,
	});
}

export function deleteStudyMode(name) {
	return client.post(METHOD("delete_study_mode"), { name });
}

export function respondToAlert(alertId, action) {
	return client.post(METHOD("respond_to_alert"), { alert_id: alertId, action });
}

export function listPolicyChips(institution) {
	return client.get(METHOD("list_policy_chips"), { institution });
}

export function listDomainBlocklistSources() {
	return client.get(METHOD("list_domain_blocklist_sources"));
}

export function listEmergencyAllowlist(institution) {
	return client.get(METHOD("list_emergency_allowlist"), { institution });
}

export function requestStudentDetail(student) {
	return client.post(METHOD("request_student_detail"), { student });
}

export function getDetailRequestStatus(name) {
	return client.get(METHOD("get_detail_request_status"), { name });
}

// ---- Not yet implemented on the backend (mishalone_guardian/api.py) ----
// These calls will 404 until a backend session adds the corresponding
// @frappe.whitelist() functions — see this session's summary for the exact
// gap list. Built ahead of the backend per an explicit product decision to
// have the full admin-web UI in place first.

export function createPolicyChip(institution, itemName, status, strictOnly) {
	return client.post(METHOD("create_policy_chip"), {
		institution,
		item_name: itemName,
		status,
		strict_only: strictOnly,
	});
}

export function updatePolicyChip(name, { itemName, status, strictOnly } = {}) {
	return client.post(METHOD("update_policy_chip"), {
		name,
		item_name: itemName,
		status,
		strict_only: strictOnly,
	});
}

export function deletePolicyChip(name) {
	return client.post(METHOD("delete_policy_chip"), { name });
}

export function updateInstitutionDetails(institution, { institutionName, trustName } = {}) {
	return client.post(METHOD("update_institution_details"), {
		institution,
		institution_name: institutionName,
		trust_name: trustName,
	});
}

export function addEmergencyContact(institution, contactName, phoneNumber) {
	return client.post(METHOD("add_emergency_contact"), {
		institution,
		contact_name: contactName,
		phone_number: phoneNumber,
	});
}

export function removeEmergencyContact(institution, contactRowName) {
	return client.post(METHOD("remove_emergency_contact"), {
		institution,
		contact_row_name: contactRowName,
	});
}

export function getWeeklyReport(institution, weekStart) {
	return client.get(METHOD("get_weekly_report"), { institution, week_start: weekStart });
}

export function setStudyModePolicyChips(studyMode, policyChipNames) {
	return client.post(METHOD("set_study_mode_policy_chips"), {
		study_mode: studyMode,
		policy_chip_names: JSON.stringify(policyChipNames),
	});
}
