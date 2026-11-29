"use client";

// R92: a strip just below the top bar counting down to the end of a free
// trial or temporary access for the selected course, with a way to pay —
// ported from mobile's components/Headers/AccessCountdown.tsx. Ticks every
// second; at zero it says so and refreshes course access (which also brings
// up the "your free trial has ended" dialog).
import { useEffect, useState } from "react";
import Link from "next/link";
import { LockKeyhole, Timer } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useSelectedCourse } from "@/hooks/useSelectedCourse";
import { cn } from "@/lib/utils";

const pad = (n: number) => String(n).padStart(2, "0");

/** "4d 23:12:05", or "23:12:05" on the last day. */
export function formatRemaining(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${d > 0 ? `${d}d ` : ""}${pad(h)}:${pad(m)}:${pad(s)}`;
}

export function AccessCountdown() {
  const { accessEnd: end, selectedCourse } = useSelectedCourse();
  const queryClient = useQueryClient();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!end) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [end?.endsAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const left = end ? end.endsAt - now : 0;
  const ended = !!end && left <= 0;

  useEffect(() => {
    if (!ended) return;
    // The server has ended it (or will shortly): refresh what the app knows.
    for (const key of ["enrollments", "trials", "trials-ended", "locked-courses"]) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
  }, [ended, queryClient]);

  if (!end || !selectedCourse) return null;

  const lastDay = left < 24 * 3600 * 1000;
  const label = end.kind === "trial" ? "Free trial" : "Temporary access";
  const courseId = selectedCourse._id || selectedCourse.id;
  const tone = ended
    ? "bg-red-50 text-red-700"
    : lastDay
      ? "bg-amber-50 text-amber-700"
      : "bg-blue-50 text-blue-700";
  const button = ended ? "bg-red-700" : lastDay ? "bg-amber-700" : "bg-blue-700";
  const Icon = ended ? LockKeyhole : Timer;

  return (
    <div
      className={cn("flex items-center gap-2 border-b border-border px-4 py-2 sm:px-6 lg:px-8", tone)}
      role="timer"
      aria-label={ended ? `${label} has ended` : `${label} ends in ${formatRemaining(left)}`}
    >
      <Icon className="size-4 shrink-0" />
      <p className="min-w-0 flex-1 truncate text-body-sm font-semibold">
        {ended ? `${label} has ended` : `${label} of ${selectedCourse.title} ends in `}
        {!ended && <span className="font-bold tabular-nums">{formatRemaining(left)}</span>}
      </p>
      <Link href={`/courses/${courseId}/checkout`} className={cn("shrink-0 rounded-full px-3 py-1 text-caption font-bold text-white", button)}>
        Enroll now
      </Link>
    </div>
  );
}
