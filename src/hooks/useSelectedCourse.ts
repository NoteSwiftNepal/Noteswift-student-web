import { useCallback, useMemo } from "react";
import { useMutation } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/authStore";
import { useEnrollments, useLockedCourses, useTrials } from "@/hooks/queries/useEnrollments";
import { useCourses } from "@/hooks/queries/useCourses";
import { selectCourse as apiSelectCourse } from "@/api/student/courses";
import { resolveCourse, getCourseId } from "@/lib/course";
import { isPaidCourse, isTrialRunning, type CourseAccess, type CourseLock, type TeacherHelpLock } from "@/lib/courseLock";
import type { Course } from "@/types/course";

// The single "which course is the student currently learning" mechanism —
// ported from mobile's stores/courseStore.ts (selectedCourseId/selectCourse/
// syncSelectedCourse), backed by the SAME server field mobile already
// persists to (Student.selectedCourseId, via POST /courses/select). Every
// consumer (header switcher, My Batches, Profile, Learn, Test, Ask) uses this
// one hook, so there is only one place selection logic lives.
//
// The courses a student can pick (2026-11-29, as mobile): active enrollments,
// courses on a running free trial, and (R93) courses whose trial or temporary
// access ended — those stay browsable but every resource asks to enroll.
// `enrolledCourses` is that whole list (the name is kept for its callers);
// `accessOf` / `lockOf` tell them apart.
//
// Resolution order mirrors syncSelectedCourse: the persisted
// selectedCourseId if it is still one of those courses, else the first
// enrolled course, else a trial, else a locked course. That fallback is
// local only; only an explicit selectCourse() call persists a choice.
export function useSelectedCourse() {
  const user = useAuthStore((s) => s.user);
  const updateUser = useAuthStore((s) => s.updateUser);
  const { enrollments, enrollmentsLoading, error, refetch } = useEnrollments(user?.id);
  const { trials, trialsLoading } = useTrials(user?.id);
  const { lockedCourses, lockedLoading } = useLockedCourses(user?.id);
  // The catalog only matters for locked courses (their entry has no course object).
  const { courses: catalog } = useCourses({ enabled: lockedCourses.length > 0 });

  const { enrolledCourses, access } = useMemo(() => {
    const list: Course[] = [];
    const access = new Map<string, CourseAccess>();
    const add = (course: Course | null | undefined, kind: CourseAccess) => {
      if (!course) return;
      const id = getCourseId(course);
      if (!id || access.has(id)) return;
      access.set(id, kind);
      list.push(course);
    };
    enrollments.filter((e) => e.isActive !== false).forEach((e) => add(resolveCourse(e.courseId), e.isTemporary ? "temporary" : "enrolled"));
    trials.filter((t) => isTrialRunning(t)).forEach((t) => add(resolveCourse(t.courseId), "trial"));
    lockedCourses.forEach((l) => {
      const course = catalog.find((c) => getCourseId(c) === l.courseId);
      // A free course never locks (same rule as the backend).
      if (course && isPaidCourse(course)) add(course, "locked");
    });
    return { enrolledCourses: list, access };
  }, [enrollments, trials, lockedCourses, catalog]);

  const selectedCourse = useMemo(() => {
    if (user?.selectedCourseId) {
      const match = enrolledCourses.find((c) => getCourseId(c) === user.selectedCourseId);
      if (match) return match;
    }
    const first = (kind: CourseAccess) => enrolledCourses.find((c) => access.get(getCourseId(c)) === kind);
    return first("enrolled") ?? first("temporary") ?? first("trial") ?? first("locked") ?? null;
  }, [user?.selectedCourseId, enrolledCourses, access]);

  const accessOf = useCallback((courseId: string | null | undefined): CourseAccess | null => (courseId ? access.get(courseId) ?? null : null), [access]);

  /** R93: whether the student can open this course's resources, and if not, why. */
  const lockOf = useCallback(
    (courseId: string | null | undefined): CourseLock => {
      if (!courseId || access.get(courseId) !== "locked") return { locked: false };
      const entry = lockedCourses.find((l) => l.courseId === courseId);
      const course = enrolledCourses.find((c) => getCourseId(c) === courseId);
      return { locked: true, kind: entry?.kind ?? "none", courseId, courseTitle: course?.title || entry?.courseTitle || "this course" };
    },
    [access, lockedCourses, enrolledCourses]
  );

  /** The selected course's free trial or temporary access end, for the countdown strip. */
  const accessEnd = useMemo((): { kind: "trial" | "temporary"; endsAt: number } | null => {
    if (!selectedCourse) return null;
    const id = getCourseId(selectedCourse);
    const kind = access.get(id);
    if (kind === "temporary") {
      const e = enrollments.find((en) => resolveCourse(en.courseId) && getCourseId(resolveCourse(en.courseId)!) === id && en.isActive !== false);
      return e?.temporaryEndsAt ? { kind: "temporary", endsAt: new Date(e.temporaryEndsAt).getTime() } : null;
    }
    if (kind === "trial") {
      const t = trials.find((tr) => resolveCourse(tr.courseId) && getCourseId(resolveCourse(tr.courseId)!) === id && isTrialRunning(tr));
      return t ? { kind: "trial", endsAt: new Date(t.trialExpiresAt).getTime() } : null;
    }
    return null;
  }, [selectedCourse, access, enrollments, trials]);

  /** Whether the selected course lets the student ask teachers, and why not. */
  const teacherHelpLock = useMemo((): TeacherHelpLock => {
    if (!selectedCourse) return { locked: false };
    const id = getCourseId(selectedCourse);
    const kind = access.get(id);
    const courseTitle = selectedCourse.title || "this course";
    if (kind === "temporary") return { locked: true, reason: "temporary", courseId: id, courseTitle };
    // Free courses have no trial and nothing to pay.
    if (kind === "trial" && isPaidCourse(selectedCourse)) return { locked: true, reason: "trial", courseId: id, courseTitle };
    return { locked: false };
  }, [selectedCourse, access]);

  const mutation = useMutation({
    mutationFn: (courseId: string) => apiSelectCourse(courseId),
    onSuccess: (res, courseId) => {
      if (!res.success || !user) return;
      updateUser({ ...user, selectedCourseId: courseId });
    },
  });

  return {
    selectedCourse,
    enrolledCourses,
    enrollments,
    // Waits for trials and locked courses too, so a page doesn't flash "no course" first.
    enrollmentsLoading: enrollmentsLoading || trialsLoading || lockedLoading,
    error,
    refetch,
    accessOf,
    lockOf,
    selectedLock: lockOf(selectedCourse ? getCourseId(selectedCourse) : null),
    accessEnd,
    teacherHelpLock,
    selectCourse: mutation.mutate,
    selectingCourse: mutation.isPending,
  };
}
