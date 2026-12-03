"use client";

// Taking a practice test (2026-12-03). Same layout as /test/[testId]. Picks
// are saved to the server shortly after each change, so leaving and coming
// back keeps them; the timer is the server's (expiresAt) and keeps running.
import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Clock } from "lucide-react";
import {
  getPracticeTest,
  savePracticeAnswers,
  submitPracticeTest,
  type PracticeApiError,
  type PracticeAttempt,
} from "@/api/student/practice";
import { formatClock, practiceKeys } from "@/lib/practice";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { LatexText } from "@/components/latex-preview";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { RoutePlaceholder } from "@/components/route-placeholder";
import { QuestionNavigator } from "@/components/test/question-navigator";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CourseLockGate } from "@/components/access/enroll-first";

const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];
const SAVE_DELAY_MS = 800;

function PracticeTestPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const queryClient = useQueryClient();

  const [test, setTest] = useState<PracticeAttempt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState(0);
  const [picks, setPicks] = useState<Record<number, number>>({});
  const [remaining, setRemaining] = useState<number | null>(null);
  const [showSubmit, setShowSubmit] = useState(false);
  const [showLeave, setShowLeave] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const picksRef = useRef(picks);
  picksRef.current = picks;
  const dirtyRef = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const submittedRef = useRef(false);
  // Server time minus browser time, so a wrong computer clock doesn't change the timer.
  const skewRef = useRef(0);

  const goToResult = useCallback(
    (result: unknown) => {
      queryClient.setQueryData(["practice-test", id], { status: "submitted", result });
      router.replace(`/test/practice/${id}/result`);
    },
    [id, queryClient, router],
  );

  useEffect(() => {
    let cancelled = false;
    const apply = (t: PracticeAttempt) => {
      skewRef.current = new Date(t.serverNow).getTime() - Date.now();
      const restored: Record<number, number> = {};
      for (const a of t.answers || []) restored[a.index] = a.selected;
      setPicks(restored);
      setTest(t);
    };
    const cached = queryClient.getQueryData<{ status: string; test?: PracticeAttempt }>(["practice-test", id]);
    if (cached?.status === "in-progress" && cached.test) {
      queryClient.removeQueries({ queryKey: ["practice-test", id] });
      apply(cached.test);
      return;
    }
    getPracticeTest(id)
      .then((res) => {
        if (cancelled) return;
        if (res.status === "submitted") goToResult(res.result);
        else apply(res.test);
      })
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [id, queryClient, goToResult]);

  const answersList = () => Object.entries(picksRef.current).map(([index, selected]) => ({ index: Number(index), selected }));

  const flushSave = useCallback(async () => {
    if (saveTimer.current) {
      clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    if (!dirtyRef.current || submittedRef.current) return;
    dirtyRef.current = false;
    try {
      await savePracticeAnswers(id, answersList());
    } catch (e) {
      const err = e as PracticeApiError;
      if (err.code !== "PRACTICE_SUBMITTED" && err.code !== "PRACTICE_TIME_UP") dirtyRef.current = true;
    }
  }, [id]);

  const submit = useCallback(
    async (timeUp: boolean) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      setShowSubmit(false);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      try {
        const result = await submitPracticeTest(id, answersList());
        if (test?.courseId) {
          queryClient.invalidateQueries({ queryKey: practiceKeys.options(test.courseId) });
          queryClient.invalidateQueries({ queryKey: practiceKeys.list(test.courseId) });
        }
        if (timeUp) toast({ title: "Time is up", description: "Your practice test was submitted." });
        goToResult(result);
      } catch (e) {
        if (timeUp) {
          // The server marks a timed-out test by itself; the history shows the result.
          toast({ title: "Time is up", description: "Your result will be in My practice tests." });
          router.replace("/test/practice/history");
          return;
        }
        submittedRef.current = false;
        setSubmitting(false);
        toast({ title: "Couldn't submit", description: (e as Error).message, variant: "destructive" });
      }
    },
    [id, test, queryClient, goToResult, router],
  );

  useEffect(() => {
    if (!test) return;
    const expires = new Date(test.expiresAt).getTime();
    const tick = () => {
      const left = Math.max(0, Math.round((expires - (Date.now() + skewRef.current)) / 1000));
      setRemaining(left);
      if (left <= 0) submit(true);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [test, submit]);

  // Save once more when leaving the page; warn before closing the tab with unsaved picks.
  useEffect(() => {
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current && !submittedRef.current) {
        flushSave();
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      flushSave();
    };
  }, [flushSave]);

  const pick = (index: number, option: number) => {
    if (submittedRef.current) return;
    setPicks((prev) => ({ ...prev, [index]: option }));
    dirtyRef.current = true;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flushSave, SAVE_DELAY_MS);
  };

  const leave = async () => {
    setShowLeave(false);
    await flushSave();
    router.push("/test/practice");
  };

  if (error) return <RoutePlaceholder title={error} />;
  if (!test) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const total = test.questions.length;
  const safeIndex = Math.min(current, Math.max(0, total - 1));
  const q = test.questions[safeIndex];
  const answered = Object.keys(picks).length;
  const answeredNumbers = new Set(Object.keys(picks).map((k) => Number(k) + 1));
  const low = remaining !== null && remaining <= 60;
  const isLast = safeIndex === total - 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" className="shrink-0 text-muted-foreground" onClick={() => setShowLeave(true)} aria-label="Leave test">
            <ChevronLeft className="size-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold text-foreground">Practice · {test.subjectName}</h1>
            <p className="text-xs text-muted-foreground">
              Question {safeIndex + 1} of {total}
            </p>
          </div>
        </div>
        <div
          className={cn(
            "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold tabular-nums",
            low ? "bg-destructive/10 text-destructive" : "bg-secondary text-foreground",
          )}
        >
          <Clock className="size-4" />
          {remaining === null ? "--:--" : formatClock(remaining)}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
        <Card>
          <CardContent className="p-5">
            <div className="space-y-4">
              {q.moduleName && <p className="text-xs text-muted-foreground">{q.moduleName}</p>}
              <div className="text-base font-medium text-foreground">
                <LatexText content={q.questionText} hasLatex={q.hasLatex} />
              </div>
              {[q.imageUrl, q.diagramUrl].filter(Boolean).map((src) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt="" className="max-h-72 rounded-lg border border-border" />
              ))}
              <div className="space-y-2">
                {q.options.map((option, index) => {
                  const selected = picks[q.index] === index;
                  return (
                    <button
                      key={index}
                      type="button"
                      onClick={() => pick(q.index, index)}
                      className={cn(
                        "flex w-full items-start gap-3 rounded-lg border p-3 text-left text-sm transition-colors",
                        selected ? "border-primary bg-primary/5 text-foreground" : "border-border hover:bg-secondary/60",
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                          selected ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground",
                        )}
                      >
                        {OPTION_LETTERS[index] ?? index + 1}
                      </span>
                      <span className="pt-0.5">
                        <LatexText content={option} hasLatex={q.hasLatex} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
              <Button variant="outline" size="sm" disabled={safeIndex === 0} onClick={() => setCurrent(safeIndex - 1)}>
                <ChevronLeft className="size-4" />
                Previous
              </Button>
              {isLast ? (
                <Button size="sm" onClick={() => setShowSubmit(true)} disabled={submitting}>
                  Finish
                </Button>
              ) : (
                <Button size="sm" onClick={() => setCurrent(safeIndex + 1)}>
                  Next
                  <ChevronRight className="size-4" />
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardContent className="space-y-3 p-4">
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                {answered} of {total} answered
              </p>
              <QuestionNavigator totalQuestions={total} currentIndex={safeIndex} answeredQuestionNumbers={answeredNumbers} onSelect={setCurrent} />
            </CardContent>
          </Card>
          <Button variant="outline" className="w-full" onClick={() => setShowSubmit(true)} disabled={submitting}>
            {submitting ? "Submitting..." : "Submit test"}
          </Button>
        </div>
      </div>

      <AlertDialog open={showSubmit} onOpenChange={setShowSubmit}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit test?</AlertDialogTitle>
            <AlertDialogDescription>
              You&apos;ve answered {answered} of {total} questions.
              {answered < total && ` Unanswered questions count as wrong.`}
              {answered * 2 < total && " Answer at least half for this test to count toward your ranking."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep reviewing</AlertDialogCancel>
            <AlertDialogAction onClick={() => submit(false)}>Submit</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showLeave} onOpenChange={setShowLeave}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Leave this test?</AlertDialogTitle>
            <AlertDialogDescription>
              Your answers are saved and you can continue later. The timer keeps running, and the test is submitted when time runs out.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={leave}>Leave</AlertDialogCancel>
            <AlertDialogAction onClick={() => setShowLeave(false)}>Keep going</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function PracticeTestPageGated() {
  return (
    <CourseLockGate what="practice tests">
      <PracticeTestPage />
    </CourseLockGate>
  );
}
