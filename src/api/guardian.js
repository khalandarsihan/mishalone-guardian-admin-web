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
