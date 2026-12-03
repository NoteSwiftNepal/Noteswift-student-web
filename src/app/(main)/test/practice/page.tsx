"use client";

// Practice test setup (2026-12-03), same as mobile app/Test/PracticeCreate.tsx:
// subject, chapters, difficulty, 10–40 questions, prefer new. The time per
// question is set by the teacher, so it is shown, not chosen.
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Minus, Plus } from "lucide-react";
import { useSelectedCourse } from "@/hooks/useSelectedCourse";
import { getCourseId } from "@/lib/course";
import { formatMinutes, practiceKeys } from "@/lib/practice";
import {
  createPracticeTest,
  getPracticeOptions,
  type PracticeApiError,
  type PracticeDifficulty,
  type PracticeSubject,
} from "@/api/student/practice";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { InlineError } from "@/components/inline-error";
import { EmptyState } from "@/components/ui/empty-state";
import { CourseLockGate } from "@/components/access/enroll-first";

const DIFFICULTIES: { id: PracticeDifficulty; label: string }[] = [
  { id: "any", label: "Any" },
  { id: "easy", label: "Easy" },
  { id: "medium", label: "Medium" },
  { id: "hard", label: "Hard" },
];

const STEP = 5;

function countFor(subject: PracticeSubject | undefined, chapters: number[], difficulty: PracticeDifficulty): number {
  if (!subject) return 0;
  const rows = chapters.length ? subject.chapters.filter((c) => chapters.includes(c.moduleNumber)) : subject.chapters;
  return rows.reduce((n, c) => n + (difficulty === "any" ? c.total : c[difficulty]), 0);
}

function PracticeCreatePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { selectedCourse } = useSelectedCourse();
  const courseId = selectedCourse ? getCourseId(selectedCourse) : "";

  const { data, isPending, error, refetch } = useQuery({
    queryKey: practiceKeys.options(courseId),
    queryFn: () => getPracticeOptions(courseId),
    enabled: !!courseId,
    staleTime: 0,
  });

  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [chapters, setChapters] = useState<number[]>([]);
  const [difficulty, setDifficulty] = useState<PracticeDifficulty>("any");
  const [count, setCount] = useState(10);
  const [preferNew, setPreferNew] = useState(true);
  const [starting, setStarting] = useState(false);

  const limits = data?.limits ?? { minQuestions: 10, maxQuestions: 40 };
  const subjects = useMemo(() => data?.subjects ?? [], [data]);
  const subject = subjects.find((s) => s.courseSubjectId === subjectId);

  useEffect(() => {
    if (!subjects.length) return;
    if (subjectId && subjects.some((s) => s.courseSubjectId === subjectId)) return;
    setSubjectId((subjects.find((s) => s.available) ?? subjects[0]).courseSubjectId);
  }, [subjects, subjectId]);

  const available = useMemo(() => countFor(subject, chapters, difficulty), [subject, chapters, difficulty]);
  const maxCount = Math.min(limits.maxQuestions, available);
  const enough = available >= limits.minQuestions;

  useEffect(() => {
    if (!enough) return;
    if (count > maxCount) setCount(maxCount);
    if (count < limits.minQuestions) setCount(limits.minQuestions);
  }, [enough, maxCount, count, limits.minQuestions]);

  const step = (dir: 1 | -1) =>
    setCount((c) =>
      dir > 0 ? Math.min(maxCount, Math.floor(c / STEP) * STEP + STEP) : Math.max(limits.minQuestions, Math.ceil(c / STEP) * STEP - STEP),
    );

  const toggleChapter = (n: number) => setChapters((prev) => (prev.includes(n) ? prev.filter((c) => c !== n) : [...prev, n]));

  const start = async () => {
    if (!subject || !enough || starting) return;
    setStarting(true);
    try {
      const test = await createPracticeTest({ courseId, courseSubjectId: subject.courseSubjectId, chapters, difficulty, count, preferNew });
      queryClient.setQueryData(["practice-test", test._id], { status: "in-progress", test });
      queryClient.invalidateQueries({ queryKey: practiceKeys.options(courseId) });
      queryClient.invalidateQueries({ queryKey: practiceKeys.list(courseId) });
      router.push(`/test/practice/${test._id}`);
    } catch (err) {
      const e = err as PracticeApiError;
      toast({
        title: e.code === "PRACTICE_IN_PROGRESS" ? "You have an unfinished practice test" : "Couldn't start the test",
        description: e.code === "PRACTICE_IN_PROGRESS" ? "Finish or submit it first." : e.message,
        variant: e.code === "PRACTICE_IN_PROGRESS" ? undefined : "destructive",
      });
      refetch();
      setStarting(false);
    }
  };

  const header = (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" className="shrink-0 text-muted-foreground" onClick={() => router.push("/test")} aria-label="Back">
          <ChevronLeft className="size-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Practice test</h1>
          <p className="text-sm text-muted-foreground">Make your own MCQ test. Questions are picked at random from your course.</p>
        </div>
      </div>
      <Button variant="outline" size="sm" onClick={() => router.push("/test/practice/history")}>
        My practice tests
      </Button>
    </div>
  );

  if (!courseId) {
    return (
      <div className="space-y-6">
        {header}
        <EmptyState title="No course selected" description="Select a course from My Batches to make a practice test." />
      </div>
    );
  }

  if (isPending) {
    return (
      <div className="space-y-6">
        {header}
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <Skeleton className="h-96 w-full rounded-md" />
          <Skeleton className="h-64 w-full rounded-md" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="space-y-6">
        {header}
        <InlineError message={(error as Error)?.message || "Couldn't load practice options."} onRetry={() => refetch()} />
      </div>
    );
  }

  const inProgress = data.inProgress;
  const noSubjectReady = !subjects.some((s) => s.available);
  const minutes = count * (subject?.minutesPerQuestion ?? 1);

  return (
    <div className="space-y-6">
      {header}

      {inProgress && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="text-sm font-semibold text-foreground">Unfinished practice test</p>
              <p className="text-sm text-muted-foreground">
                {inProgress.subjectName} · {inProgress.totalQuestions} questions. Finish it before starting a new one; the timer keeps running.
              </p>
            </div>
            <Button onClick={() => router.push(`/test/practice/${inProgress._id}`)}>Continue</Button>
          </CardContent>
        </Card>
      )}

      {noSubjectReady ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-sm font-semibold text-foreground">No questions yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Practice tests use the MCQ questions your teachers add. Check back once a subject has at least {limits.minQuestions}.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className={cn("grid gap-6 lg:grid-cols-[1fr_320px]", inProgress && "pointer-events-none opacity-50")}>
          <div className="space-y-6">
            <section className="space-y-2">
              <h2 className="text-base font-semibold text-foreground">Subject</h2>
              <div className="flex flex-wrap gap-2">
                {subjects.map((s) => {
                  const active = s.courseSubjectId === subjectId;
                  return (
                    <button
                      key={s.courseSubjectId}
                      type="button"
                      disabled={!s.available}
                      onClick={() => {
                        if (active) return;
                        setSubjectId(s.courseSubjectId);
                        setChapters([]);
                      }}
                      className={cn(
                        "rounded-lg border px-4 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                        active ? "border-primary bg-primary/5" : "border-border bg-card hover:bg-secondary/60",
                      )}
                    >
                      <span className={cn("block text-sm", active ? "font-semibold text-primary" : "font-medium text-foreground")}>{s.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {s.available ? `${s.totalQuestions} questions` : "Not enough questions"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {subject && (
              <>
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-semibold text-foreground">Chapters</h2>
                    {chapters.length > 0 && (
                      <button type="button" className="text-sm font-medium text-primary hover:underline" onClick={() => setChapters([])}>
                        Clear
                      </button>
                    )}
                  </div>
                  <Card>
                    <CardContent className="divide-y divide-border p-0">
                      <ChapterRow label="All chapters" count={countFor(subject, [], difficulty)} checked={chapters.length === 0} onToggle={() => setChapters([])} />
                      {subject.chapters.map((c) => (
                        <ChapterRow
                          key={c.moduleNumber}
                          label={c.moduleName}
                          count={difficulty === "any" ? c.total : c[difficulty]}
                          checked={chapters.includes(c.moduleNumber)}
                          onToggle={() => toggleChapter(c.moduleNumber)}
                        />
                      ))}
                    </CardContent>
                  </Card>
                </section>

                <section className="space-y-2">
                  <h2 className="text-base font-semibold text-foreground">Difficulty</h2>
                  <div className="inline-flex rounded-lg bg-secondary p-1">
                    {DIFFICULTIES.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setDifficulty(d.id)}
                        className={cn(
                          "rounded-md px-4 py-1.5 text-sm font-medium transition-colors",
                          difficulty === d.id ? "bg-card text-primary shadow-1" : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}
          </div>

          {subject && (
            <div className="lg:sticky lg:top-4 lg:self-start">
              <Card>
                <CardContent className="space-y-5 p-5">
                  <div>
                    <p className="text-sm font-semibold text-foreground">Number of questions</p>
                    {enough ? (
                      <>
                        <div className="mt-3 flex items-center justify-between">
                          <Button variant="outline" size="icon" onClick={() => step(-1)} disabled={count <= limits.minQuestions} aria-label="Fewer questions">
                            <Minus className="size-4" />
                          </Button>
                          <div className="text-center">
                            <p className="text-3xl font-bold tabular-nums text-foreground">{count}</p>
                            <p className="text-xs text-muted-foreground">questions</p>
                          </div>
                          <Button variant="outline" size="icon" onClick={() => step(1)} disabled={count >= maxCount} aria-label="More questions">
                            <Plus className="size-4" />
                          </Button>
                        </div>
                        <p className="mt-3 text-center text-xs text-muted-foreground">
                          {available} match your choices · {limits.minQuestions} to {maxCount} allowed
                        </p>
                      </>
                    ) : (
                      <p className="mt-2 text-sm text-muted-foreground">
                        {available === 0
                          ? "No questions match. Choose more chapters or any difficulty."
                          : `Only ${available} questions match. You need at least ${limits.minQuestions}. Choose more chapters or any difficulty.`}
                      </p>
                    )}
                  </div>

                  <label className="flex cursor-pointer items-start justify-between gap-3 border-t border-border pt-4">
                    <span>
                      <span className="block text-sm font-semibold text-foreground">Prefer new questions</span>
                      <span className="block text-xs text-muted-foreground">Questions you already got right come last.</span>
                    </span>
                    <Switch checked={preferNew} onCheckedChange={setPreferNew} />
                  </label>

                  <div className="border-t border-border pt-4">
                    <div className="mb-3 flex justify-between text-xs text-muted-foreground">
                      <span>{enough ? `${count} questions` : "Not enough questions"}</span>
                      <span>{enough ? `Time: ${formatMinutes(minutes)}` : ""}</span>
                    </div>
                    <Button className="w-full" onClick={start} disabled={!enough || starting || !!inProgress}>
                      {starting ? "Starting..." : "Start test"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function ChapterRow({ label, count, checked, onToggle }: { label: string; count: number; checked: boolean; onToggle: () => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-secondary/40">
      <Checkbox checked={checked} onCheckedChange={onToggle} />
      <span className={cn("flex-1 text-sm", checked ? "font-medium text-foreground" : "text-foreground/80")}>{label}</span>
      <span className="text-xs tabular-nums text-muted-foreground">{count}</span>
    </label>
  );
}

export default function PracticeCreatePageGated() {
  return (
    <CourseLockGate what="practice tests">
      <PracticeCreatePage />
    </CourseLockGate>
  );
}
