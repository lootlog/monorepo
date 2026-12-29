import { TableRowLinkCell } from "@/components/common/table-row-link-cell";
import { Link } from "@tanstack/react-router";
import { BATTLE_TABLE_LINK_COLUMN_IDS } from "./battle-table-link-columns";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

const BATTLE_TABLE_PRIMARY_LINK_COLUMN_ID = "leftTeam";

const OVERLAY_COLUMNS = new Set([
  BATTLE_TABLE_PRIMARY_LINK_COLUMN_ID,
  "rightTeam",
  "battleInfo",
]);

type BattleLinkCellProps = {
  columnId: string;
  battleId: string;
  children: ReactNode;
};

export const BattleLinkCell = ({
  columnId,
  battleId,
  children,
}: BattleLinkCellProps) => {
  const { t } = useTranslation();
  const contentId = useId();

  if (!BATTLE_TABLE_LINK_COLUMN_IDS.has(columnId)) return children;

  const linkProps = {
    to: "/@me/battle-panel/battles/$battleId",
    params: { battleId },
    preload: false,
  } as const;

  if (OVERLAY_COLUMNS.has(columnId)) {
    const primary = columnId === BATTLE_TABLE_PRIMARY_LINK_COLUMN_ID;

    return (
      <>
        <Link
          {...linkProps}
          aria-label={primary ? t("battlePanel.list.openBattle") : undefined}
          aria-labelledby={columnId === "rightTeam" ? contentId : undefined}
          aria-hidden={columnId === "battleInfo"}
          tabIndex={primary ? 0 : -1}
          className="absolute inset-0 focus-ring-inset"
        />
        <div className="contents" id={contentId}>
          {children}
        </div>
      </>
    );
  }

  return (
    <TableRowLinkCell link={linkProps} primary={false}>
      {children}
    </TableRowLinkCell>
  );
};
