import type { ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@lootlog/ui/components/dropdown-menu";
import { Activity, Blocks, BookOpen, ChevronUp, LogOut } from "lucide-react";
import { Spinner } from "@lootlog/ui/components/spinner";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useSidebar } from "@lootlog/ui/components/sidebar";
import { cn } from "cn";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { UserSignalAvatar } from "@/components/layout/user-signal-avatar";
import { useUserMenu } from "@/components/layout/use-user-menu";
import { UserStatusLine } from "@/components/layout/user-status-line";
import { UserSignalNotice } from "@/components/layout/user-signal-notice";
import { PUBLIC_SITE_ORIGINS } from "@lootlog/domain/public-sites";

const BAR_GRID =
  "grid h-14 w-full grid-cols-[4rem_minmax(0,1fr)_2.75rem] items-center";

const AVATAR_CELL = "flex h-full items-center justify-center";

export const UserMenu = ({ title }: { title: ReactNode }) => {
  const { t } = useTranslation();
  const { setOpenMobile } = useSidebar();

  const {
    user,
    isPending,
    signal,
    settingsLinks,
    logout,
    isLogoutPending,
    openInstallAddon,
  } = useUserMenu();

  if (!user) {
    return (
      <div className={cn(BAR_GRID, "bg-sidebar")}>
        {isPending && (
          <>
            <div className={AVATAR_CELL}>
              <Skeleton className="size-8 rounded-full" />
            </div>
            <div className="flex min-w-0 flex-col gap-1.5 pl-3">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3 w-16" />
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <button
            type="button"
            className={cn(
              BAR_GRID,
              "group/user-menu cursor-pointer bg-sidebar text-left text-sidebar-foreground transition-colors hover:bg-sidebar-accent/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-popup-open:bg-sidebar-accent/45",
            )}
          >
            <span className={AVATAR_CELL}>
              <UserSignalAvatar image={user.image} signal={signal} />
            </span>
            <span className="flex min-w-0 flex-col gap-1.5 pl-3">
              <span className="truncate text-sm font-semibold leading-none">
                {user.name}
              </span>
              <UserStatusLine signal={signal} title={title} />
            </span>
            <ChevronUp
              aria-hidden="true"
              className="size-4 justify-self-center text-sidebar-foreground/50 transition-[color,rotate] duration-200 group-hover/user-menu:text-sidebar-foreground group-data-popup-open/user-menu:rotate-180 motion-reduce:transition-none"
            />
          </button>
        }
      />
      <DropdownMenuContent
        align="start"
        alignOffset={8}
        side="top"
        sideOffset={8}
        className="w-[calc(var(--anchor-width)-1rem)] min-w-64 overflow-hidden rounded-xl p-0"
      >
        <div className="flex flex-col gap-3 p-3">
          <div className="flex min-w-0 items-center gap-3">
            <UserSignalAvatar
              image={user.image}
              signal={signal}
              className="size-12 [--signal-surface:var(--popover)]"
            />
            <div className="flex min-w-0 flex-col gap-1.5">
              <span className="truncate text-base font-semibold leading-none">
                {user.name}
              </span>
              {user.email && (
                <span className="truncate text-xs leading-none text-muted-foreground">
                  {user.email}
                </span>
              )}
            </div>
          </div>
          <UserSignalNotice signal={signal} />
        </div>
        <DropdownMenuSeparator className="m-0" />
        <div className="flex flex-col gap-0.5 p-1.5">
          {settingsLinks.map(({ to, label, icon: Icon }) => (
            <DropdownMenuItem
              key={to}
              render={<Link to={to} onClick={() => setOpenMobile(false)} />}
              className="rounded-lg px-2.5 py-2"
            >
              <Icon />
              {label}
            </DropdownMenuItem>
          ))}
        </div>
        <DropdownMenuSeparator className="m-0" />
        <div className="flex flex-col gap-0.5 p-1.5">
          <DropdownMenuItem
            onClick={openInstallAddon}
            className="rounded-lg px-2.5 py-2"
          >
            <Blocks />
            {t("layout.userMenu.installAddon")}
          </DropdownMenuItem>
          <DropdownMenuItem
            render={
              <a
                href={PUBLIC_SITE_ORIGINS.wiki}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
            className="rounded-lg px-2.5 py-2"
          >
            <BookOpen />
            {t("layout.userMenu.wiki")}
            <span className="sr-only">{t("ui.externalLink.newTab")}</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            render={
              <a
                href={PUBLIC_SITE_ORIGINS.status}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
            className="rounded-lg px-2.5 py-2"
          >
            <Activity />
            {t("layout.userMenu.status")}
            <span className="sr-only">{t("ui.externalLink.newTab")}</span>
          </DropdownMenuItem>
        </div>
        <DropdownMenuSeparator className="m-0" />
        <div className="p-1.5">
          <DropdownMenuItem
            variant="destructive"
            closeOnClick={false}
            disabled={isLogoutPending}
            onClick={logout}
            className="rounded-lg px-2.5 py-2"
          >
            {isLogoutPending ? <Spinner className="size-4" /> : <LogOut />}
            {t("ui.actions.logout")}
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
