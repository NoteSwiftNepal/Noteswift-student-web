"use client";

// "Your free trial has ended" (R99, same as the mobile app's pop-up). Shown
// once per page load while the student has a course whose free trial ended
// and that they neither bought nor removed. Enroll now opens checkout;
// Remove course (after a confirm step) removes it for good: the dialog stops
// asking and its free trial can never be started again. Not shown over the
// checkout and payment pages.
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { useAuthStore } from "@/stores/authStore";
import { useEndedTrials, useInvalidateCourseAccess } from "@/hooks/queries/useEnrollments";
import { removeTrialCourse } from "@/api/student/courses";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

const PAYMENT_PAGES = /checkout|payment|esewa|fonepay/i;

// The student this page load already showed it to. Module scope, so moving
// between pages doesn't show it again; a reload or another login does.
let shownThisLoadFor: string | null = null;

export function TrialEndedDialog() {
  const router = useRouter();
  const pathname = usePathname();
  const userId = useAuthStore((s) => s.user?.id);
  const firstName = String(useAuthStore((s) => s.user?.full_name) || "").trim().split(/\s+/)[0];
  const { endedTrials, isFetched } = useEndedTrials(userId);
  const invalidate = useInvalidateCourseAccess(userId);
  const [open, setOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!userId || !isFetched || shownThisLoadFor === userId) return;
    if (PAYMENT_PAGES.test(pathname || "")) return;
    shownThisLoadFor = userId;
    if (endedTrials.length) setOpen(true);
  }, [userId, isFetched, endedTrials.length, pathname]);

  const trial = endedTrials[0];
  const others = endedTrials.slice(1);

  const remove = useMutation({
    mutationFn: (courseId: string) => removeTrialCourse(courseId),
    onSuccess: (res) => {
      if (!res.success) {
        setError(res.message || "Couldn't remove the course. Please try again.");
        return;
      }
      setConfirmRemove(false);
      setError("");
      if (!others.length) setOpen(false); // otherwise the next ended trial is shown
      invalidate();
    },
    onError: (err: any) => setError(err?.response?.data?.message || "Couldn't remove the course. Please try again."),
  });

  const close = (v: boolean) => {
    if (remove.isPending) return;
    setOpen(v);
    if (!v) {
      setConfirmRemove(false);
      setError("");
    }
  };

  if (!trial) return null;

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md">
        {confirmRemove ? (
          <>
            <DialogHeader>
              <DialogTitle>Remove {trial.courseTitle}?</DialogTitle>
              <DialogDescription>
                It will be removed from your courses. You can&apos;t start its free trial again, but you can still enroll from the course page any time.
              </DialogDescription>
            </DialogHeader>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setConfirmRemove(false)} disabled={remove.isPending}>
                Go back
              </Button>
              <Button type="button" variant="destructive" onClick={() => remove.mutate(trial.courseId)} disabled={remove.isPending}>
                {remove.isPending ? "Removing…" : "Yes, remove it"}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{firstName ? `Dear ${firstName}, your free trial has ended` : "Your free trial has ended"}</DialogTitle>
              <DialogDescription>
                Your free trial of <span className="font-semibold text-foreground">{trial.courseTitle}</span> is over. Enroll now to keep learning where you left off, keep your streak and ask your teachers your doubts.
              </DialogDescription>
            </DialogHeader>
            {others.length > 0 && (
              <p className="text-sm text-muted-foreground">
                Your trial{others.length > 1 ? "s" : ""} of {others.slice(0, 2).map((t) => t.courseTitle).join(", ")}
                {others.length > 2 ? ` and ${others.length - 2} more` : ""} also ended.
              </p>
            )}
            <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
              <Button
                type="button"
                className="w-full"
                onClick={() => {
                  setOpen(false);
                  router.push(`/courses/${trial.courseId}/checkout`);
                }}
              >
                Enroll now
              </Button>
              <Button type="button" variant="outline" className="w-full" onClick={() => setConfirmRemove(true)}>
                Remove course
              </Button>
              <Button type="button" variant="ghost" className="w-full" onClick={() => close(false)}>
                Maybe later
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
