"use client";

// Course page: the teachers who teach this course (Know Your Teacher, as the
// mobile app's components/Course/KnowYourTeacher.tsx). Clicking one opens
// their public profile. Hidden when the course has no teachers.
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { getCourseInstructors } from "@/api/student/teachers";
import { TeacherAvatar } from "@/components/ask/teacher-avatar";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function KnowYourTeacher({ courseId }: { courseId?: string }) {
  const { data, isPending } = useQuery({
    queryKey: ["courseInstructors", courseId],
    queryFn: () => getCourseInstructors(String(courseId)),
    enabled: !!courseId,
    staleTime: 10 * 60 * 1000,
  });
  const teachers = data ?? [];
  if (!courseId || (!isPending && teachers.length === 0)) return null;

  return (
    <Card>
      <CardContent className="p-5">
        <h2 className="mb-3 text-sm font-bold text-foreground">Know Your Teacher</h2>
        <div className="flex gap-3 overflow-x-auto pb-1">
          {isPending
            ? [0, 1, 2, 3].map((i) => (
                <div key={i} className="flex w-24 shrink-0 flex-col items-center gap-2">
                  <Skeleton className="size-16 rounded-full" />
                  <Skeleton className="h-3 w-20 rounded" />
                </div>
              ))
            : teachers.map((t) => (
                <Link
                  key={t.id}
                  href={`/teachers/${t.id}`}
                  className="flex w-24 shrink-0 flex-col items-center rounded-md p-1 text-center transition-colors hover:bg-secondary/60"
                  aria-label={`${t.name}, ${t.subjects.join(", ")}. View profile`}
                >
                  <TeacherAvatar name={t.name} photoUrl={t.photo} size={64} />
                  <span className="mt-2 line-clamp-2 text-body-sm font-semibold text-foreground">{t.name}</span>
                  {t.subjects.length > 0 && <span className="w-full truncate text-caption text-muted-foreground">{t.subjects.join(", ")}</span>}
                </Link>
              ))}
        </div>
      </CardContent>
    </Card>
  );
}
