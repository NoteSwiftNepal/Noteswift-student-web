import { useMemo } from "react";
import { useLiveClasses } from "@/hooks/queries/useLiveClasses";
import type { LiveClass } from "@/types/live-class";
import type { DashboardLiveClass } from "@/types/dashboard";

// Today's Classes on the dashboard (2026-11-29): every enrolled course's and
// every free-trial course's classes for today, as the mobile Home card does —
// not just the selected course's (the /dashboard endpoint only returns the
// one it's scoped to). From /learn/live-classes, polled every 30s so a class
// going live shows without a reload. "Today" is the Nepal day. Classes of a
// course whose access ended (R93, `locked`) are left out here.
const NEPAL_OFFSET_MS = (5 * 60 + 45) * 60 * 1000;
const nepalDay = (ms: number) => Math.floor((ms + NEPAL_OFFSET_MS) / 86_400_000);

function isToday(lc: LiveClass, today: number): boolean {
  if (lc.status === "ongoing") return true;
  const when = lc.status === "completed" ? lc.startedAt ?? lc.scheduledAt : lc.scheduledAt;
  return !!when && nepalDay(new Date(when).getTime()) === today;
}

const toCard = (lc: LiveClass): DashboardLiveClass => ({
  _id: lc.id,
  title: lc.title,
  courseName: lc.courseName ?? "",
  subjectName: lc.subject,
  teacherName: lc.teacherData?.name || lc.teacher,
  teacherPhoto: lc.teacherData?.profilePhoto ?? null,
  moduleName: lc.module,
  lectureLabel: lc.lectureLabel ?? null,
  ended: lc.status === "completed",
  scheduledAt: lc.scheduledAt ?? undefined,
  startedAt: lc.startedAt ?? undefined,
  duration: lc.duration,
  participants: 0,
  status: lc.status === "ongoing" ? "live" : "upcoming",
  roomId: lc.roomId,
});

export function useTodaysLiveClasses() {
  const { liveClasses, liveClassesLoading } = useLiveClasses(undefined, { refetchInterval: 30000 });
  const classes = useMemo(() => {
    const today = nepalDay(Date.now());
    return liveClasses.filter((lc) => !lc.locked && isToday(lc, today)).map(toCard);
  }, [liveClasses]);
  return { classes, loading: liveClassesLoading };
}
