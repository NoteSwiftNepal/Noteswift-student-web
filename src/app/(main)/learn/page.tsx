"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, CheckCircle2, ChevronRight, ClipboardList, FileText, GraduationCap, PlayCircle, PenLine } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useSelectedCourse } from "@/hooks/useSelectedCourse";
import { useAllSubjectContents, useSubjectSummary } from "@/hooks/queries/useSubjectContent";
import type { SubjectModule } from "@/types/subject-content";
import { getCourseId } from "@/lib/course";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineError } from "@/components/inline-error";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LiveClassList } from "@/components/learn/live-class-list";
import { DownloadsList } from "@/components/learn/downloads-list";

// Three pill tabs — Subjects, Live Classes, Saved — mirroring mobile's real
// app/(tabs)/Learn/LearnPage.tsx structure exactly (docs/DESIGN-STANDARDS.md
// §12 fix-pass). The previous web version diverged: a course-title header
// plus two outline buttons linking out to /learn/live-class and /downloads
// instead of real in-page tabs, and a "Downloads" entry that doesn't exist
// on mobile at all (mobile's third tab is "Saved Notes", not "Downloads").
// Subject card chips (as mobile, 2026-11-05): how many chapters, and how many
// of each resource the subject holds. Only non-zero kinds show.
type Counts = { videos: number; notes: number; dpps: number; solutions: number; tests: number };
const CHIPS: { key: keyof Counts; label: string; icon: LucideIcon }[] = [
  { key: "videos", label: "Videos", icon: PlayCircle },
  { key: "notes", label: "Notes", icon: FileText },
  { key: "dpps", label: "DPP", icon: ClipboardList },
  { key: "solutions", label: "Solutions", icon: CheckCircle2 },
  { key: "tests", label: "Tests", icon: PenLine },
];

// Fallback for a backend without /subject-summary (and for a locked course's
// preview): count from a subject's content (no test counts there).
function countFromModules(modules: SubjectModule[]): Counts {
  const c: Counts = { videos: 0, notes: 0, dpps: 0, solutions: 0, tests: 0 };
  for (const m of modules) {
    c.videos += m.videos?.length ?? 0;
    c.notes += m.notes?.length ?? 0;
    c.dpps += m.dpps?.length ?? 0;
    c.solutions += m.solutions?.length ?? 0;
  }
  return c;
}

export default function LearnPage() {
  const router = useRouter();
  const { selectedCourse, enrolledCourses, enrollmentsLoading, error, refetch, selectedLock } = useSelectedCourse();
  const subjectNames = selectedCourse?.subjects?.map((s) => s.name) ?? [];
  const courseId = selectedCourse ? getCourseId(selectedCourse) : undefined;
  // One small request for every subject's counts; a locked course (R93) is
  // refused it, so its counts come from each subject's preview. Only without
  // the summary does it fetch every subject's content.
  const { subjectSummary, subjectSummaryMissing, subjectSummaryFailed } = useSubjectSummary(selectedLock.locked ? undefined : courseId);
  const needContents = selectedLock.locked || subjectSummaryMissing || subjectSummaryFailed;
  const { subjectContents, isLoaded } = useAllSubjectContents(courseId, subjectNames, needContents);

  if (enrollmentsLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-md" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return <InlineError message="Couldn't load your courses." onRetry={() => refetch()} />;
  }

  if (enrolledCourses.length === 0 || !selectedCourse) {
    return enrolledCourses.length === 0 ? (
      <EmptyState
        icon={BookOpen}
        title="No course selected"
        description="Browse courses to get started."
        action={{ label: "Browse courses", onClick: () => router.push("/courses") }}
      />
    ) : (
      <EmptyState
        icon={BookOpen}
        title="No course selected"
        description="Select a course from My Batches to start learning."
        action={{ label: "Go to My Batches", onClick: () => router.push("/courses/my-batches") }}
      />
    );
  }

  return (
    <Tabs defaultValue="subjects">
      <TabsList>
        <TabsTrigger value="subjects">Subjects</TabsTrigger>
        <TabsTrigger value="live">Live Classes</TabsTrigger>
        <TabsTrigger value="saved">Saved</TabsTrigger>
      </TabsList>

      <TabsContent value="subjects">
        {selectedCourse.subjects && selectedCourse.subjects.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {selectedCourse.subjects.map((s) => {
              const summary = subjectSummary?.find((x) => x.subjectId === String((s as { _id?: string })._id)) ?? subjectSummary?.find((x) => x.name.trim() === s.name.trim());
              const content = subjectContents.get(s.name);
              const lessonCount = summary
                ? summary.chapters
                : subjectSummary
                  ? (s.modules?.length ?? 0) // a subject newer than the summary
                  : content
                    ? content.modules.length
                    : needContents && isLoaded
                      ? (s.modules?.length ?? 0)
                      : null;
              const counts: Counts | null = summary ?? (content ? countFromModules(content.modules) : null);
              return (
                <Link key={s.name} href={`/learn/subject/${encodeURIComponent(s.name)}`}>
                  <Card className="h-full transition-shadow duration-fast ease-standard hover:shadow-2">
                    <CardContent className="flex items-center gap-3 p-4">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-primary/10 text-primary">
                        <GraduationCap className="size-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-title text-foreground">{s.name}</p>
                        <div className="mt-1 text-caption text-muted-foreground">
                          {lessonCount === null ? (
                            <Skeleton className="h-3 w-16" />
                          ) : (
                            <span className="flex flex-wrap gap-1.5">
                              <span className="rounded-full border border-border bg-secondary/60 px-2 py-0.5">
                                {lessonCount} chapter{lessonCount === 1 ? "" : "s"}
                              </span>
                              {counts &&
                                CHIPS.filter((c) => counts[c.key] > 0).map((c) => (
                                  <span key={c.key} className="inline-flex items-center gap-1 rounded-full border border-border bg-secondary/60 px-2 py-0.5">
                                    <c.icon className="size-3" />
                                    {counts[c.key]} {c.label}
                                  </span>
                                ))}
                            </span>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        ) : (
          <EmptyState icon={BookOpen} title="No subjects configured for this course yet" />
        )}
      </TabsContent>

      <TabsContent value="live">
        <LiveClassList />
      </TabsContent>

      <TabsContent value="saved">
        <DownloadsList />
      </TabsContent>
    </Tabs>
  );
}
