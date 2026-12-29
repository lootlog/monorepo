import type { FC, ReactNode } from "react";

type SettingsListProps = {
  children: ReactNode;
};

export const SettingsList: FC<SettingsListProps> = ({ children }) => (
  <div className="ll-settings-list ll:flex ll:flex-col">{children}</div>
);
