import { createFileRoute, linkOptions } from "@tanstack/react-router";
import { Card } from "@lootlog/ui/components/card";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { SignInPrompt } from "@/components/common/sign-in-prompt";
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
        <Card variant="flat" className="max-w-lg">
          <SignInPrompt
            reason={t("savedSets.signInRequired")}
            className="px-5 pb-0"
          />
        </Card>
      )}
    </WikiPage>
  );
}
