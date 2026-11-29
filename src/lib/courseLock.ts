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

export type CourseAccess = "enrolled" | "temporary" | "trial" | "locked";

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

/**
 * Asking teachers is part of a paid course (mobile's lib/teacherHelpAccess.ts):
 * a student on a free trial of a paid course, or with temporary access, sees
 * a "pay first" card instead of the ways to reach a teacher. Lessons are not affected.
 */
export type TeacherHelpLock = { locked: false } | { locked: true; reason: "trial" | "temporary"; courseId: string; courseTitle: string };

export function teacherHelpMessage(lock: Extract<TeacherHelpLock, { locked: true }>) {
  const access = lock.reason === "trial" ? "You're on a free trial of" : "You have temporary access to";
  return `${access} ${lock.courseTitle}. Pay for the course to ask your teachers questions and get guidance made for you.`;
}

/** A trial still running: active and not past its end. */
export const isTrialRunning = (t: { isActive: boolean; trialExpiresAt: string }, now = Date.now()) =>
  t.isActive && new Date(t.trialExpiresAt).getTime() > now;
