"use client";

// A live class recording, played in the page (2026-11-29). The list used to
// open the stored file in a new tab, where it could simply be saved. Now the
// player gets a short-lived signed URL and offers no download (as the
// lecture player): a deterrent, not DRM.
import { useQuery } from "@tanstack/react-query";
import { Loader2, PlayCircle } from "lucide-react";
import { getLiveClassRecordingUrl } from "@/api/student/learn";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function RecordingPlayerDialog({ liveClassId, title, onClose }: { liveClassId: string | null; title: string; onClose: () => void }) {
  const { data, isPending, isError } = useQuery({
    queryKey: ["recording-url", liveClassId],
    queryFn: () => getLiveClassRecordingUrl(liveClassId!),
    enabled: !!liveClassId,
    staleTime: 60 * 60 * 1000, // signed for 2 hours
    retry: 1,
  });

  return (
    <Dialog open={!!liveClassId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-full max-w-4xl gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b border-border px-5 py-3 text-left">
          <DialogTitle className="truncate text-title">{title}</DialogTitle>
          <DialogDescription className="sr-only">Live class recording</DialogDescription>
        </DialogHeader>
        <div className="aspect-video w-full bg-neutral-950">
          {isError ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-neutral-400">
              <PlayCircle className="size-10" />
              <p className="text-body-sm">This recording isn&apos;t available.</p>
            </div>
          ) : isPending || !data ? (
            <div className="flex h-full items-center justify-center">
              <Loader2 className="size-6 animate-spin text-neutral-400" />
            </div>
          ) : (
            <video
              src={data.signedUrl}
              controls
              autoPlay
              controlsList="nodownload noremoteplayback"
              disablePictureInPicture
              onContextMenu={(e) => e.preventDefault()}
              className="h-full w-full"
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
