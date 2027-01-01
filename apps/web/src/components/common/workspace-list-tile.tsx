import { Link, type LinkOptions } from "@tanstack/react-router";
import {
  LIST_TILE_HOVER_CLASS,
  LIST_TILE_RULE_CLASS,
  WORKSPACE_LIST_META_CLASS,
  WORKSPACE_LIST_ROW_CLASS,
  WORKSPACE_LIST_TITLE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import {
  isValidElement,
  useId,
  type ReactElement,
  type ReactNode,
} from "react";
import { TileChevron } from "./tile-chevron";

type WorkspaceListTileProps = {
  icon?: LucideIcon | ReactElement;
  title: string;
  status?: ReactNode;
  actions?: ReactNode;
  metadata: ReactNode;
  summary?: ReactNode;
  children?: ReactNode;
} & (
  | { link: LinkOptions; onOpen?: never; disabled?: never }
  | { link?: never; onOpen: () => void; disabled?: boolean }
);

export function WorkspaceListTile({
  icon: Icon,
  title,
  link,
  onOpen,
  disabled,
  status,
  actions,
  metadata,
  summary,
  children,
}: WorkspaceListTileProps) {
  const titleId = useId();
  const metadataId = useId();

  return (
    <div
      data-list-tile
      className={cn(
        "group/tile @container/tile relative",
        LIST_TILE_RULE_CLASS,
        LIST_TILE_HOVER_CLASS,
      )}
    >
      {link ? (
        <Link
          {...link}
          aria-labelledby={titleId}
          className="absolute inset-0 focus-ring-inset"
        />
      ) : (
        <button
          type="button"
          aria-labelledby={titleId}
          aria-describedby={metadataId}
          className="absolute inset-0 focus-ring-inset disabled:cursor-not-allowed"
          disabled={disabled}
          onClick={onOpen}
        />
      )}
      <div
        className={cn(
          WORKSPACE_LIST_ROW_CLASS,
          "pointer-events-none grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-y-0.5",
          !Icon && "gap-x-0",
          summary &&
            "@min-[62rem]/tile:grid-cols-[auto_minmax(0,1fr)_26rem_auto]",
        )}
      >
        {Icon && (
          <span
            data-slot="workspace-tile-icon"
            className="row-span-2 flex size-9 items-center justify-center self-start rounded-lg bg-muted text-muted-foreground"
          >
            {isValidElement(Icon) ? (
              Icon
            ) : (
              <Icon aria-hidden className="size-4" />
            )}
          </span>
        )}
        <div className="col-start-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <h3 id={titleId} className={WORKSPACE_LIST_TITLE_CLASS}>
            {title}
          </h3>
          {status}
        </div>
        <div
          className={cn(
            "relative col-start-3 row-start-1 flex items-center gap-1 self-start @min-[34rem]/tile:row-span-2 @min-[34rem]/tile:self-center",
            !Icon && "ms-3",
            summary &&
              "@min-[62rem]/tile:col-start-4 @min-[62rem]/tile:row-span-3",
          )}
        >
          {actions ? (
            <div className="pointer-events-auto flex items-center gap-1 @max-[34rem]/tile:-my-1.5">
              {actions}
            </div>
          ) : (
            <TileChevron />
          )}
        </div>
        <div
          id={metadataId}
          className={cn(
            WORKSPACE_LIST_META_CLASS,
            "col-start-2 col-end-4 row-start-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 tabular-nums @min-[34rem]/tile:col-end-3",
          )}
        >
          {metadata}
        </div>
        {children && (
          <div
            className={cn(
              "col-start-2 col-end-4 mt-1 min-w-0 space-y-2",
              summary && "@min-[62rem]/tile:col-end-3",
            )}
          >
            {children}
          </div>
        )}
        {summary && (
          <div
            className={cn(
              "col-span-full min-w-0 mt-2 @min-[62rem]/tile:col-start-3 @min-[62rem]/tile:col-end-4 @min-[62rem]/tile:row-start-1 @min-[62rem]/tile:row-span-3 @min-[62rem]/tile:mt-0",
              !Icon && "@min-[62rem]/tile:ms-3",
            )}
          >
            {summary}
          </div>
        )}
      </div>
    </div>
  );
}
