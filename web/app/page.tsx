import { Suspense } from "react";
import HomePage from "./HomePage";
import LoadingSpinner from "@/components/LoadingSpinner";

export default function Page() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <HomePage />
    </Suspense>
  );
}