import { useId, type ReactElement, type ReactNode } from "react";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { X } from "lucide-react";
import { useLocalStorage } from "@lootlog/ui/hooks/use-local-storage";
import { Schema } from "effect";

type AnnouncementBarProps = {
  dismissedStorageKey: string;
  icon?: ReactNode;
  title: string;
  description: string;
  actionLabel: string;
  link: ReactElement;
  opensNewTab?: boolean;
  dismissLabel: string;
  className?: string;
  backdrop?: ReactNode;
};

export const AnnouncementBar = ({
  dismissedStorageKey,
  icon,
  title,
  description,
  actionLabel,
  link,
  opensNewTab = false,
  dismissLabel,
  className,
  backdrop,
}: AnnouncementBarProps) => {
  const [isDismissed, setIsDismissed] = useLocalStorage(
    dismissedStorageKey,
    false,
    Schema.Boolean,
  );

  const { t } = useTranslation();
  const titleId = useId();

  if (isDismissed) {
    return null;
  }

  const handleDismiss = () => {
    setIsDismissed(true);
  };

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        "relative isolate shrink-0 overflow-hidden border-b border-border bg-card text-card-foreground",
        className,
      )}
    >
      {backdrop}
      <div className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center px-3 py-2.5 text-sm lg:grid-cols-[auto_auto_minmax(0,1fr)_auto_auto] sm:px-4">
        {icon ? (
          <div
            aria-hidden="true"
            className="mr-3 flex size-8 items-center justify-center rounded-full bg-accent text-primary"
          >
            {icon}
          </div>
        ) : (
          <span aria-hidden="true" />
        )}
        <span
          id={titleId}
          data-slot="announcement-title"
          className="col-span-2 col-start-2 row-start-1 min-w-0 truncate pr-8 font-semibold whitespace-nowrap lg:col-span-1 lg:pr-0"
        >
          {title}
        </span>
        <span
          data-slot="announcement-description"
          className="col-start-2 row-start-2 mt-1 text-pretty text-muted-foreground lg:col-span-1 lg:col-start-3 lg:row-start-1 lg:mt-0 lg:ml-2 lg:truncate"
        >
          {description}
        </span>
        <Button
          size="sm"
          nativeButton={false}
          render={link}
          data-slot="announcement-action"
          className="col-start-3 row-start-2 mt-1 ml-4 justify-self-end lg:col-start-4 lg:row-start-1 lg:mt-0"
          onClick={handleDismiss}
        >
          {actionLabel}
          {opensNewTab && (
            <span className="sr-only">{t("ui.externalLink.newTab")}</span>
          )}
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={dismissLabel}
          className="col-start-3 row-start-1 -mr-2 justify-self-end text-muted-foreground hover:text-foreground lg:col-start-5 lg:ml-2"
          onClick={handleDismiss}
        >
          <X aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </section>
  );
};
