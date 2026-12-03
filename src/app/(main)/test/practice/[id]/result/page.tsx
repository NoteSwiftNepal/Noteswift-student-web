"use client";

// Practice test result and review (2026-12-03): score, then every question
// with the student's pick, the right option and the explanation.
import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronLeft, X } from "lucide-react";
import { getPracticeTest, type PracticeResult, type PracticeResultQuestion } from "@/api/student/practice";
import { DIFFICULTY_LABEL, formatWhen } from "@/lib/practice";
import { cn } from "@/lib/utils";
import { LatexText } from "@/components/latex-preview";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RoutePlaceholder } from "@/components/route-placeholder";

type Filter = "all" | "wrong" | "skipped";

export default function PracticeResultPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<Filter>("all");

  const initial = useMemo(() => {
    const cached = queryClient.getQueryData<{ status: string; result?: PracticeResult }>(["practice-test", id]);
    return cached?.status === "submitted" ? cached.result : undefined;
  }, [queryClient, id]);

  const { data: result, isPending, error } = useQuery({
    queryKey: ["practice-result", id],
    queryFn: async () => {
      const res = await getPracticeTest(id);
      if (res.status !== "submitted") {
        router.replace(`/test/practice/${id}`);
        throw new Error("This practice test isn't submitted yet");
      }
      return res.result;
    },
    initialData: initial,
    staleTime: Infinity,
  });

  if (isPending && !result) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (error || !result) return <RoutePlaceholder title={(error as Error)?.message || "Result not found"} />;

  const wrong = result.answeredCount - result.correctCount;
  const skipped = result.totalQuestions - result.answeredCount;
  const percent = Math.round(result.percentage);
  const rankingNote = result.countsForRanking
    ? "This test counts toward your course ranking."
    : result.answeredCount * 2 < result.totalQuestions
      ? "Not counted for ranking: answer at least half the questions for a test to count."
      : "Not counted for ranking: only 3 practice tests a day count for each subject.";
  const shown = result.questions.filter((q) =>
    filter === "all" ? true : filter === "wrong" ? q.selected !== null && !q.isCorrect : q.selected === null,
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" className="shrink-0 text-muted-foreground" onClick={() => router.push("/test/practice/history")} aria-label="Back">
          <ChevronLeft className="size-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Practice result</h1>
          <p className="text-sm text-muted-foreground">
            {result.subjectName} · {DIFFICULTY_LABEL[result.difficulty] ?? "Any difficulty"} · {formatWhen(result.submittedAt)}
          </p>
        </div>
      </div>

      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-3xl font-bold tabular-nums text-foreground">{percent}%</p>
              <p className="text-sm text-muted-foreground">
                {result.correctCount} of {result.totalQuestions} correct{result.timedOut ? " · Time ran out" : ""}
              </p>
            </div>
            <dl className="flex gap-8 text-sm">
              <div>
                <dt className="text-muted-foreground">Correct</dt>
                <dd className="text-right font-semibold tabular-nums text-foreground">{result.correctCount}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Wrong</dt>
                <dd className="text-right font-semibold tabular-nums text-foreground">{wrong}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Skipped</dt>
                <dd className="text-right font-semibold tabular-nums text-foreground">{skipped}</dd>
              </div>
            </dl>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
          </div>
          <p className="text-xs text-muted-foreground">{rankingNote}</p>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-foreground">Review</h2>
          <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
            <TabsList>
              <TabsTrigger value="all">All: {result.totalQuestions}</TabsTrigger>
              <TabsTrigger value="wrong">Wrong: {wrong}</TabsTrigger>
              <TabsTrigger value="skipped">Skipped: {skipped}</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {shown.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-center text-sm text-muted-foreground">
              {filter === "wrong" ? "No wrong answers." : "No skipped questions."}
            </CardContent>
          </Card>
        ) : (
          shown.map((q) => <ReviewCard key={q.index} q={q} />)
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <Button onClick={() => router.push("/test/practice")}>New practice test</Button>
        <Button variant="outline" onClick={() => router.push("/test/practice/history")}>
          My practice tests
        </Button>
      </div>
    </div>
  );
}

function ReviewCard({ q }: { q: PracticeResultQuestion }) {
  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="text-sm font-medium text-foreground">
          <span className="text-muted-foreground">Q{q.index + 1}. </span>
          <LatexText content={q.questionText} hasLatex={q.hasLatex} />
          {q.selected === null && <span className="ml-2 text-xs font-normal text-muted-foreground">Not answered</span>}
        </div>
        {[q.imageUrl, q.diagramUrl].filter(Boolean).map((src) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={src} alt="" className="max-h-64 rounded-lg border border-border" />
        ))}
        <div className="space-y-2">
          {q.options.map((option, i) => {
            const isRight = i === q.correctIndex;
            const isWrongPick = i === q.selected && !isRight;
            return (
              <div
                key={i}
                className={cn(
                  "flex items-start gap-3 rounded-lg border p-3 text-sm",
                  isRight ? "border-success-500 bg-success-100/50" : isWrongPick ? "border-danger-500 bg-danger-100/50" : "border-border",
                )}
              >
                <span className="flex-1">
                  <LatexText content={option} hasLatex={q.hasLatex} />
                </span>
                {isRight && (
                  <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-success-700">
                    <Check className="size-3.5" />
                    {i === q.selected ? "Your answer" : "Correct"}
                  </span>
                )}
                {isWrongPick && (
                  <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-danger-700">
                    <X className="size-3.5" />
                    Your answer
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {q.explanation && (
          <div className="rounded-lg bg-secondary/60 p-3 text-sm">
            <p className="mb-0.5 text-xs font-semibold text-foreground">Explanation</p>
            <p className="text-muted-foreground">
              <LatexText content={q.explanation} hasLatex={q.hasLatex} />
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
