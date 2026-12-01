
export function formatDate(date: string, timezone: string) {
    return new Intl.DateTimeFormat("en-IN", {
        timeZone: timezone,
        day: "2-digit",
        month: "short",
        year: "numeric",
    }).format(new Date(date));
}

export function formatTime(date: string, timezone: string) {
    return new Intl.DateTimeFormat("en-IN", {
        timeZone: timezone,
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
    }).format(new Date(date));
}

export function formatTimeRange(
    start: string,
    end: string,
    timezone: string
) {
    return `${formatTime(start, timezone)} - ${formatTime(end, timezone)}`;
}
