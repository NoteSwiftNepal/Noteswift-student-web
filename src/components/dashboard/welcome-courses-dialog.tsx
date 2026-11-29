"use client";

// After sign-up: every course, two to a row (the mobile app's
// WelcomeCoursesSheet, 2026-11-18). Clicking a course opens its page.
// Shown once per account in this browser (lib/welcomeCourses.ts).
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, ChevronRight } from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { useCourses } from "@/hooks/queries/useCourses";
import { getCourseId } from "@/lib/course";
import { sortByClassLevel } from "@/lib/courseOrder";
import { clearWelcomeCourses, isWelcomeCoursesPending } from "@/lib/welcomeCourses";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Course } from "@/types/course";

function SmallCourseCard({ course, onOpen }: { course: Course; onOpen: () => void }) {
  const isFree = course.type === "free" || course.price === 0;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex flex-col overflow-hidden rounded-md border border-border bg-card text-left transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      aria-label={`Open ${course.title}`}
    >
      <div className="relative aspect-[1280/630] w-full bg-secondary/40">
        {course.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={course.thumbnail} alt="" className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center px-2">
            <BookOpen className="size-8 text-muted-foreground" />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-3">
        {course.program && <p className="mb-1 text-caption font-semibold text-orange-600">{course.program}</p>}
        <p className="mb-2 line-clamp-2 min-h-[2.5rem] text-body-sm font-bold text-foreground">{course.title}</p>
        <div className="mt-auto flex items-center justify-between">
          {isFree ? <span className="rounded-full bg-green-100 px-2 py-0.5 text-caption font-bold text-green-700">FREE</span> : <span />}
          <span className="flex items-center text-caption font-semibold text-foreground">
            View <ChevronRight className="size-4" />
          </span>
        </div>
      </div>
    </button>
  );
}

export function WelcomeCoursesDialog() {
  const router = useRouter();
  const userId = useAuthStore((s) => s.user?.id);
  const [pending, setPending] = useState(false);
  useEffect(() => setPending(isWelcomeCoursesPending(userId)), [userId]);
  const { courses } = useCourses({ enabled: pending });
  const list = sortByClassLevel(courses.filter((c) => c.status === "Published" && c.type !== "upcoming"));

  const close = () => {
    setPending(false);
    clearWelcomeCourses(userId);
  };

  return (
    <Dialog open={pending && list.length > 0} onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Welcome to NoteSwift</DialogTitle>
          <DialogDescription>Pick a course to see what&apos;s inside.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          {list.map((course) => (
            <SmallCourseCard
              key={getCourseId(course)}
              course={course}
              onOpen={() => {
                close();
                router.push(`/courses/${getCourseId(course)}`);
              }}
            />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
