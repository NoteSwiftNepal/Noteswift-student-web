// The backend's video.duration is genuinely unreliable free text (confirmed
// directly against courseContentController.ts, logged to
// MOBILE_APP_CODE_ISSUES.md): for a live-class recording it's
// LiveClass.recordingDuration — a plain integer, in seconds — stringified
// with no unit or separator at all (e.g. "3600"); for a manually-uploaded
// video it's the whole number of minutes the teacher's upload form sent
// (Course.model.ts's ICourseModuleVideo.duration is a bare optional String,
// so older data may hold other text). Only the purely-numeric case is
// reformatted; anything else (already containing a colon, "min", etc.) is
// trusted as already human-readable rather than guessed at and mis-parsed.
// Uploads since 2026-11-04 also carry durationSeconds (exact), which callers
// should prefer.
export function formatSecondsToClock(totalSeconds: number): string {
  const s = Math.round(totalSeconds);
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

// A purely-numeric value is seconds for a live-class recording but whole
// MINUTES for a teacher upload (the teacher form has always asked for
// minutes) — the same split the mobile app's formatVideoDuration makes on
// `liveClassId`. Treating a teacher's "45" as seconds showed 0:45.
export function formatDuration(raw: string | undefined, isLiveClassRecording: boolean): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!/^\d+$/.test(trimmed)) return trimmed;
  const n = parseInt(trimmed, 10);
  if (n <= 0) return undefined;
  return formatSecondsToClock(isLiveClassRecording ? n : n * 60);
}
