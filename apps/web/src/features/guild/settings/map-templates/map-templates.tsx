import { normalizeSearchText } from "@lootlog/domain/text-fold";
import { CreateButton } from "@/components/common/create-button";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import { FileText, SearchX } from "lucide-react";
import { ResultsSurface } from "@/components/common/results-surface";
import { KillStatsSearch } from "@/components/common/kill-stats-search";
import { toast } from "@lootlog/ui/lib/toast";
import { MapTemplateFormDialog } from "./map-template-form-dialog";
import { MapTemplateRowsSkeleton } from "./map-template-rows-skeleton";
import { MapTemplateTile } from "./map-template-tile";
import { ClearFiltersButton } from "@/components/common/clear-filters-button";
import { SettingsListEmpty } from "@/components/common/settings-list-empty";
import { SettingsListError } from "@/components/common/settings-list-error";
import { SettingsTabPage } from "@/components/common/settings-tab-page";
import { useQueryClient } from "@tanstack/react-query";
import { useGuildId } from "@/hooks/context/use-guild-id";
import {
  invalidateGetMapTemplates,
  useDeleteMapTemplate,
  useGetMapTemplates,
  type MapTemplateResponseDto,
} from "@lootlog/client/main";

export const MapTemplatesSettings = () => {
  const { t } = useTranslation();
  const guildId = useGuildId();
  const queryClient = useQueryClient();

  const {
    data: templates,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useGetMapTemplates({ guildId: guildId ?? "" });

  const deleteTemplate = useDeleteMapTemplate({
    mutation: {
      onSuccess: async () => {
        if (!guildId) {
          return;
        }

        await invalidateGetMapTemplates(queryClient, {
          guildId,
        });
      },
    },
  });

  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  const [editingTemplate, setEditingTemplate] =
    useState<MapTemplateResponseDto | null>(null);

  const [searchValue, setSearchValue] = useState("");
  const normalizedSearchValue = normalizeSearchText(searchValue);

  const filteredTemplates = (templates ?? []).filter(
    (template) =>
      normalizeSearchText(template.name).includes(normalizedSearchValue) ||
      template.maps.some(
        (map) =>
          normalizeSearchText(map.name).includes(normalizedSearchValue) ||
          String(map.id).includes(normalizedSearchValue),
      ),
  );

  const handleEdit = (template: MapTemplateResponseDto) => {
    setEditingTemplate(template);
    setEditDialogOpen(true);
  };

  const handleDelete = async (templateId: string) => {
    if (!guildId) {
      toast.error(t("settings.mapTemplates.toasts.deleteError"));
      throw new Error("Missing guild id.");
    }

    try {
      await deleteTemplate.mutateAsync({
        pathParams: { guildId, templateId },
      });
      toast.success(t("settings.mapTemplates.toasts.deleted"));
    } catch (error) {
      toast.error(t("settings.mapTemplates.toasts.deleteError"));
      throw error;
    }
  };

  const hasTemplates = Boolean(templates?.length);

  const renderCreateButton = (placement?: "toolbar") => (
    <CreateButton
      toolbar={placement === "toolbar"}
      onClick={() => setCreateDialogOpen(true)}
    >
      {t("settings.mapTemplates.newTemplate")}
    </CreateButton>
  );

  const renderContent = () => {
    if (!templates && isError) {
      return (
        <SettingsListError
          title={t("settings.mapTemplates.loadError")}
          isRetrying={isFetching}
          onRetry={() => void refetch()}
        />
      );
    }

    if (isLoading) {
      return (
        <div role="status" aria-label={t("common.loading")}>
          <MapTemplateRowsSkeleton />
        </div>
      );
    }

    if (!hasTemplates) {
      return (
        <SettingsListEmpty
          scene="map"
          icon={FileText}
          title={t("settings.mapTemplates.noTemplates")}
          description={t("settings.mapTemplates.noTemplatesDescription")}
          action={renderCreateButton()}
        />
      );
    }

    if (filteredTemplates.length === 0) {
      return (
        <SettingsListEmpty
          scene="search"
          icon={SearchX}
          title={t("settings.mapTemplates.noResults")}
          description={t("settings.mapTemplates.noResultsDescription")}
          action={<ClearFiltersButton onClear={() => setSearchValue("")} />}
        />
      );
    }

    return (
      <ul>
        {filteredTemplates.map((template) => (
          <MapTemplateTile
            key={template.id}
            template={template}
            onEdit={() => handleEdit(template)}
            onDelete={() => handleDelete(template.id)}
          />
        ))}
      </ul>
    );
  };

  return (
    <SettingsTabPage title={t("settings.mapTemplates.title")}>
      <ResultsSurface
        filtersLabel={t("settings.mapTemplates.title")}
        scrollResetKey={normalizedSearchValue}
        search={
          <KillStatsSearch
            value={searchValue}
            placeholder={t("settings.mapTemplates.filterPlaceholder")}
            onChange={setSearchValue}
          />
        }
        createAction={hasTemplates && renderCreateButton("toolbar")}
      >
        {renderContent()}
      </ResultsSurface>

      <MapTemplateFormDialog
        mode="create"
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
      />

      {editingTemplate && (
        <MapTemplateFormDialog
          mode="edit"
          open={editDialogOpen}
          onOpenChange={setEditDialogOpen}
          template={editingTemplate}
        />
      )}
    </SettingsTabPage>
  );
};
