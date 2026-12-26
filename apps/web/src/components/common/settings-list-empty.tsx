import { EmptyState } from "@lootlog/ui/components/empty-state";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type SettingsListEmptyProps = {
  className?: string;
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
};

export const SettingsListEmpty = ({
  className,
  icon,
  title,
  description,
  action,
}: SettingsListEmptyProps) => (
  <div className="p-3">
    <EmptyState
      fill
      className={className}
      icon={icon}
      title={title}
      description={description}
      action={action}
    />
  </div>
);
