import { EmptyState } from "@lootlog/ui/components/empty-state";
import type { ComponentProps } from "react";

type SettingsListEmptyProps = Pick<
  Required<ComponentProps<typeof EmptyState>>,
  "icon" | "title" | "description"
> &
  Pick<ComponentProps<typeof EmptyState>, "action" | "scene">;

export const SettingsListEmpty = (props: SettingsListEmptyProps) => (
  <div className="p-3">
    <EmptyState fill {...props} />
  </div>
);
