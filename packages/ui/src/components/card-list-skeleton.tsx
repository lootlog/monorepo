import { Fragment, type ReactNode } from "react";

type CardListSkeletonProps = {
  card: ReactNode;
  rows?: number;
  className?: string;
};

export const CardListSkeleton = ({
  card,
  rows = 10,
  className,
}: CardListSkeletonProps) => (
  <div aria-hidden="true" className={className}>
    {Array.from({ length: rows }, (_, index) => (
      <Fragment key={index}>{card}</Fragment>
    ))}
  </div>
);
