import { LoadingSkeleton } from "@/components/ui-primitives";

export default function Loading() {
  return (
    <div className="space-y-4 p-4 md:p-6">
      <div className="h-8 w-36 animate-pulse rounded-full bg-[#F4DFF0]" />
      <div className="h-11 w-full animate-pulse rounded-full bg-[#F4DFF0]" />
      <LoadingSkeleton count={4} />
    </div>
  );
}
