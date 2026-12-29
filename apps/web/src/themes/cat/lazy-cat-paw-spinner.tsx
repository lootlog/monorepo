import { lazy, Suspense } from "react";
import { SpinnerFallback } from "../spinner-fallback";

const CatPawSpinner = lazy(() =>
  import("./cat-paw-spinner").then((module) => ({
    default: module.CatPawSpinner,
  })),
);

export const LazyCatPawSpinner = ({ className }: { className?: string }) => {
  return (
    <Suspense fallback={<SpinnerFallback className={className} />}>
      <CatPawSpinner className={className} />
    </Suspense>
  );
};
