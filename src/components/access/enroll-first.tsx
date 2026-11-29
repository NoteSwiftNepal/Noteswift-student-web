"use client";

// R93: "Enroll to get full access" — ported from mobile's
// components/Access/EnrollFirst.tsx. What a student sees when they open a
// resource of a course whose free trial or temporary access ended (a lesson,
// notes, a test, a live class, teacher or AI help, doubts). Nothing else
// nags them; the course stays browsable. The button opens checkout.
import type { ReactNode } from "react";
import Link from "next/link";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSelectedCourse } from "@/hooks/useSelectedCourse";
import { getCourseId } from "@/lib/course";
import { lockReason, type CourseLock } from "@/lib/courseLock";

type Locked = Extract<CourseLock, { locked: true }>;

export function EnrollFirst({ lock, what, compact = false }: { lock: Locked; what?: string; compact?: boolean }) {
  return (
    <div
      className={`mx-auto flex max-w-md flex-col items-center text-center ${compact ? "rounded-md border border-border bg-card px-6 py-8" : "py-12"}`}
      role="status"
    >
      <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary">
        <Lock className="size-7" />
      </div>
      <p className="text-title text-foreground">Enroll to get full access</p>
      <p className="mt-2 text-body-sm text-muted-foreground">
        {lockReason(lock)} Enroll in the course to unlock {what || "its lessons, notes, tests and live classes"}.
      </p>
      <Button asChild className="mt-5 w-full sm:w-auto">
        <Link href={`/courses/${lock.courseId}/checkout`}>Enroll now</Link>
      </Button>
      <p className="mt-2 text-caption text-muted-foreground">Your progress is kept and comes back when you enroll.</p>
    </div>
  );
}

/**
 * Wraps a resource page: when the course (by default the selected one) is
 * locked, the page — and its requests — never mounts; the Enroll page shows
 * instead.
 */
export function CourseLockGate({ courseId, what, children }: { courseId?: string | null; what?: string; children: ReactNode }) {
  const { selectedCourse, lockOf, enrollmentsLoading } = useSelectedCourse();
  const id = courseId ?? (selectedCourse ? getCourseId(selectedCourse) : null);
  if (enrollmentsLoading) return null;
  const lock = lockOf(id);
  if (lock.locked) return <EnrollFirst lock={lock} what={what} />;
  return <>{children}</>;
}
