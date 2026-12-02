"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, CalendarClock, Clock, Play } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import type { DashboardLiveClass } from "@/types/dashboard";
import { SectionHeader } from "./section-header";
import { useAuthStore } from "@/stores/authStore";
import { useEnrollments, useTrials } from "@/hooks/queries/useEnrollments";
import { isTrialRunning } from "@/lib/courseLock";

// Today's Classes cards (owner's design, 2026-11-24, same as the mobile app):
// the teacher's photo on the left; beside it the subject, the chapter name,
// the lecture number (a small pill) and the time, each on its own line. Live classes first, then by time, nearest first.
// - Live: red-tinted card with a red stripe, a pulsing "LIVE NOW" tag, a red
//   ring on the photo and a Join button; the whole card opens the class.
//   Time in red.
// - Upcoming: time in blue. Clicking the time switches between the clock
//   time and how long until it starts (live: how long it has run).
// - Time passed but the teacher hasn't started: "Starting soon" only.

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "T";

const clock = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: true });

/** 2h 5m, 45m, <1m */
function span(ms: number) {
  const mins = Math.floor(Math.max(0, ms) / 60000);
  if (mins < 1) return "<1m";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}

const toMs = (iso?: string) => (iso ? new Date(iso).getTime() : NaN);

function ClassCard({ lc }: { lc: DashboardLiveClass }) {
  const router = useRouter();
  const [showSpan, setShowSpan] = useState(false);
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!showSpan) return;
    const id = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, [showSpan]);

  const live = lc.status === "live";
  const ended = !live && !!lc.ended;
  const start = live ? toMs(lc.startedAt ?? lc.scheduledAt) : toMs(lc.scheduledAt);
  const hasStart = Number.isFinite(start);
  const waiting = !live && !ended && hasStart && start < Date.now();
  let timeText: string;
  if (waiting) timeText = "Starting soon";
  else if (!hasStart) timeText = live ? "Live now" : "Time to be announced";
  else if (showSpan && !ended) timeText = live ? `for ${span(Date.now() - start)}` : `in ${span(start - Date.now())}`;
  else timeText = clock(start);
  const canToggle = !waiting && !ended && hasStart;
  const timeColor = waiting || ended ? "text-muted-foreground" : live ? "text-danger-500" : "text-primary";

  // "Chapter · Lecture 2" (as the mobile card, 2026-11-27): the lecture comes from
  // the number the teacher picked, else the title; either part may be missing.
  const second = [lc.moduleName, lc.lectureLabel].filter(Boolean).join(" · ");
  const href = live && lc.roomId ? `/learn/live-class/${lc.roomId}` : null;

  const time = (
    <>
      {!waiting && <Clock className="size-3" />}
      {timeText}
    </>
  );

  return (
    <div
      role={href ? "link" : "group"}
      tabIndex={href ? 0 : undefined}
      onClick={href ? () => router.push(href) : undefined}
      onKeyDown={href ? (e) => { if (e.key === "Enter") router.push(href); } : undefined}
      aria-label={`${live ? "Live now: " : ""}${lc.subjectName}${second ? `, ${second}` : ""}, ${timeText}, teacher ${lc.teacherName}`}
      className={cn(
        "flex overflow-hidden rounded-2xl border transition-[box-shadow,border-color] duration-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        live
          ? "cursor-pointer border-danger-500/40 bg-danger-100 shadow-md shadow-danger-500/10 hover:border-danger-500/70"
          : "border-border bg-card shadow-sm",
        ended && "opacity-70"
      )}
    >
      {live && <span className="w-1 shrink-0 bg-danger-500" aria-hidden />}
      <div className="flex min-w-0 flex-1 items-center gap-3 p-3.5">
        <div className={cn("shrink-0 rounded-full border-2 p-0.5", live ? "border-danger-500" : "border-primary/20")}>
          <Avatar className="size-11">
            {lc.teacherPhoto ? <AvatarImage src={lc.teacherPhoto} alt={lc.teacherName} className="object-cover" /> : null}
            <AvatarFallback className="bg-primary/10 text-sm font-bold text-primary">{initials(lc.teacherName || "")}</AvatarFallback>
          </Avatar>
        </div>

        <div className="min-w-0 flex-1">
          {live && (
            <span className="mb-0.5 flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-danger-500">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-danger-500 opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-danger-500" />
              </span>
              LIVE NOW
            </span>
          )}
          <p className="truncate text-sm font-semibold text-foreground">{lc.subjectName || "Live class"}</p>
          {/* Subject, chapter and lecture each on their own line (owner, 2026-12-02). */}
          {lc.moduleName && (
            <p className="flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
              <BookOpen className="size-3 shrink-0" />
              <span className="truncate">{lc.moduleName}</span>
            </p>
          )}
          {lc.lectureLabel && (
            <span
              className={cn(
                "mt-1 flex w-fit rounded-full px-2 py-0.5 text-[11px] font-semibold",
                live ? "bg-danger-500/15 text-danger-700" : "bg-primary/10 text-primary"
              )}
            >
              {lc.lectureLabel}
            </span>
          )}
          {canToggle ? (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setShowSpan((v) => !v); }}
              onKeyDown={(e) => e.stopPropagation()}
              title={showSpan ? "Show the time" : live ? "Show how long it has been live" : "Show how long until it starts"}
              className={cn("mt-1 inline-flex items-center gap-1 rounded text-[11px] font-semibold hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", timeColor)}
            >
              {time}
            </button>
          ) : (
            <span className={cn("mt-1 inline-flex items-center gap-1 text-[11px] font-semibold", timeColor)}>{time}</span>
          )}
        </div>

        {href && (
          <Link
            href={href}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-danger-500 py-1.5 pl-2.5 pr-3 text-xs font-semibold text-white hover:opacity-90"
          >
            <Play className="size-3 fill-current" />
            Join
          </Link>
        )}
      </div>
    </div>
  );
}

const rank = (lc: DashboardLiveClass) => (lc.status === "live" ? 0 : lc.ended ? 2 : 1);
const sortTime = (lc: DashboardLiveClass) => {
  const t = toMs(lc.status === "live" ? lc.startedAt ?? lc.scheduledAt : lc.scheduledAt);
  return Number.isFinite(t) ? t : Number.MAX_SAFE_INTEGER;
};

export function TodaysClassesSection({ classes }: { classes: DashboardLiveClass[] }) {
  const router = useRouter();
  const userId = useAuthStore((s) => s.user?.id);
  const { enrollments, enrollmentsLoading, error } = useEnrollments(userId);
  const { trials, trialsLoading } = useTrials(userId);
  // Live classes come with an active enrollment or (2026-11-29) a running free
  // trial, so a student with neither is told how to get them. Only once both
  // lists have really loaded; otherwise the usual empty text stays.
  const notEnrolled =
    !enrollmentsLoading && !trialsLoading && !error &&
    enrollments.filter((e) => e.isActive !== false).length === 0 &&
    !trials.some((t) => isTrialRunning(t));
  // The header link opens the weekly class routine (as mobile, 2026-11-24).
  const header = <SectionHeader title="Today's Classes" href="/learn/routine" linkLabel="Class Routine" />;

  if (classes.length === 0) {
    return (
      <section>
        {header}
        {notEnrolled ? (
          <EmptyState
            icon={CalendarClock}
            title="No live classes yet"
            description="Enroll in a course to get access to live classes."
            action={{ label: "Browse courses", onClick: () => router.push("/courses") }}
          />
        ) : (
          // Reassuring tone (§6.10) — an empty schedule today is expected/
          // normal, not a problem to fix, so no action button.
          <EmptyState icon={CalendarClock} title="No classes today" description="Check back later for upcoming live classes." />
        )}
      </section>
    );
  }

  // Live first, then upcoming nearest first, then today's ended ones.
  const ordered = classes.slice().sort((a, b) => rank(a) - rank(b) || sortTime(a) - sortTime(b));

  return (
    <section>
      {header}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ordered.map((lc) => (
          <ClassCard key={lc._id} lc={lc} />
        ))}
      </div>
    </section>
  );
}
