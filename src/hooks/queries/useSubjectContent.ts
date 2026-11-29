import { useQueries, useQuery } from "@tanstack/react-query";
import { getSubjectContent, getSubjectPreview, getSubjectSummary, type SubjectSummary } from "@/api/lessonProgress";
import type { SubjectContent } from "@/types/subject-content";
import { useSelectedCourse } from "@/hooks/useSelectedCourse";
import { isCourseAccessBlocked } from "@/lib/courseAccess";

// R93: for a locked course (trial or temporary access ended) the preview is
// fetched instead: the same chapters and item titles, without links, so the
// app shows what the course has while every item asks to enroll.
async function fetchSubject(courseId: string, subjectName: string, preview: boolean): Promise<SubjectContent> {
  const res = await (preview ? getSubjectPreview : getSubjectContent)(courseId, subjectName);
  if (!res.success) throw new Error(res.message || "Failed to load subject content");
  return res.data;
}
// A blocked course stays blocked: no retries.
const retryUnlessBlocked = (count: number, err: unknown) => !isCourseAccessBlocked(err) && count < 1;

// Same query key shape as mobile's hooks/queries/useSubjectContent.ts —
// ["subjectContent", courseId, subjectName].
export function useSubjectContent(courseId?: string, subjectName?: string) {
  const preview = useSelectedCourse().lockOf(courseId).locked;
  const query = useQuery({
    queryKey: ["subjectContent", courseId, subjectName, preview ? "preview" : "full"],
    queryFn: () => fetchSubject(courseId!, subjectName!, preview),
    enabled: !!courseId && !!subjectName,
    retry: retryUnlessBlocked,
  });

  return {
    subjectContent: query.data ?? null,
    subjectContentLoading: query.isPending,
    subjectContentError: query.error ? (query.error as Error).message : null,
    refetch: query.refetch,
  };
}

// Every subject of a course, fetched in parallel and keyed by subject name —
// ported from mobile's useAllSubjectContents (hooks/queries/useSubjectContent.ts),
// which exists for exactly this need: an accurate per-subject lesson count
// before the student has picked one, since the Course object's own embedded
// subjects[].modules can be a stale client snapshot (see that hook's own
// comment). Reuses the same getSubjectContent wrapper/cache entries as
// useSubjectContent above (one entry per subject, same key shape) rather
// than a separate bulk endpoint — selecting a subject afterward reads a warm
// cache instead of refetching.
export function useAllSubjectContents(courseId: string | undefined, subjectNames: string[], enabled = true) {
  const preview = useSelectedCourse().lockOf(courseId).locked;
  const queries = useQueries({
    queries: subjectNames.map((name) => ({
      queryKey: ["subjectContent", courseId, name, preview ? "preview" : "full"],
      queryFn: () => fetchSubject(courseId!, name, preview),
      enabled: !!courseId && enabled,
      retry: retryUnlessBlocked,
    })),
  });

  const subjectContents = new Map<string, SubjectContent>();
  queries.forEach((q, i) => {
    if (q.data) subjectContents.set(subjectNames[i], q.data);
  });

  return {
    subjectContents,
    isLoaded: queries.every((q) => q.isFetched),
  };
}

// Every subject's counts in one request (as mobile's useSubjectSummary).
// `missing`: the backend has no /subject-summary yet — count from content.
export function useSubjectSummary(courseId: string | undefined) {
  const query = useQuery({
    queryKey: ["subjectSummary", courseId],
    queryFn: () => getSubjectSummary(courseId!),
    enabled: !!courseId,
    retry: retryUnlessBlocked,
  });
  const data = query.data;
  return {
    subjectSummary: Array.isArray(data) ? (data as SubjectSummary[]) : null,
    subjectSummaryMissing: data === "missing",
    subjectSummaryFailed: query.isError,
  };
}
