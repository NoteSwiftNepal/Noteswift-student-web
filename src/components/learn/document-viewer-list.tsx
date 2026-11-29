"use client";

import { useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ContentViewerDialog } from "./content-viewer-dialog";

interface DocumentItem {
  url: string;
  title?: string;
}

// Shared engine behind ChapterNotesTab/ChapterDppTab/ChapterSolutionsTab.
// Every item opens in the view-only viewer (2026-11-29): the backend finds
// the item by its own URL, checks course access and serves the file, so any
// item can be opened — the old signed-URL endpoint could only sign the first
// one of each type, which left later private-storage items "Unavailable".
export function DocumentViewerList({
  courseId,
  subjectName,
  moduleNumber,
  courseSubjectId,
  contentType,
  items,
  icon: Icon,
  emptyTitle,
  fallbackTitle,
}: {
  courseId: string;
  subjectName: string;
  moduleNumber: number;
  courseSubjectId: string;
  contentType: "notes" | "dpp" | "solution";
  items: DocumentItem[];
  icon: LucideIcon;
  emptyTitle: string;
  fallbackTitle: string;
}) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const selected = selectedIndex !== null ? items[selectedIndex] : undefined;

  if (items.length === 0) {
    return <EmptyState icon={Icon} title={emptyTitle} />;
  }

  const selectedTitle = (selected?.title) || fallbackTitle;

  return (
    <>
      <div className="space-y-3">
        {items.map((item, index) => {
          return (
            <Card
              key={item.url}
              onClick={() => setSelectedIndex(index)}
              className="cursor-pointer transition-[transform,box-shadow] duration-fast ease-standard hover:-translate-y-0.5 hover:shadow-2"
            >
              <CardContent className="flex items-center gap-3 p-4">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Icon className="size-4" />
                </div>
                <p className="min-w-0 flex-1 truncate text-title text-foreground">{item.title || fallbackTitle}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <ContentViewerDialog
        open={selectedIndex !== null}
        onOpenChange={(open) => !open && setSelectedIndex(null)}
        title={selectedTitle}
        fileUrl={selected?.url}
      />
    </>
  );
}
