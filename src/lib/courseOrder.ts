// Course order (ported from the mobile app's lib/courseOrder.ts, 2026-11-20): class 10 first, then class 11, then class 12
// (e.g. 10, 10, 11, 11, 12, 12). Courses have no class field, so the class
// comes from the title ("Class 11 Science"); an SEE course without one is
// class 10. A +2 course with no class in its title goes after class 12, and
// everything else (Bachelor, CTEVT, ...) after that. Courses of the same
// class keep the order the server sent them in.
type OrderableCourse = { title?: string; program?: string };

export function classLevelOf(course: OrderableCourse): number {
  const match = /\bclass\s*-?\s*(\d{1,2})\b/i.exec(course.title || '');
  if (match) return Number(match[1]);
  if (course.program === 'SEE') return 10;
  if (course.program === '+2') return 12.5;
  return Number.POSITIVE_INFINITY;
}

export function sortByClassLevel<T extends OrderableCourse>(courses: T[]): T[] {
  return courses
    .map((course, index) => ({ course, index, level: classLevelOf(course) }))
    .sort((a, b) => (a.level === b.level ? a.index - b.index : a.level < b.level ? -1 : 1))
    .map((x) => x.course);
}
