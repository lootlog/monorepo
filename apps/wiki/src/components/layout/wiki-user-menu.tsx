import { LogIn } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@lootlog/ui/components/avatar";
import { Button } from "@lootlog/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useSession } from "@/hooks/use-session";
import { useWikiSignIn } from "@/hooks/use-wiki-sign-in";
import { t } from "@/i18n/messages";
import { Hint } from "@/components/common/hint";
import { WikiUserMenuContent } from "./wiki-user-menu-content";

export function WikiUserMenu() {
  const { session, isPending } = useSession();
  const signIn = useWikiSignIn();

  if (isPending) {
    return <Skeleton className="size-8 shrink-0 rounded-full" />;
  }

  if (!session) {
    return (
      <Hint label={signIn.hasError ? t("userMenu.signInFailed") : undefined}>
        <Button
          size="sm"
          variant="outline"
          className="shrink-0"
          loading={signIn.isPending}
          icon={<LogIn aria-hidden="true" />}
          aria-label={t("userMenu.signIn")}
          onClick={signIn.start}
        >
          <span className="max-sm:hidden">{t("userMenu.signInShort")}</span>
        </Button>
      </Hint>
    );
  }

  const { user } = session;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            aria-label={t("userMenu.open", { name: user.name })}
            className="shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        }
      >
        <Avatar className="size-8">
          <AvatarImage src={user.image ?? ""} alt="" />
          <AvatarFallback>{user.name[0] ?? ""}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <WikiUserMenuContent user={user} side="bottom" />
    </DropdownMenu>
  );
}
