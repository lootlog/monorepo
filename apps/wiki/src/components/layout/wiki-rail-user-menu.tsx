import { LogIn } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@lootlog/ui/components/avatar";
import {
  DropdownMenu,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import { NavRailGroup } from "@lootlog/ui/components/nav-rail-group";
import { NavRailLink } from "@lootlog/ui/components/nav-rail-link";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { Spinner } from "@lootlog/ui/components/spinner";
import { useSession } from "@/hooks/use-session";
import { useWikiSignIn } from "@/hooks/use-wiki-sign-in";
import { t } from "@/i18n/messages";
import { WikiUserMenuContent } from "./wiki-user-menu-content";

const RAIL_FOOTER_CLASS =
  "sticky bottom-0 mt-auto border-t border-sidebar-border bg-sidebar";

export function WikiRailUserMenu() {
  const { session, isPending } = useSession();
  const signIn = useWikiSignIn();

  if (isPending) {
    return (
      <NavRailGroup className={RAIL_FOOTER_CLASS}>
        <li className="flex flex-col items-center gap-1 py-2.5">
          <Skeleton className="size-5 rounded-full" />
          <Skeleton className="h-3 w-10" />
        </li>
      </NavRailGroup>
    );
  }

  if (!session) {
    return (
      <NavRailGroup className={RAIL_FOOTER_CLASS}>
        <NavRailLink
          render={<button type="button" />}
          icon={
            signIn.isPending ? (
              <Spinner aria-hidden="true" />
            ) : (
              <LogIn aria-hidden="true" />
            )
          }
          label={t("userMenu.signInShort")}
          aria-label={t("userMenu.signIn")}
          aria-busy={signIn.isPending || undefined}
          title={
            signIn.hasError ? t("userMenu.signInFailed") : t("userMenu.signIn")
          }
          onClick={signIn.start}
        />
      </NavRailGroup>
    );
  }

  const { user } = session;

  return (
    <NavRailGroup className={RAIL_FOOTER_CLASS}>
      <DropdownMenu>
        <NavRailLink
          render={<DropdownMenuTrigger render={<button type="button" />} />}
          icon={
            <Avatar className="size-6">
              <AvatarImage src={user.image ?? ""} alt="" />
              <AvatarFallback className="text-2xs">
                {user.name[0] ?? ""}
              </AvatarFallback>
            </Avatar>
          }
          label={user.name}
          aria-label={t("userMenu.open", { name: user.name })}
        />
        <WikiUserMenuContent user={user} side="right" />
      </DropdownMenu>
    </NavRailGroup>
  );
}
