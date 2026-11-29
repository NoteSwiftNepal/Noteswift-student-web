"use client";

// R93: a chapter of a locked course (trial or temporary access ended) —
// mobile's chapter screen for the preview. The lecture, note, DPP and
// solution titles from the preview (no links), each with a lock, and the
// Enroll page below. Nothing can be opened.
import { Lock, PlayCircle, FileText, ClipboardList, CheckCircle2 } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { SubjectModule } from "@/types/subject-content";
import type { CourseLock } from "@/lib/courseLock";
import { EnrollFirst } from "@/components/access/enroll-first";

function Group({ label, icon: Icon, items }: { label: string; icon: LucideIcon; items: { title?: string }[] }) {
  if (!items?.length) return null;
  return (
    <section>
      <h2 className="mb-2 text-body-sm font-semibold text-foreground">
        {label} <span className="text-muted-foreground">({items.length})</span>
      </h2>
      <ul className="divide-y divide-border rounded-md border border-border bg-card">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-3 px-4 py-3 text-body-sm text-muted-foreground">
            <Icon className="size-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">{item.title || `${label} ${i + 1}`}</span>
            <Lock className="size-3.5 shrink-0" aria-label="Locked" />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function LockedChapter({ mod, lock }: { mod: SubjectModule; lock: Extract<CourseLock, { locked: true }> }) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-caption text-muted-foreground">Chapter {mod.moduleNumber}</p>
        <h1 className="text-h2 text-foreground">{mod.moduleName}</h1>
      </div>
      <EnrollFirst lock={lock} compact what="this chapter's lessons, notes, DPPs and solutions" />
      <Group label="Lectures" icon={PlayCircle} items={mod.videos} />
      <Group label="Notes" icon={FileText} items={mod.notes} />
      <Group label="DPPs" icon={ClipboardList} items={mod.dpps} />
      <Group label="Solutions" icon={CheckCircle2} items={mod.solutions} />
    </div>
  );
}
