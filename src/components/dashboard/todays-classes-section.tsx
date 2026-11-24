import Link from "next/link";
import { CalendarClock, Clock, Play } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/utils";
import type { DashboardLiveClass } from "@/types/dashboard";
import { SectionHeader } from "./section-header";

// Today's Classes cards (owner's redesign, 2026-11-24, same as the mobile
// app): the teacher's photo on the left; the subject, the lecture number and
// the start time beside it. A live class gets a red ring, a LIVE tag and a
// Join button (the whole card links to it). Upcoming classes show their start
// time only: no countdown and no "Notify me".

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "T";

const clock = (iso?: string) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: true }) : null;

function ClassCard({ lc }: { lc: DashboardLiveClass }) {
  const live = lc.status === "live";
  const ended = !live && !!lc.ended;
  const scheduledMs = lc.scheduledAt ? new Date(lc.scheduledAt).getTime() : NaN;
  const waiting = !live && !ended && Number.isFinite(scheduledMs) && scheduledMs < Date.now();
  const time = clock(live ? lc.startedAt ?? lc.scheduledAt : lc.scheduledAt);
  const timeText = live
    ? time ? `Started at ${time}` : "Live now"
    : ended
      ? time ? `Was at ${time}` : "Ended"
      : time ? `Starts at ${time}` : "Time to be announced";
  const second = lc.lectureLabel || lc.moduleName;
  const href = live && lc.roomId ? `/learn/live-class/${lc.roomId}` : null;

  const card = (
    <div
      className={cn(
        "flex items-center gap-3 rounded-2xl border bg-card p-3.5 shadow-sm transition-[box-shadow,border-color] duration-base",
        live ? "border-danger-500/30 hover:border-danger-500/60 hover:shadow-md" : "border-border",
        ended && "opacity-70"
      )}
    >
      <div className="relative shrink-0">
        <div className={cn("rounded-full border-2 p-0.5", live ? "border-danger-500" : "border-primary/20")}>
          <Avatar className="size-11">
            {lc.teacherPhoto ? <AvatarImage src={lc.teacherPhoto} alt={lc.teacherName} className="object-cover" /> : null}
            <AvatarFallback className="bg-primary/10 text-sm font-bold text-primary">{initials(lc.teacherName || "")}</AvatarFallback>
          </Avatar>
        </div>
        {live && (
          <span className="absolute -bottom-1.5 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-full border-2 border-card bg-danger-500 px-1.5 py-px text-[9px] font-bold tracking-wide text-white">
            <span className="size-1 animate-pulse rounded-full bg-white" />
            LIVE
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground">{lc.subjectName || "Live class"}</p>
        {second && <p className="truncate text-xs text-muted-foreground">{second}</p>}
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
              live ? "bg-danger-100 text-danger-700" : waiting ? "bg-warning-100 text-warning-700" : ended ? "bg-secondary text-secondary-foreground" : "bg-primary/10 text-primary"
            )}
          >
            <Clock className="size-3" />
            {timeText}
          </span>
          {waiting && <span className="text-[11px] text-muted-foreground">Starting soon</span>}
        </div>
      </div>

      {live && (
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-danger-500 py-1.5 pl-2.5 pr-3 text-xs font-semibold text-white">
          <Play className="size-3 fill-current" />
          Join
        </span>
      )}
    </div>
  );

  const label = `${lc.subjectName}${second ? `, ${second}` : ""}, ${timeText}, teacher ${lc.teacherName}`;
  return href ? (
    <Link href={href} aria-label={`Join ${label}`} className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {card}
    </Link>
  ) : (
    <div aria-label={label} role="group">
      {card}
    </div>
  );
}

export function TodaysClassesSection({ classes }: { classes: DashboardLiveClass[] }) {
  if (classes.length === 0) {
    return (
      <section>
        <SectionHeader title="Today's Classes" />
        {/* Reassuring tone (§6.10) — an empty schedule today is expected/
            normal, not a problem to fix, so no action button. */}
        <EmptyState
          icon={CalendarClock}
          title="No classes today"
          description="Check back later for upcoming live classes."
        />
      </section>
    );
  }

  return (
    <section>
      <SectionHeader title="Today's Classes" href="/learn/live-class" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {classes.map((lc) => (
          <ClassCard key={lc._id} lc={lc} />
        ))}
      </div>
    </section>
  );
}
