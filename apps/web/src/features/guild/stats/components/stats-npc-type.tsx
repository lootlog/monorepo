import { useTranslation } from "react-i18next";

export function StatsNpcType({ type }: { type: string }) {
  const { t } = useTranslation();

  return (
    <span
      data-slot="stats-npc-type"
      data-npc-type={type}
      className="inline-flex items-center gap-1.5 align-middle"
    >
      {t(`npcType.${type}`)}
    </span>
  );
}
