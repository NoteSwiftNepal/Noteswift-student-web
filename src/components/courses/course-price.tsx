import { discountedPrice, formatRs, hasDiscount } from "@/lib/pricing";
import { cn } from "@/lib/utils";

// Price after the course's scholarship (its admin-set discount, applied
// automatically at checkout): "Rs. 3,600  Rs. 4,500  20% scholarship", the
// scholarship price in green, as the mobile app (2026-11-22).
export function CoursePrice({
  course,
  className,
}: {
  course: { price?: number; discountPercent?: number };
  className?: string;
}) {
  if (!course.price) return <span className={cn("text-green-700", className)}>Free</span>;
  if (!hasDiscount(course)) return <span className={className}>{formatRs(course.price)}</span>;
  return (
    <span className={cn("inline-flex flex-wrap items-baseline gap-x-2", className)}>
      <span className="text-green-700 dark:text-green-400">{formatRs(discountedPrice(course))}</span>
      <span className="text-sm font-normal text-muted-foreground line-through">{formatRs(course.price)}</span>
      <span className="text-xs font-semibold text-green-700">{course.discountPercent}% scholarship</span>
    </span>
  );
}
