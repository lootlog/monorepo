import { BandSection } from "@lootlog/ui/components/band-section";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@lootlog/ui/components/avatar";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { ThemedIcon } from "@lootlog/ui/components/themed-icon";
import { TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

type AccountSectionsProps = {
  user?: { name: string; image?: string | null };
  logout?: ReactNode;
  deleteAccount?: ReactNode;
};

export const AccountSections = ({
  user,
  logout,
  deleteAccount,
}: AccountSectionsProps) => {
  const { t } = useTranslation();
  const placeholder = <Skeleton className="h-9 w-32 rounded-lg" />;

  return (
    <>
      {[
        {
          id: "account-session",
          title: t("settings.account.session.title"),
          description: t("settings.account.session.description"),
          action: logout,
          media: user ? (
            <Avatar className="size-11">
              <AvatarImage alt="" src={user.image ?? undefined} />
              <AvatarFallback>
                {user.name.slice(0, 1).toUpperCase()}
              </AvatarFallback>
            </Avatar>
          ) : (
            <Skeleton className="size-11 rounded-full" />
          ),
        },
        {
          id: "account-delete",
          title: t("settings.account.dangerZone.title"),
          description: t("settings.account.dangerZone.description"),
          action: deleteAccount,
          media: (
            <span
              aria-hidden
              className="grid size-11 shrink-0 place-items-center rounded-lg bg-destructive/10 text-destructive"
            >
              <ThemedIcon icon={TriangleAlert} className="size-5" />
            </span>
          ),
        },
      ].map(({ id, title, description, media, action }) => (
        <BandSection key={id} id={id} title={title}>
          <div className="@container">
            <div className="flex flex-col gap-4 @min-[34rem]:flex-row @min-[34rem]:items-center">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                {media}
                <div className="min-w-0 space-y-1">
                  {id === "account-session" &&
                    (user ? (
                      <p className="text-base font-semibold wrap-anywhere">
                        {user.name}
                      </p>
                    ) : (
                      <Skeleton className="h-6 w-32" />
                    ))}
                  <p className="text-sm text-muted-foreground">{description}</p>
                </div>
              </div>
              {action ?? placeholder}
            </div>
          </div>
        </BandSection>
      ))}
    </>
  );
};
