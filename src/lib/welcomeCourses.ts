// After sign-up the dashboard shows every course once (as the mobile app's
// lib/welcomeCourses.ts, 2026-11-18). The flag is set when registration
// completes and cleared when the student closes the dialog or opens a
// course. Kept in this browser only: a missing flag just means no dialog.
const key = (userId: string) => `noteswift:welcome-courses:${userId}`;

export function markWelcomeCoursesPending(userId: string | undefined) {
  if (!userId) return;
  try {
    localStorage.setItem(key(userId), "1");
  } catch {
    /* storage unavailable: no welcome dialog, nothing else breaks */
  }
}

export function isWelcomeCoursesPending(userId: string | undefined): boolean {
  if (!userId) return false;
  try {
    return localStorage.getItem(key(userId)) === "1";
  } catch {
    return false;
  }
}

export function clearWelcomeCourses(userId: string | undefined) {
  if (!userId) return;
  try {
    localStorage.removeItem(key(userId));
  } catch {
    /* ignore */
  }
}
