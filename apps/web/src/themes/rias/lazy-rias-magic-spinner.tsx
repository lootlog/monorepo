import { lazy, Suspense } from "react";
import { SpinnerFallback } from "../spinner-fallback";

const RiasMagicSpinner = lazy(() =>
  import("./rias-magic-spinner").then((module) => ({
    default: module.RiasMagicSpinner,
  })),
);

export const LazyRiasMagicSpinner = ({ className }: { className?: string }) => {
  return (
    <Suspense fallback={<SpinnerFallback className={className} />}>
      <RiasMagicSpinner className={className} />
    </Suspense>
  );
};
