import { TableRowLinkCell } from "@/components/common/table-row-link-cell";
import { Link } from "@tanstack/react-router";
import { BATTLE_TABLE_LINK_COLUMN_IDS } from "./battle-table-link-columns";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

const BATTLE_TABLE_PRIMARY_LINK_COLUMN_ID = "leftTeam";

const BATTLE_TABLE_OVERLAY_LINK_COLUMN_ID = "battleInfo";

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

  if (!BATTLE_TABLE_LINK_COLUMN_IDS.has(columnId)) return children;

  const linkProps = {
    to: "/@me/battle-panel/battles/$battleId",
    params: { battleId },
    preload: false,
  } as const;

  if (columnId === BATTLE_TABLE_OVERLAY_LINK_COLUMN_ID) {
    return (
      <>
        <Link
          {...linkProps}
          aria-hidden="true"
          tabIndex={-1}
          className="absolute inset-0"
        />
        {children}
      </>
    );
  }

  return (
    <TableRowLinkCell
      link={linkProps}
      primary={columnId === BATTLE_TABLE_PRIMARY_LINK_COLUMN_ID}
      label={t("battlePanel.list.openBattle")}
    >
      {children}
    </TableRowLinkCell>
  );
};
