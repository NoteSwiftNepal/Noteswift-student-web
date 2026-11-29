"use client";

// Know Your Teacher: a teacher's public profile (qualifications, experience,
// subjects) — the mobile app's app/TeacherProfile/TeacherProfilePage.tsx.
import type { ReactNode } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, Briefcase, ChevronLeft, GraduationCap, User } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { getTeacherPublicProfile } from "@/api/student/teachers";
import { TeacherAvatar } from "@/components/ask/teacher-avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { InlineError } from "@/components/inline-error";

const yearOf = (d?: string) => (d ? String(new Date(d).getFullYear()) : null);

function Section({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <Card>
      <CardContent className="p-5">
        <h2 className="mb-3 flex items-center gap-2 text-title text-foreground">
          <Icon className="size-5 text-primary" />
          {title}
        </h2>
        {children}
      </CardContent>
    </Card>
  );
}

export default function TeacherProfilePage() {
  const { teacherId } = useParams<{ teacherId: string }>();
  const router = useRouter();
  const { data: t, isPending, isError, refetch } = useQuery({
    queryKey: ["teacherPublicProfile", teacherId],
    queryFn: () => getTeacherPublicProfile(String(teacherId)),
    enabled: !!teacherId,
    staleTime: 10 * 60 * 1000,
  });

  const back = (
    <Button variant="ghost" size="sm" className="-ml-2 gap-1 text-muted-foreground" onClick={() => router.back()}>
      <ChevronLeft className="size-4" />
      Back
    </Button>
  );

  if (isPending) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        {back}
        <div className="flex flex-col items-center gap-3">
          <Skeleton className="size-28 rounded-full" />
          <Skeleton className="h-6 w-48 rounded" />
        </div>
        <Skeleton className="h-32 w-full rounded-md" />
      </div>
    );
  }
  if (isError || !t) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        {back}
        <InlineError message="We couldn't load this teacher's profile." onRetry={() => refetch()} />
      </div>
    );
  }

  const facts = [
    t.experienceYears ? `${t.experienceYears} ${t.experienceYears === 1 ? "year" : "years"} teaching` : null,
    t.currentInstitution ? `Teaches at ${t.currentInstitution}` : null,
  ].filter(Boolean) as string[];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {back}
      <div className="flex flex-col items-center text-center">
        <TeacherAvatar name={t.name} photoUrl={t.photo} size={112} />
        <h1 className="mt-3 text-h2 text-foreground">{t.name}</h1>
        {t.teaches.length > 0 && <p className="mt-1 text-body-sm font-medium text-primary">{t.teaches.map((x) => x.subject).join(" • ")}</p>}
        {facts.map((f) => (
          <p key={f} className="mt-1 text-body-sm text-muted-foreground">{f}</p>
        ))}
      </div>

      {t.bio && (
        <Section icon={User} title="About">
          <p className="whitespace-pre-line text-body-sm leading-relaxed text-foreground">{t.bio}</p>
        </Section>
      )}

      <Section icon={GraduationCap} title="Qualifications">
        {t.qualifications.length === 0 ? (
          <p className="text-body-sm text-muted-foreground">Not added yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {t.qualifications.map((q, i) => (
              <li key={i} className="py-2.5 first:pt-0 last:pb-0">
                <p className="text-body-sm font-semibold text-foreground">{[q.degree, q.field].filter(Boolean).join(" in ")}</p>
                {(q.institution || q.year) && <p className="text-caption text-muted-foreground">{[q.institution, q.year].filter(Boolean).join(" • ")}</p>}
              </li>
            ))}
          </ul>
        )}
      </Section>

      {t.positions.length > 0 && (
        <Section icon={Briefcase} title="Experience">
          <ul className="divide-y divide-border">
            {t.positions.map((p, i) => {
              const from = yearOf(p.startDate);
              const to = p.endDate ? yearOf(p.endDate) : "Present";
              return (
                <li key={i} className="py-2.5 first:pt-0 last:pb-0">
                  <p className="text-body-sm font-semibold text-foreground">{p.title || p.institution}</p>
                  {p.title && p.institution && <p className="text-caption text-muted-foreground">{p.institution}</p>}
                  {from && <p className="text-caption text-muted-foreground">{from} – {to}</p>}
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {t.teaches.length > 0 && (
        <Section icon={BookOpen} title="Teaches on NoteSwift">
          <ul className="space-y-2">
            {t.teaches.map((x) => (
              <li key={x.subject}>
                <p className="text-body-sm font-semibold text-foreground">{x.subject}</p>
                <p className="text-caption text-muted-foreground">{x.courses.join(", ")}</p>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
