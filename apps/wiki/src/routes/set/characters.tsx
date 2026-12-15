import { createFileRoute, linkOptions } from "@tanstack/react-router";
import { UserRound } from "lucide-react";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { SignInButton } from "@/components/common/sign-in-button";
import { MargonemSaveButton } from "@/components/equipment/margonem-save-button";
import { SavedCharactersList } from "@/components/equipment/saved-characters-list";
import { useSession } from "@/hooks/use-session";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";
import { WikiPage } from "@/components/layout/wiki-page";

export const Route = createFileRoute("/set/characters")({
  component: CharactersRoute,
  head: () =>
    wikiPageHead({
      path: "/set/characters",
      title: t("savedSets.title"),
      description: t("savedSets.pageDescription"),
      noindex: true,
    }),
});

function CharactersRoute() {
  const { session, isPending } = useSession();

  return (
    <WikiPage
      breadcrumbs={[
        { label: t("equipment.title"), link: linkOptions({ to: "/set" }) },
        { label: t("savedSets.title") },
      ]}
    >
      <PortalPageHeader
        title={t("savedSets.title")}
        description={t("savedSets.pageDescription")}
        actions={session ? <MargonemSaveButton /> : undefined}
      />
      {isPending ? (
        <Skeleton className="h-40 w-full rounded-xl" />
      ) : session ? (
        <SavedCharactersList />
      ) : (
        <EmptyState
          icon={UserRound}
          title={t("savedSets.signInTitle")}
          description={t("savedSets.signInRequired")}
          action={<SignInButton />}
        />
      )}
    </WikiPage>
  );
}
