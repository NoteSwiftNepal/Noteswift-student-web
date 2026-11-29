"use client";

import { HelpCircle } from "lucide-react";
import { ComingSoon } from "@/components/ask/coming-soon";

import { CourseLockGate } from "@/components/access/enroll-first";
function DoubtSolverPage() {
  return <ComingSoon icon={HelpCircle} title="Doubt Solver" />;
}

// R93: a course whose trial or temporary access ended shows "Enroll to get full access" instead.
export default function DoubtSolverPageGated() {
  return (
    <CourseLockGate what="AI help">
      <DoubtSolverPage />
    </CourseLockGate>
  );
}
