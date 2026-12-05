import type { ReactNode } from "react";
import { cn } from "cn";
import {
  PageBreadcrumbs,
  type PageBreadcrumb,
} from "@/components/article/page-breadcrumbs";

type WikiPageProps = {
  as?: "div" | "article";
  breadcrumbs?: readonly PageBreadcrumb[];
  className?: string;
  children: ReactNode;
};

export function WikiPage({
  as: Tag = "div",
  breadcrumbs,
  className,
  children,
}: WikiPageProps) {
  return (
    <Tag className={cn("flex flex-col gap-6 py-6", className)}>
      {breadcrumbs ? <PageBreadcrumbs items={breadcrumbs} /> : null}
      {children}
    </Tag>
  );
}
