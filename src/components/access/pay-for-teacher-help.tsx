"use client";

// The "pay first" card shown where a student would reach a teacher, while
// they are on a free trial of a paid course or have temporary access —
// ported from mobile's components/Ask/PayForTeacherHelp.tsx.
import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import type React from "react";
import { teacherHelpMessage, type TeacherHelpLock } from "@/lib/courseLock";
import { useSelectedCourse } from "@/hooks/useSelectedCourse";

export function PayForTeacherHelp({ lock }: { lock: Extract<TeacherHelpLock, { locked: true }> }) {
  return (
    <div className="mx-auto w-full max-w-md rounded-md border border-primary/20 bg-card p-5" role="status">
      <div className="mb-2 flex items-center gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <GraduationCap className="size-5" />
        </div>
        <p className="text-title text-foreground">Teacher help comes with the full course</p>
      </div>
      <p className="text-body-sm text-muted-foreground">{teacherHelpMessage(lock)}</p>
      <Button asChild className="mt-4 w-full">
        <Link href={`/courses/${lock.courseId}/checkout`}>Pay for this course</Link>
      </Button>
      <p className="mt-2 text-center text-caption text-muted-foreground">Your lessons, notes and progress stay as they are.</p>
    </div>
  );
}

/** Shows the pay-first card instead of `children` while teacher help is locked for the selected course. */
export function TeacherHelpGate({ children }: { children: React.ReactNode }) {
  const { teacherHelpLock, enrollmentsLoading } = useSelectedCourse();
  if (enrollmentsLoading) return null;
  if (teacherHelpLock.locked) {
    return (
      <div className="py-8">
        <PayForTeacherHelp lock={teacherHelpLock} />
      </div>
    );
  }
  return <>{children}</>;
}
