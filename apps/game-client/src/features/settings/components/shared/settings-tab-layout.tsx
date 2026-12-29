import type { FC, ReactNode } from "react";

type SettingsTabLayoutProps = {
  children: ReactNode;
};

export const SettingsTabLayout: FC<SettingsTabLayoutProps> = ({ children }) => (
  <div className="ll:flex ll:w-full ll:flex-col ll:gap-6">{children}</div>
);
