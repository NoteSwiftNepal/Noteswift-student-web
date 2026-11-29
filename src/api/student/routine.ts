import api from "@/api/axios";

// Class routine (ported from the mobile app's api/student/routine.ts, 2026-11-24).
export type RoutineDay = "sunday" | "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday";
export interface RoutinePeriod { day: RoutineDay; period: number; start: string; end: string; subject: string }
/** One enrolled course's weekly live class routine (Nepal time). periods is empty until it's added. */
export interface CourseRoutine { courseId: string; courseTitle: string; periods: RoutinePeriod[] }

export async function getClassRoutine(): Promise<CourseRoutine[]> {
  const res = await api.get("/learn/live-classes/routine");
  return res.data?.data?.courses ?? [];
}
