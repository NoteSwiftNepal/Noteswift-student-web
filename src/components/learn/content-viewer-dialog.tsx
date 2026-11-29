"use client";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SecurePdfViewer } from "./secure-pdf-viewer";

// Shared in-app viewer for Notes/DPP/Solutions and resources (2026-11-29:
// view only). The file is drawn by SecurePdfViewer from bytes the backend
// serves after checking course access — no browser PDF viewer, so no
// download or print button, and the storage URL never reaches the page.
export function ContentViewerDialog({
  open,
  onOpenChange,
  title,
  fileUrl,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** The content item's own URL; the backend looks it up and serves it. */
  fileUrl: string | undefined;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[90vh] w-full max-w-4xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b border-border px-5 py-3 text-left">
          <DialogTitle className="truncate text-title">{title}</DialogTitle>
          <DialogDescription className="sr-only">View only. This file can&apos;t be downloaded or printed.</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1">{open && fileUrl ? <SecurePdfViewer fileUrl={fileUrl} /> : null}</div>
      </DialogContent>
    </Dialog>
  );
}
