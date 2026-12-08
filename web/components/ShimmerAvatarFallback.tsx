import { AvatarFallback } from "@/components/ui/avatar";

export function ShimmerAvatarFallback() {
  return (
    <AvatarFallback>
      <div className="animate-pulse">
        <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
        <div className="h-3 bg-gray-200 rounded w-1/2"></div>
      </div>
    </AvatarFallback>
  );
}
