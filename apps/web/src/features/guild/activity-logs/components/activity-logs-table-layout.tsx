import { Table } from "@lootlog/ui/components/table";
import type { ReactNode } from "react";

export const ActivityLogsTableLayout = ({
  children,
}: {
  children: ReactNode;
}) => (
  <Table className="table-fixed border-b">
    <colgroup>
      <col className="w-[28%]" />
      <col />
      <col className="w-36" />
      <col className="w-40" />
      <col className="w-28" />
      <col className="w-14" />
    </colgroup>
    {children}
  </Table>
);
