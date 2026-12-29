import { NoticeCard } from "@/components/common/notice-card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@lootlog/ui/components/accordion";
import {
  Ghost,
  KeyRound,
  ShieldAlert,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  getRouteErrorKind,
  type RouteErrorKind,
} from "@/lib/router/route-errors";

const FIRST_ERROR_STATUS = 400;

type RouteErrorStateProps = {
  status: number | undefined;
  title?: string;
  description?: string;
  details?: string;
  primaryAction?: ReactNode;
  secondaryAction?: ReactNode;
};

const kindConfig: Record<RouteErrorKind, { icon: LucideIcon; color: string }> =
  {
    401: { icon: KeyRound, color: "text-signal-live" },
    403: { icon: ShieldAlert, color: "text-signal-timer" },
    404: { icon: Ghost, color: "text-muted-foreground" },
    failed: { icon: TriangleAlert, color: "text-destructive" },
  };

export const RouteErrorState = ({
  status,
  title,
  description,
  details,
  primaryAction,
  secondaryAction,
}: RouteErrorStateProps) => {
  const { t } = useTranslation();
  const kind = getRouteErrorKind(status);
  const { icon: Icon, color } = kindConfig[kind];
  const hasErrorCode = status !== undefined && status >= FIRST_ERROR_STATUS;

  return (
    <NoticeCard
      headingLevel="h1"
      icon=<Icon className={`size-8 ${color}`} aria-hidden="true" />
      title={title ?? t(`common.routeErrors.status.${kind}.title`)}
      description={
        description ?? t(`common.routeErrors.status.${kind}.description`)
      }
      meta={
        hasErrorCode && (
          <p className="mt-3 text-xs font-medium tabular-nums text-muted-foreground">
            {t("common.routeErrors.code", { status })}
          </p>
        )
      }
    >
      {(primaryAction ?? secondaryAction) && (
        <div className="flex flex-col gap-2 [&>*]:w-full">
          {primaryAction}
          {secondaryAction}
        </div>
      )}
      {details && (
        <Accordion className="mt-4 text-left">
          <AccordionItem value="details">
            <AccordionTrigger className="rounded-sm text-muted-foreground focus-ring">
              {t("common.routeErrors.details")}
            </AccordionTrigger>
            <AccordionContent className="pt-2 text-sm wrap-anywhere whitespace-pre-wrap text-muted-foreground">
              {details}
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      )}
    </NoticeCard>
  );
};
