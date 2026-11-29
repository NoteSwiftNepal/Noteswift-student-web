// When the server blocks a lesson (403 COURSE_ACCESS_REQUIRED: trial ended,
// access removed or frozen) — ported from mobile's lib/courseAccess.ts. The
// student gets the server's reason instead of "Request failed with status
// code 403", and the app refreshes enrollments, trials and locked courses so
// the course turns into a locked (browsable) one. Registered once from
// app/providers.tsx.
import api from "@/api/axios";
import { queryClient } from "@/lib/queryClient";
import { toast } from "@/hooks/use-toast";

export const COURSE_ACCESS_REQUIRED = "COURSE_ACCESS_REQUIRED";

/** True for an error the server returned because the student no longer has the course. */
export const isCourseAccessBlocked = (err: unknown): boolean => !!(err as any)?.courseAccessBlocked;

const REFRESH_EVERY_MS = 30_000;
let lastRefresh = 0;
let registered = false;

/** Says why, and refreshes access, at most once per 30 seconds (a page can make several requests). */
function onBlocked(message: string) {
  const now = Date.now();
  if (now - lastRefresh < REFRESH_EVERY_MS) return;
  lastRefresh = now;
  toast({ title: "This course is locked", description: message });
  for (const key of ["enrollments", "trials", "trials-ended", "locked-courses"]) {
    void queryClient.invalidateQueries({ queryKey: [key] });
  }
}

export function registerCourseAccessHandling() {
  if (registered) return;
  registered = true;
  api.interceptors.response.use(undefined, (error) => {
    const data = error?.response?.data;
    if (error?.response?.status === 403 && data?.code === COURSE_ACCESS_REQUIRED) {
      error.courseAccessBlocked = true;
      error.message = data.message || "You don't have access to this course.";
      onBlocked(error.message);
    }
    return Promise.reject(error);
  });
}
