import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getEndedTrials, getLockedCourses, getUsedTrials, getUserEnrollments, getUserTrials } from "@/api/student/courses";
import type { CourseEnrollment, TrialEnrollment } from "@/types/course";

// Query key convention matches mobile's naming pattern (["courses"],
// ["dashboard", ...]) even though mobile itself keeps enrollments in
// courseStore rather than React Query — ["enrollments", userId] is the new
// hook this phase introduces, not a port of an existing mobile hook.
export function useEnrollments(userId: string | undefined) {
  const query = useQuery({
    queryKey: ["enrollments", userId],
    queryFn: async (): Promise<CourseEnrollment[]> => {
      const response = await getUserEnrollments(userId!);
      if (!response.success) {
        throw new Error(response.message || "Failed to fetch enrollments");
      }
      return response.data;
    },
    enabled: !!userId,
  });

  return {
    enrollments: query.data ?? [],
    enrollmentsLoading: query.isPending,
    error: query.error,
    refetch: query.refetch,
  };
}

// Colocated with useEnrollments rather than its own file — trials and
// enrollments are two views of "what course access does this student have,"
// fetched and invalidated together everywhere they're used in this phase.
export function useTrials(userId: string | undefined) {
  const query = useQuery({
    queryKey: ["trials", userId],
    queryFn: async (): Promise<TrialEnrollment[]> => {
      const response = await getUserTrials(userId!);
      if (!response.success) {
        throw new Error(response.message || "Failed to fetch trials");
      }
      return response.data;
    },
    enabled: !!userId,
  });

  return {
    trials: query.data ?? [],
    trialsLoading: query.isPending,
    error: query.error,
    refetch: query.refetch,
  };
}

// R99: ended trials (for the "your trial has ended" dialog) and every course
// whose trial was used (the course page then offers only Enroll).
export function useEndedTrials(userId: string | undefined) {
  const query = useQuery({
    queryKey: ["trials-ended", userId],
    queryFn: async () => {
      const response = await getEndedTrials();
      if (!response.success) throw new Error(response.message || "Failed to fetch ended trials");
      return response.data.trials ?? [];
    },
    enabled: !!userId,
  });
  return { endedTrials: query.data ?? [], isFetched: query.isFetched, refetch: query.refetch };
}

export function useUsedTrials(userId: string | undefined) {
  const query = useQuery({
    queryKey: ["trials-used", userId],
    queryFn: async () => {
      const response = await getUsedTrials();
      if (!response.success) throw new Error(response.message || "Failed to fetch used trials");
      return (response.data.courseIds ?? []).map(String);
    },
    enabled: !!userId,
  });
  return { usedTrialCourseIds: query.data ?? [] };
}

// R93: courses the student can browse but not open (trial or temporary access ended).
export function useLockedCourses(userId: string | undefined) {
  const query = useQuery({
    queryKey: ["locked-courses", userId],
    queryFn: getLockedCourses,
    enabled: !!userId,
  });
  return { lockedCourses: query.data ?? [], lockedLoading: query.isPending && !!userId };
}

// Shared invalidation after enroll / trial-start / trial-convert / unlock-code
// redemption mutations — all four change both enrollments and trials.
export function useInvalidateCourseAccess(userId: string | undefined) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ["enrollments", userId] });
    queryClient.invalidateQueries({ queryKey: ["trials", userId] });
    queryClient.invalidateQueries({ queryKey: ["trials-ended", userId] });
    queryClient.invalidateQueries({ queryKey: ["trials-used", userId] });
    queryClient.invalidateQueries({ queryKey: ["locked-courses", userId] });
  };
}
