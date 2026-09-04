export function formatMinutes(totalMinutes) {
	const minutes = Math.round(totalMinutes || 0);
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	if (h === 0) return `${m}m`;
	return `${h}h ${m}m`;
}

/** "21:00:00" -> "9:00 PM" */
export function formatTimeOfDay(value) {
	if (!value) return "—";
	const [hStr, mStr] = String(value).split(":");
	let h = Number(hStr);
	const m = Number(mStr);
	const suffix = h >= 12 ? "PM" : "AM";
	h = h % 12 || 12;
	return `${h}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function formatEyebrowDate(date = new Date()) {
	const weekday = date.toLocaleDateString("en-US", { weekday: "long" }).toUpperCase();
	const day = date.getDate();
	const month = date.toLocaleDateString("en-US", { month: "long" }).toUpperCase();
	return `${weekday} · ${day} ${month}`;
}

export function greetingForHour(date = new Date()) {
	const h = date.getHours();
	if (h < 12) return "Good morning";
	if (h < 17) return "Good afternoon";
	return "Good evening";
}

export function firstName(fullName) {
	return fullName?.split(" ")[0] ?? "";
}

export function formatClockTime(value) {
	if (!value) return "—";
	const d = new Date(value.replace(" ", "T"));
	if (Number.isNaN(d.getTime())) return "—";
	return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export function formatRelativeTime(value) {
	if (!value) return "Never";
	const then = new Date(value.replace(" ", "T"));
	if (Number.isNaN(then.getTime())) return "Never";
	const diffMs = Date.now() - then.getTime();
	const minutes = Math.round(diffMs / 60000);
	if (minutes < 1) return "Just now";
	if (minutes < 60) return `${minutes}m ago`;
	const hours = Math.round(minutes / 60);
	if (hours < 24) return `${hours}h ago`;
	const days = Math.round(hours / 24);
	return `${days}d ago`;
}

export function eventTypeLabel(eventType, detail) {
	if (detail) return detail;
	return eventType;
}
