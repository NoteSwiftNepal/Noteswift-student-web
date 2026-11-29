"use client";

import { Wand2 } from "lucide-react";
import { ComingSoon } from "@/components/ask/coming-soon";

import { CourseLockGate } from "@/components/access/enroll-first";
function QuestionGeneratorPage() {
  return <ComingSoon icon={Wand2} title="Question Generator" />;
}

// R93: a course whose trial or temporary access ended shows "Enroll to get full access" instead.
export default function QuestionGeneratorPageGated() {
  return (
    <CourseLockGate what="AI help">
      <QuestionGeneratorPage />
    </CourseLockGate>
  );
}
