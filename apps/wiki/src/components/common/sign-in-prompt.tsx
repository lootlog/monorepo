import { cn } from "cn";
import { DialogFooter } from "@lootlog/ui/components/dialog";
import { SignInButton } from "./sign-in-button";

type SignInPromptProps = {
  reason: string;
  className?: string;
};

export function SignInPrompt({ reason, className }: SignInPromptProps) {
  return (
    <div className={cn("flex flex-col gap-4 px-4 pb-4", className)}>
      <p className="text-sm text-muted-foreground">{reason}</p>
      <DialogFooter>
        <SignInButton />
      </DialogFooter>
    </div>
  );
}
