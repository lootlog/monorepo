import { Link2 } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { CopyStateIcon } from "@lootlog/ui/components/copy-state-icon";
import { useClipboardCopy } from "@lootlog/ui/hooks/use-clipboard-copy";
import { cn } from "cn";
import { t } from "@/i18n/messages";
import { Hint } from "@/components/common/hint";

type ShareLinkButtonProps = {
  path: string;
  params: Readonly<Record<string, string>>;
  compact?: boolean;
  variant?: "outline" | "ghost";
  className?: string;
  labelClassName?: string;
};

export function ShareLinkButton({
  path,
  params,
  compact = false,
  variant = "outline",
  className,
  labelClassName,
}: ShareLinkButtonProps) {
  const { state, copy } = useClipboardCopy();

  const share = () => {
    const url = new URL(path, window.location.origin);

    for (const [param, value] of Object.entries(params)) {
      url.searchParams.set(param, value);
    }

    return copy(url.toString());
  };

  const label =
    state === "copied"
      ? t("share.copied")
      : state === "failed"
        ? t("share.failed")
        : t("share.share");

  return (
    <Hint label={compact ? label : undefined}>
      <Button
        type="button"
        variant={compact ? "ghost" : variant}
        size={compact ? "icon-sm" : "sm"}
        className={cn(className)}
        onClick={() => void share()}
      >
        <CopyStateIcon state={state} idleIcon={<Link2 aria-hidden="true" />} />
        <span
          aria-live="polite"
          className={cn(compact && "sr-only", labelClassName)}
        >
          {label}
        </span>
      </Button>
    </Hint>
  );
}
