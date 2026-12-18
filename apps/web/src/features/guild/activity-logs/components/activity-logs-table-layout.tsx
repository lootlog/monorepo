import { Table } from "@lootlog/ui/components/table";
import type { ReactNode } from "react";

export const ActivityLogsTableLayout = ({
  children,
}: {
  children: ReactNode;
}) => (
  <Table className="min-w-[960px] table-fixed border-b">
    <colgroup>
      <col className="w-[170px]" />
      <col />
      <col className="w-[180px]" />
      <col className="w-[120px]" />
      <col className="w-[120px]" />
      <col className="w-[150px]" />
      <col className="w-14" />
    </colgroup>
    {children}
  </Table>
);
