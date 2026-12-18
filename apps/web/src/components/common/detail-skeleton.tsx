import type { ComponentProps } from "react";
import { DetailBody } from "./detail-body";

type DetailSkeletonProps = Pick<
  ComponentProps<typeof DetailBody>,
  "meta" | "actions" | "children"
>;

export const DetailSkeleton = (props: DetailSkeletonProps) => (
  <div className="flex h-full min-h-0 flex-col">
    <DetailBody {...props} busy />
  </div>
);
