// Small helpers shared by the practice test screens (app/(main)/test/practice).

/** "25 min", "1 h", "1 h 10 min" from a number of minutes (rounded up). */
export function formatMinutes(minutes: number): string {
  const m = Math.max(1, Math.ceil(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h} h ${rest} min` : `${h} h`;
}

/** "mm:ss", or "h:mm:ss" past an hour. */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
}

/** "3 Dec, 2:15 PM" in the device's locale. */
export function formatWhen(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const date = d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
  const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return `${date}, ${time}`;
}

export const DIFFICULTY_LABEL: Record<string, string> = {
  any: "Any difficulty",
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

/** Query keys, so screens can refresh each other. */
export const practiceKeys = {
  options: (courseId: string) => ["practice-options", courseId] as const,
  list: (courseId: string) => ["practice-list", courseId] as const,
};
