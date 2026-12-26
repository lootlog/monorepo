import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { ResultsSurface } from "@/components/common/results-surface";
import { useFilteredListSurface } from "@/components/common/use-filtered-list-surface";
import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";
import { useGuildId } from "@/hooks/context/use-guild-id";
import { useGetGuildRoles } from "@lootlog/client/main";
import { Capability } from "@lootlog/schema/permissions";
import { SearchX, Shield } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { Link } from "@tanstack/react-router";
import { ROUTES } from "@/config/routes";

import { useTranslation } from "react-i18next";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";
import { SettingsListEmpty } from "@/components/common/settings-list-empty";
import { SettingsListError } from "@/components/common/settings-list-error";
import { SettingsTabPage } from "@/components/common/settings-tab-page";
import { RoleTile } from "./role-tile";

export const RolesSettingsContent = () => {
  const { t } = useTranslation();
  const guildId = useGuildId() ?? "";

  const {
    data: roles,
    isError,
    isFetching,
    refetch,
  } = useGetGuildRoles({ guildId });

  const { visible, clear, surface } = useFilteredListSurface({
    items: roles ?? [],
    searchLabel: t("settings.roles.searchPlaceholder"),
    searchText: (role) =>
      [
        role.name,
        role.id,
        ...role.permissions.map((permission) => t(`permissions.${permission}`)),
      ].join(" "),
    filterLabel: t("settings.roles.access"),
    filterIcon: Shield,
    group: (role) =>
      role.permissions.includes(Capability.ADMIN)
        ? "admin"
        : role.permissions.length
          ? "custom"
          : "none",
    describe: (key) => t(`settings.roles.scope.${key}`),
  });

  const filteredRoles = [...visible].sort(
    (a, b) =>
      Number(b.permissions.includes(Capability.ADMIN)) -
        Number(a.permissions.includes(Capability.ADMIN)) ||
      (b.position ?? 0) - (a.position ?? 0) ||
      a.name.localeCompare(b.name),
  );

  const renderContent = () => {
    if (!roles && isError) {
      return (
        <SettingsListError
          title={t("settings.roles.empty.loadError")}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      );
    }

    if (!roles) {
      return (
        <CardListSkeleton rows={8} card={<ListTileSkeleton media="box" />} />
      );
    }

    if (roles.length === 0) {
      return (
        <SettingsListEmpty
          scene="battle"
          icon={Shield}
          title={t("settings.roles.empty.title")}
          description={t("settings.roles.empty.description")}
          action={
            <Button
              variant="outline"
              nativeButton={false}
              render={<Link to={ROUTES.guild.settings.info(guildId)} />}
            >
              {t("settings.roles.empty.checkSync")}
            </Button>
          }
        />
      );
    }

    if (filteredRoles.length === 0) {
      return (
        <SettingsListEmpty
          scene="search"
          icon={SearchX}
          title={t("settings.roles.empty.filteredTitle")}
          description={t("settings.roles.empty.filteredDescription")}
          action={<ClearFiltersButton onClear={clear} />}
        />
      );
    }

    return filteredRoles.map((role) => (
      <RoleTile key={role.id} guildId={guildId} role={role} />
    ));
  };

  return (
    <SettingsTabPage title={t("settings.roles.title")}>
      <ResultsSurface {...surface} filtersLabel={t("settings.roles.title")}>
        {renderContent()}
      </ResultsSurface>
    </SettingsTabPage>
  );
};
