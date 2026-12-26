import { ThemedIcon } from "./themed-icon";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "./empty";
import { cn } from "cn";
import {
  createContext,
  useContext,
  useState,
  type ReactNode,
  type RefCallback,
} from "react";
import { useFillRemainingHeight } from "../hooks/use-fill-remaining-height";
import type { LucideIcon } from "lucide-react";

export const EmptyArtworkContext = createContext<
  RefCallback<HTMLDivElement> | undefined
>(undefined);

type EmptyStateProps = {
  scene?:
    | "battle"
    | "bell"
    | "bingo"
    | "calendar"
    | "default"
    | "documents"
    | "event"
    | "history"
    | "hunt"
    | "loot"
    | "map"
    | "ranking"
    | "search"
    | "timer";
  media?: ReactNode;
  icon?: LucideIcon;
  title: string;
  description?: string;
  className?: string;
  fill?: boolean;
  compact?: boolean;
  action?: ReactNode;
};

const MIN_FILL_HEIGHT = 256;

export const EmptyState = ({
  icon,
  media,
  scene,
  title,
  description,
  className,
  fill = false,
  compact = false,
  action,
}: EmptyStateProps) => {
  const artworkRef = useContext(EmptyArtworkContext);
  const [element, setElement] = useState<HTMLDivElement | null>(null);

  const fillHeight = useFillRemainingHeight(
    fill ? element : null,
    MIN_FILL_HEIGHT,
  );

  return (
    <Empty
      ref={setElement}
      data-empty-scene={scene}
      data-empty-compact={compact || undefined}
      data-empty-fill={fill || undefined}
      style={fillHeight === undefined ? undefined : { minHeight: fillHeight }}
      className={cn(
        "border-0 bg-transparent",
        compact
          ? "min-h-0 gap-3 px-4 py-8 md:p-8"
          : "min-h-64 px-6 py-4 md:py-12",
        className,
      )}
    >
      <EmptyHeader ref={scene ? artworkRef : undefined}>
        {media ??
          (icon ? (
            <EmptyMedia variant="icon">
              <ThemedIcon icon={icon} />
            </EmptyMedia>
          ) : null)}
        <EmptyTitle className={cn(compact && "text-sm")}>{title}</EmptyTitle>
        {description ? (
          <EmptyDescription>{description}</EmptyDescription>
        ) : null}
      </EmptyHeader>
      {action ? <EmptyContent>{action}</EmptyContent> : null}
    </Empty>
  );
};
