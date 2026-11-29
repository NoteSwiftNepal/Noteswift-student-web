"use client";

// Class routine: the weekly live class timetable of each course the student
// is enrolled in (the mobile app's app/Routine/RoutinePage.tsx, opened from
// "Class Routine" next to Today's Classes). The routine comes from the
// backend (shared/data/liveClassRoutines.ts). Times are Nepal time; "Today"
// is the Nepal day too.
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ChevronLeft, Info } from "lucide-react";
import { getClassRoutine, type CourseRoutine, type RoutineDay } from "@/api/student/routine";
import { useSelectedCourse } from "@/hooks/useSelectedCourse";
import { getCourseId } from "@/lib/course";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { InlineError } from "@/components/inline-error";
import { cn } from "@/lib/utils";

const DAYS: { key: RoutineDay; label: string }[] = [
  { key: "sunday", label: "Sunday" },
  { key: "monday", label: "Monday" },
  { key: "tuesday", label: "Tuesday" },
  { key: "wednesday", label: "Wednesday" },
  { key: "thursday", label: "Thursday" },
  { key: "friday", label: "Friday" },
  { key: "saturday", label: "Saturday" },
];

// Soft subject colours in the app's palette (the same as mobile).
const PALETTE = [
  { bar: "#2563EB", bg: "#EFF6FF", text: "#1D4ED8" },
  { bar: "#7C3AED", bg: "#F5F3FF", text: "#6D28D9" },
  { bar: "#059669", bg: "#ECFDF5", text: "#047857" },
  { bar: "#D97706", bg: "#FFFBEB", text: "#B45309" },
  { bar: "#DB2777", bg: "#FDF2F8", text: "#BE185D" },
  { bar: "#0891B2", bg: "#ECFEFF", text: "#0E7490" },
];

/** "18:00" → "6:00 PM" */
function time12(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** Today's weekday in Nepal (UTC+5:45), whatever the computer's time zone. */
function nepalToday(): RoutineDay {
  const d = new Date(Date.now() + (5 * 60 + 45) * 60000);
  return DAYS[d.getUTCDay()].key;
}

function CourseRoutineView({ routine }: { routine: CourseRoutine }) {
  const today = nepalToday();
  const colorOf = useMemo(() => {
    const subjects = Array.from(new Set(routine.periods.map((p) => p.subject)));
    return (s: string) => PALETTE[Math.max(0, subjects.indexOf(s)) % PALETTE.length];
  }, [routine]);

  if (!routine.periods.length) {
    return <EmptyState icon={CalendarDays} title="Routine coming soon" description={`The live class routine for ${routine.courseTitle} will be added soon.`} />;
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-2">
        {DAYS.map(({ key, label }) => {
          const periods = routine.periods.filter((p) => p.day === key);
          const isToday = key === today;
          return (
            <section key={key} className={cn("rounded-2xl border bg-card p-4", isToday ? "border-primary/40" : "border-border")} aria-label={periods.length ? label : `${label}: no classes`}>
              <div className="flex items-center justify-between">
                <h2 className={cn("text-title", periods.length ? "text-foreground" : "text-muted-foreground")}>{label}</h2>
                {isToday ? (
                  <span className="rounded-full bg-primary/10 px-3 py-1 text-caption font-semibold text-primary">Today</span>
                ) : !periods.length ? (
                  <span className="text-body-sm text-muted-foreground">No classes</span>
                ) : null}
              </div>
              {isToday && !periods.length && <p className="mt-2 text-body-sm text-muted-foreground">No live classes today.</p>}
              {periods.map((p) => {
                const c = colorOf(p.subject);
                return (
                  <div key={`${p.period}-${p.start}`} className="mt-3 flex items-center" aria-label={`${label}, period ${p.period}, ${p.subject}, ${time12(p.start)} to ${time12(p.end)}`}>
                    <div className="w-20 shrink-0">
                      <p className="text-body-sm font-semibold text-foreground">{time12(p.start)}</p>
                      <p className="text-caption text-muted-foreground">to {time12(p.end)}</p>
                    </div>
                    <div className="flex min-w-0 flex-1 overflow-hidden rounded-xl" style={{ backgroundColor: c.bg }}>
                      <span className="w-1 shrink-0" style={{ backgroundColor: c.bar }} />
                      <div className="min-w-0 flex-1 px-3 py-2.5">
                        <p className="truncate text-body-sm font-semibold" style={{ color: c.text }}>{p.subject}</p>
                        <p className="text-caption text-slate-500">Period {p.period}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
      <p className="flex items-start gap-2 text-caption text-muted-foreground">
        <Info className="mt-0.5 size-3.5 shrink-0" />
        Times are Nepal time. If a class is moved, Today&apos;s Classes on the dashboard shows when it really starts.
      </p>
    </div>
  );
}

export default function RoutinePage() {
  const router = useRouter();
  const { selectedCourse } = useSelectedCourse();
  const { data: courses, isPending, isError, refetch } = useQuery({
    queryKey: ["classRoutine"],
    queryFn: getClassRoutine,
    staleTime: 10 * 60 * 1000,
  });
  const [courseId, setCourseId] = useState<string | null>(null);

  // Start on the selected course when it has a routine here, else the first.
  useEffect(() => {
    if (!courses?.length || (courseId && courses.some((c) => c.courseId === courseId))) return;
    const selectedId = selectedCourse ? getCourseId(selectedCourse) : "";
    setCourseId((courses.find((c) => c.courseId === selectedId) ?? courses[0]).courseId);
  }, [courses, courseId, selectedCourse]);

  const current = courses?.find((c) => c.courseId === courseId) ?? courses?.[0];

  let body: React.ReactNode;
  if (isPending) {
    body = (
      <div className="grid gap-3 md:grid-cols-2">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 w-full rounded-2xl" />)}
      </div>
    );
  } else if (isError) {
    body = <InlineError message="Couldn't load the routine." onRetry={() => refetch()} />;
  } else if (!courses?.length || !current) {
    body = (
      <EmptyState
        icon={CalendarDays}
        title="No class routine yet"
        description="Live classes come with an enrolled course. Enroll in a course to see its weekly routine here."
        action={{ label: "Browse courses", onClick: () => router.push("/courses") }}
      />
    );
  } else {
    body = (
      <>
        {courses.length > 1 ? (
          <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Course">
            {courses.map((c) => {
              const active = c.courseId === current.courseId;
              return (
                <button
                  key={c.courseId}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCourseId(c.courseId)}
                  className={cn(
                    "shrink-0 rounded-full border px-4 py-1.5 text-body-sm font-semibold transition-colors",
                    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:bg-secondary/60"
                  )}
                >
                  {c.courseTitle}
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-title text-foreground">{current.courseTitle}</p>
        )}
        <CourseRoutineView routine={current} />
      </>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="icon" className="shrink-0 text-muted-foreground" onClick={() => router.back()} aria-label="Back">
          <ChevronLeft className="size-4" />
        </Button>
        <h1 className="text-h2 text-foreground">Class Routine</h1>
      </div>
      {body}
    </div>
  );
}
