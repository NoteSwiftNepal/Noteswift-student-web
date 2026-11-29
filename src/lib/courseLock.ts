// R93: a course the student can browse but not open — ported from mobile's
// lib/courseLock.ts.
//
// When a free trial or temporary access ends, the course stays selectable
// and the app keeps showing its subjects, chapters and lesson titles. Every
// resource (lessons, notes, tests, live classes, teacher help, AI help,
// doubts) shows "Enroll to get full access" instead, with a button to
// checkout (components/access/enroll-first.tsx). The server refuses these
// requests anyway (403 COURSE_ACCESS_REQUIRED); this only decides what the
// app shows, and avoids asking for content it would be refused.
import type { Course } from "@/types/course";
import type { LockedCourse } from "@/api/student/courses";

export type CourseAccess = "enrolled" | "trial" | "locked";

export type CourseLock =
  | { locked: false }
  | { locked: true; kind: LockedCourse["kind"] | "none"; courseId: string; courseTitle: string };

/** Same rule as the backend's isPaidCourse. */
export const isPaidCourse = (course: Pick<Course, "type" | "price"> | null | undefined) =>
  !!course && course.type !== "free" && !!course.price && course.price > 0;

/** Why the course is locked, in one sentence. */
export function lockReason(lock: Extract<CourseLock, { locked: true }>): string {
  if (lock.kind === "trial") return `Your free trial of ${lock.courseTitle} has ended.`;
  if (lock.kind === "temporary") return `Your temporary access to ${lock.courseTitle} has ended.`;
  return `You don't have access to ${lock.courseTitle} right now.`;
}

/** A trial still running: active and not past its end. */
export const isTrialRunning = (t: { isActive: boolean; trialExpiresAt: string }, now = Date.now()) =>
  t.isActive && new Date(t.trialExpiresAt).getTime() > now;
