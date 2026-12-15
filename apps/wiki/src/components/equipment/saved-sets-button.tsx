import { useState } from "react";
import { Bookmark } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@lootlog/ui/components/dialog";
import { SignInPrompt } from "@/components/common/sign-in-prompt";
import { useSession } from "@/hooks/use-session";
import { Hint } from "@/components/common/hint";
import { t } from "@/i18n/messages";
import { SavedSetsManager } from "./saved-sets-manager";

type SavedSetsButtonProps = {
  compact?: boolean;
  size?: "xs" | "sm";
  variant?: "outline" | "ghost";
  className?: string;
  labelClassName?: string;
};

export function SavedSetsButton({
  compact = false,
  size = "sm",
  variant = "outline",
  className,
  labelClassName,
}: SavedSetsButtonProps) {
  const { session } = useSession();
  const [open, setOpen] = useState(false);
  const label = t("savedSets.open");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Hint label={compact ? label : null}>
        <DialogTrigger
          render={
            <Button
              type="button"
              variant={compact ? "ghost" : variant}
              size={compact ? "icon-sm" : size}
              aria-label={compact ? label : undefined}
              className={className}
            />
          }
        >
          <Bookmark aria-hidden="true" />
          {compact ? null : <span className={labelClassName}>{label}</span>}
        </DialogTrigger>
      </Hint>
      <DialogContent
        className={
          session
            ? "flex h-[min(90dvh,48rem)] flex-col gap-0 sm:max-w-5xl"
            : "sm:max-w-lg"
        }
      >
        <DialogHeader className="pb-4">
          <DialogTitle>{t("savedSets.title")}</DialogTitle>
          <DialogDescription>{t("savedSets.description")}</DialogDescription>
        </DialogHeader>
        {session ? (
          <SavedSetsManager onClose={() => setOpen(false)} />
        ) : (
          <SignInPrompt reason={t("savedSets.signInRequired")} />
        )}
      </DialogContent>
    </Dialog>
  );
}
