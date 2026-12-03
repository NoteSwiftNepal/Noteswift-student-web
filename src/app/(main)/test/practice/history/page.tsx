"use client";

// My practice tests (2026-12-03): newest first; open a result or continue an
// unfinished test.
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, ClipboardList } from "lucide-react";
import { listPracticeTests, type PracticeSummary } from "@/api/student/practice";
import { useSelectedCourse } from "@/hooks/useSelectedCourse";
import { getCourseId } from "@/lib/course";
import { DIFFICULTY_LABEL, formatWhen, practiceKeys } from "@/lib/practice";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineError } from "@/components/inline-error";
import { CourseLockGate } from "@/components/access/enroll-first";

function PracticeHistoryPage() {
  const router = useRouter();
  const { selectedCourse } = useSelectedCourse();
  const courseId = selectedCourse ? getCourseId(selectedCourse) : "";

  const { data, isPending, error, refetch } = useQuery({
    queryKey: practiceKeys.list(courseId),
    queryFn: () => listPracticeTests(courseId),
    enabled: !!courseId,
    staleTime: 0,
  });

  const tests = data ?? [];
  const submitted = tests.filter((t) => t.status === "submitted");
  const average = submitted.length ? Math.round(submitted.reduce((n, t) => n + t.percentage, 0) / submitted.length) : 0;

  const open = (t: PracticeSummary) =>
    router.push(t.status === "submitted" ? `/test/practice/${t._id}/result` : `/test/practice/${t._id}`);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" className="shrink-0 text-muted-foreground" onClick={() => router.push("/test/practice")} aria-label="Back">
            <ChevronLeft className="size-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-foreground">My practice tests</h1>
            {submitted.length > 0 && (
              <p className="text-sm text-muted-foreground">
                {submitted.length} taken · average {average}%
              </p>
            )}
          </div>
        </div>
        <Button size="sm" onClick={() => router.push("/test/practice")}>
          New practice test
        </Button>
      </div>

      {!courseId || isPending ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 w-full rounded-md" />
          ))}
        </div>
      ) : error ? (
        <InlineError message={(error as Error).message || "Couldn't load your practice tests."} onRetry={() => refetch()} />
      ) : tests.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No practice tests yet" description="Make one from your subjects to check how well you know them." />
      ) : (
        <div className="space-y-3">
          {tests.map((t) => (
            <Card key={t._id} className="cursor-pointer transition-shadow hover:shadow-2" onClick={() => open(t)}>
              <CardContent className="flex items-center gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">{t.subjectName}</p>
                  <p className="text-xs text-muted-foreground">
                    {t.totalQuestions} questions · {DIFFICULTY_LABEL[t.difficulty] ?? "Any difficulty"} · {formatWhen(t.submittedAt || t.startedAt)}
                  </p>
                </div>
                {t.status === "in-progress" ? (
                  <span className="rounded-md bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">Continue</span>
                ) : (
                  <div className="text-right">
                    <p className="text-lg font-bold tabular-nums text-foreground">{Math.round(t.percentage)}%</p>
                    <p className="text-xs tabular-nums text-muted-foreground">
                      {t.correctCount}/{t.totalQuestions}
                    </p>
                  </div>
                )}
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export default function PracticeHistoryPageGated() {
  return (
    <CourseLockGate what="practice tests">
      <PracticeHistoryPage />
    </CourseLockGate>
  );
}
