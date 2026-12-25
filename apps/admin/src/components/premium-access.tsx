import { Button } from "@lootlog/ui/components/button";
import { PremiumBadge } from "@/components/premium-badge";
import { formatDateTime } from "@/lib/format";
import { text } from "@/lib/messages";
import { useUserAction } from "@/lib/use-user-action";
import type { getUserPremium } from "@/server/user-plans";

export function PremiumAccess({
  userId,
  access,
}: {
  userId: string;
  access: Awaited<ReturnType<typeof getUserPremium>>;
}) {
  const { run, pending } = useUserAction(userId);

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PremiumBadge granted={access.granted} />
        <Button
          size="sm"
          variant="outline"
          loading={pending !== undefined}
          disabled={pending !== undefined}
          onClick={() =>
            void run({ action: "premium", granted: !access.granted })
          }
        >
          {access.granted ? text.premiumRevoke : text.premiumGrant}
        </Button>
      </div>
      {access.history.length > 0 ? (
        <details className="text-sm text-muted-foreground">
          <summary className="focus-ring cursor-pointer">
            {text.premiumHistory}
          </summary>
          <ul className="mt-2 grid gap-1">
            {access.history.map((entry) => (
              <li className="wrap-anywhere" key={entry.id}>
                {text.premiumChange(
                  entry.granted,
                  entry.operatorUserId,
                  formatDateTime(entry.at),
                )}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
