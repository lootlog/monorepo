import { useTranslation } from "react-i18next";
import { DisclosureSection } from "@/components/common/disclosure-section";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";
import { canManageEvent } from "../../utils/event-access";
import { EventAuditLog, type EventAuditProps } from "./event-audit-log";

export function EventAudit({ params }: EventAuditProps) {
  const { t } = useTranslation();
  const { data: policy } = useGuildPermissions();

  if (!canManageEvent(policy)) return null;

  return (
    <DisclosureSection title={t("events.audit.title")}>
      <EventAuditLog params={params} />
    </DisclosureSection>
  );
}
