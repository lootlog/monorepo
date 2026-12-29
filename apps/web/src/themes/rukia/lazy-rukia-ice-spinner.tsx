import { lazy, Suspense } from "react";
import { SpinnerFallback } from "../spinner-fallback";

const RukiaIceSpinner = lazy(() =>
  import("./rukia-ice-spinner").then((module) => ({
    default: module.RukiaIceSpinner,
  })),
);

export const LazyRukiaIceSpinner = ({ className }: { className?: string }) => {
  return (
    <Suspense fallback={<SpinnerFallback className={className} />}>
      <RukiaIceSpinner className={className} />
    </Suspense>
  );
};
