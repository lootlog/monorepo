import { Link } from "@tanstack/react-router";
import { Bookmark, ExternalLink, Flag, LogOut, Palette } from "lucide-react";
import { useCatalogReportsControllerGetViewer } from "@lootlog/client/catalog";
import { useLogout } from "@lootlog/client/auth-session";
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@lootlog/ui/components/dropdown-menu";
import { Spinner } from "@lootlog/ui/components/spinner";
import { useWikiContext } from "@/contexts/wiki-context";
import { useSignedInCatalogRequest } from "@/hooks/use-signed-in-catalog-request";
import { t } from "@/i18n/messages";

type WikiUserMenuContentProps = {
  user: { name: string; email?: string | null };
  side: "bottom" | "right";
};

export function WikiUserMenuContent({ user, side }: WikiUserMenuContentProps) {
  const { config, authClient } = useWikiContext();
  const { logout, isPending: isLogoutPending } = useLogout(authClient);
  const request = useSignedInCatalogRequest();

  const viewer = useCatalogReportsControllerGetViewer({
    query: { enabled: true },
    request,
  });

  return (
    <DropdownMenuContent
      side={side}
      align="end"
      sideOffset={8}
      className="min-w-64 overflow-hidden rounded-xl p-0"
    >
      <div className="flex min-w-0 flex-col gap-1.5 p-3">
        <span className="truncate text-sm font-semibold leading-none">
          {user.name}
        </span>
        {user.email && (
          <span className="truncate text-xs leading-none text-muted-foreground">
            {user.email}
          </span>
        )}
      </div>
      <DropdownMenuSeparator className="m-0" />
      <div className="flex flex-col gap-0.5 p-1.5">
        <DropdownMenuItem
          render={<a href={config.webAppUrl} />}
          className="rounded-lg px-2.5 py-2"
        >
          <ExternalLink />
          {t("userMenu.openLootlog")}
        </DropdownMenuItem>
        <DropdownMenuItem
          render={<a href={`${config.webAppUrl}/@me/settings/appearance`} />}
          className="rounded-lg px-2.5 py-2"
        >
          <Palette />
          {t("userMenu.appearance")}
        </DropdownMenuItem>
        <DropdownMenuItem
          render={<Link to="/set/characters" />}
          className="rounded-lg px-2.5 py-2"
        >
          <Bookmark />
          {t("userMenu.savedSets")}
        </DropdownMenuItem>
        {viewer.data?.canModerate ? (
          <DropdownMenuItem
            render={<Link to="/moderation" />}
            className="rounded-lg px-2.5 py-2"
          >
            <Flag />
            {t("userMenu.moderation")}
          </DropdownMenuItem>
        ) : null}
      </div>
      <DropdownMenuSeparator className="m-0" />
      <div className="p-1.5">
        <DropdownMenuItem
          variant="destructive"
          closeOnClick={false}
          disabled={isLogoutPending}
          onClick={() => void logout()}
          className="rounded-lg px-2.5 py-2"
        >
          {isLogoutPending ? <Spinner className="size-4" /> : <LogOut />}
          {t("userMenu.logout")}
        </DropdownMenuItem>
      </div>
    </DropdownMenuContent>
  );
}
