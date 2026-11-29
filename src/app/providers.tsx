"use client";

import type { ReactNode } from "react";
import { QueryClientProvider, queryClient } from "@/lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { AuthBootstrap } from "@/components/auth-bootstrap";
import { StreakCelebrationProvider } from "@/components/streak-celebration";
import { registerCourseAccessHandling } from "@/lib/courseAccess";

// 403 COURSE_ACCESS_REQUIRED: say why and refresh course access (once per page load).
if (typeof window !== "undefined") registerCourseAccessHandling();

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthBootstrap>
        {children}
        <StreakCelebrationProvider />
      </AuthBootstrap>
      <Toaster />
    </QueryClientProvider>
  );
}
