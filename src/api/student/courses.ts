import api from "@/api/axios";
import type { LegacyApiResponse } from "@/types/api";
import type { Course, CourseEnrollment, TrialEnrollment } from "@/types/course";

// Course, enrollment and trial endpoints all use LegacyApiResponse<T>
// ({success, data, message}, real HTTP status codes) — confirmed against
// courseController.ts, trialController.ts and homepageController.ts, not
// the JsonResponse-wrapped ApiResponse<T> the rest of the backend uses.

export const getAllCourses = async (
  params?: { page?: number; limit?: number }
): Promise<LegacyApiResponse<{ courses: Course[]; pagination: { page: number; limit: number; total: number; pages: number } }>> => {
  const res = await api.get("/courses", { params });
  return res.data;
};

export const getFeaturedCourse = async (): Promise<LegacyApiResponse<Course>> => {
  const res = await api.get("/courses/featured");
  return res.data;
};

export const getHomepageUpcomingCourses = async (): Promise<
  LegacyApiResponse<{ courses: Course[] }>
> => {
  const res = await api.get("/courses/homepage/upcoming");
  return res.data;
};

export const getRecommendations = async (): Promise<
  LegacyApiResponse<{ recommendations: Course[] }>
> => {
  const res = await api.get("/courses/recommendations");
  return res.data;
};

export const enrollInCourse = async (
  courseId: string
): Promise<LegacyApiResponse<CourseEnrollment | { enrollment: CourseEnrollment; convertedFromTrial: boolean; trialId: string }>> => {
  const res = await api.post("/courses/enroll", { courseId });
  return res.data;
};

export const getUserEnrollments = async (
  userId: string
): Promise<LegacyApiResponse<CourseEnrollment[]>> => {
  const res = await api.get(`/courses/enrollments/${userId}`);
  return res.data;
};

export const selectCourse = async (
  courseId: string | null
): Promise<LegacyApiResponse<{ selectedCourseId: string | null }>> => {
  const res = await api.post("/courses/select", { courseId });
  return res.data;
};

// A subject/module content listing for the Learn feature (Phase 3) — NOT a
// full Course. `data.course` is a trimmed projection (id/title/description/
// program/duration/thumbnail/icon/status/type only — no price, rating, FAQ,
// syllabus, etc.), confirmed against courseContentController.ts. The course
// detail page uses useCourses() for the full Course object instead; this
// wrapper exists for when Phase 3 needs the enriched subjects/modules list.
export interface CourseContentSubject {
  name: string;
  description?: string;
  totalLessons: number;
  teacher: { id: string | null; name: string; email: string | null };
  modules: unknown[];
  syllabus?: string;
  objectives: string[];
  lastUpdated: string;
}

export interface CourseContent {
  course: Pick<
    Course,
    "_id" | "title" | "description" | "program" | "duration" | "thumbnail" | "icon" | "status" | "type"
  >;
  subjects: CourseContentSubject[];
  totalSubjects: number;
  assignedSubjects: number;
}

export const getCourseContent = async (
  courseId: string
): Promise<LegacyApiResponse<CourseContent>> => {
  const res = await api.get(`/courses/${courseId}/content`);
  return res.data;
};

// ─── Trials ─────────────────────────────────────────────────────────────
export const startFreeTrial = async (
  courseId: string
): Promise<LegacyApiResponse<TrialEnrollment>> => {
  const res = await api.post("/courses/trial/start", { courseId });
  return res.data;
};

// R93: courses whose free trial or temporary access ended. They stay
// browsable (subjects, chapter and lesson titles); every resource asks to enroll.
export interface LockedCourse {
  courseId: string;
  courseTitle: string;
  kind: "trial" | "temporary";
  endedAt: string | null;
}

export const getLockedCourses = async (): Promise<LockedCourse[]> => {
  try {
    const res = await api.get("/courses/locked");
    return res.data?.data?.courses ?? [];
  } catch (err: any) {
    // A backend without R93: nothing is locked-but-browsable there.
    if (err?.response?.status === 404) return [];
    throw err;
  }
};

export const getUserTrials = async (
  userId: string
): Promise<LegacyApiResponse<TrialEnrollment[]>> => {
  const res = await api.get(`/courses/trials/${userId}`);
  return res.data;
};

export const checkTrialStatus = async (
  courseId: string
): Promise<
  LegacyApiResponse<{
    isOnTrial: boolean;
    trial: Pick<TrialEnrollment, "id" | "trialStartedAt" | "trialExpiresAt"> | null;
  }>
> => {
  const res = await api.get(`/courses/trial/status/${courseId}`);
  return res.data;
};

// R99: after a free trial ends the student pays or removes the course.
export interface EndedTrial {
  courseId: string;
  courseTitle: string;
  endedAt: string;
}

/** Courses whose free trial ended and that the student still doesn't have (not removed). */
export const getEndedTrials = async (): Promise<LegacyApiResponse<{ trials: EndedTrial[] }>> => {
  const res = await api.get("/courses/trials/ended");
  return res.data;
};

/** Every course whose free trial this student has started (one per course, ever). */
export const getUsedTrials = async (): Promise<LegacyApiResponse<{ courseIds: string[] }>> => {
  const res = await api.get("/courses/trials/used");
  return res.data;
};

/** Removes an ended-trial course; its free trial can never be started again. */
export const removeTrialCourse = async (courseId: string): Promise<LegacyApiResponse<{ courseId: string; removedAt: string }>> => {
  const res = await api.post("/courses/trial/remove", { courseId });
  return res.data;
};

// A paid course's trial is never converted for free (backend D4, Sales & CRM
// plan): /courses/trial/convert and /courses/enroll answer 402 with code
// PAYMENT_REQUIRED and data.checkoutPath; only a free course still converts.
export const isPaymentRequired = (err: any): boolean => err?.response?.status === 402 && err?.response?.data?.code === "PAYMENT_REQUIRED";

export const convertTrialToFull = async (
  courseId: string
): Promise<LegacyApiResponse<CourseEnrollment>> => {
  const res = await api.post("/courses/trial/convert", { courseId });
  return res.data;
};
