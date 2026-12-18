import { AppTabBar } from "./app-tab-bar";
import { useGuildNavigation } from "./use-guild-navigation";

export const GuildTabBar = () => {
  const { sidebarItems, badges } = useGuildNavigation();

  return <AppTabBar items={sidebarItems} badges={badges} />;
};
