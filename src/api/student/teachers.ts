import api from "@/api/axios";

// Know Your Teacher (ported from the mobile app's api/student/teachers.ts, 2026-11-18).

/** A teacher on a course's "Know your teacher" row (public, safe fields only). */
export interface CourseInstructor {
  id: string;
  name: string;
  photo: string | null;
  subjects: string[];
}

export interface TeacherPublicProfile {
  id: string;
  name: string;
  photo: string | null;
  bio: string | null;
  experienceYears: number | null;
  currentInstitution: string | null;
  qualifications: { degree?: string; field?: string; institution?: string; year?: number }[];
  positions: { title?: string; institution?: string; startDate?: string; endDate?: string }[];
  teaches: { subject: string; courses: string[] }[];
}

export async function getCourseInstructors(courseId: string): Promise<CourseInstructor[]> {
  const res = await api.get(`/courses/${courseId}/instructors`);
  return res.data?.data?.teachers ?? [];
}

export async function getTeacherPublicProfile(teacherId: string): Promise<TeacherPublicProfile> {
  const res = await api.get(`/courses/instructor/${teacherId}`);
  return res.data.data.teacher;
}
