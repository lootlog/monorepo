import {
  type AdminGuildEntitlement,
  GuildEntitlementChange,
} from "@lootlog/schema/plans";
import { Schema } from "effect";
import { type PlanFormField, PlanForm } from "@/components/plan-form";
import { text } from "@/lib/messages";
import { useGuildAction } from "@/lib/use-guild-action";

const decodeChange = Schema.decodeUnknownSync(GuildEntitlementChange);

const fields: ReadonlyArray<PlanFormField> = [
  { key: "documents", label: text.planLimitDocuments, kind: "limit" },
  {
    key: "notificationRules",
    label: text.planLimitNotificationRules,
    kind: "limit",
  },
];

export function GuildPlanForm({
  guildId,
  entitlement,
}: {
  guildId: string;
  entitlement: AdminGuildEntitlement;
}) {
  const { run, pending } = useGuildAction(guildId);

  return (
    <PlanForm
      id="guild-plan"
      entitlement={entitlement}
      fields={fields}
      pending={pending !== undefined}
      onSave={(change) =>
        void run({ action: "plan", change: decodeChange(change) })
      }
    />
  );
}
