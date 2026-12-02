import { formatDecimal, formatNumber } from "@lootlog/domain/locale";
import { t } from "@/i18n/messages";
import type { FightEvent } from "@/lib/fight/fight-events";

type StrikeEvent = Extract<FightEvent, { kind: "strike" }>;

type DamageRow = { id: string; label: string; value: string };

const tenths = (value: number) => formatDecimal(Math.round(value * 10) / 10);

const percent = (value: number) => `${tenths(value)}%`;

const total = (damage: StrikeEvent["damage"]) =>
  Object.values(damage).reduce((sum, value) => sum + value, 0);

const label = (key: string, values?: Record<string, string>) =>
  t(`fightPage.turn.damage.${key}`, values);

const when = (shown: boolean, row: () => DamageRow): DamageRow[] =>
  shown ? [row()] : [];

const amount = (id: string, value: number) =>
  when(value !== 0, () => ({
    id,
    label: label(id),
    value: `+${formatNumber(value)}`,
  }));

const legendary = (id: "critred" | "facade", value: number) =>
  when(value > 0, () => ({
    id,
    label: t(`legendaryBonus.${id}`),
    value: label("legendaryValue", { value: formatNumber(value) }),
  }));

const damageRows = (event: StrikeEvent): DamageRow[] => {
  const modifiers = event.chances?.damage;

  if (!modifiers) return [];

  const physical = event.strength.physical + event.strength.offhand > 0;
  const magic = modifiers.elements.length > 0;
  const pierced = event.pierced && !event.pierceBlocked;

  return [
    {
      id: "strength",
      label: label("strength"),
      value: formatNumber(total(event.strength)),
    },
    ...when(modifiers.scaleRaised !== 0, () => ({
      id: "scaleRaised",
      label: label("scaleRaised"),
      value: `+${percent(modifiers.scaleRaised)}`,
    })),
    ...when(modifiers.scaleLowered !== 0, () => ({
      id: "scaleLowered",
      label: label("scaleLowered"),
      value: `−${percent(modifiers.scaleLowered)}`,
    })),
    ...when(modifiers.weakening > 0, () => ({
      id: "weakening",
      label: label("weakening"),
      value: `−${percent(modifiers.weakening)}`,
    })),
    ...when(physical && event.crit, () => ({
      id: "critValue",
      label: label("critValue"),
      value: percent(modifiers.critValue),
    })),
    ...(event.crit
      ? modifiers.elements.map((element) => ({
          id: `critMagic-${element.element}`,
          label: label("critMagic", {
            element: label(`elements.${element.element}`),
          }),
          value: percent(element.critValue),
        }))
      : []),
    ...when(modifiers.addedPhysical !== 0, () => ({
      id: "addedPhysical",
      label: label("addedPhysical"),
      value: `+${percent(modifiers.addedPhysical)}`,
    })),
    ...when(modifiers.addedFire !== 0, () => ({
      id: "addedFire",
      label: label("addedFire"),
      value: `+${percent(modifiers.addedFire)}`,
    })),
    ...when(modifiers.auraPhysical !== 0, () => ({
      id: "auraPhysical",
      label: label("auraPhysical"),
      value: `+${percent(modifiers.auraPhysical)}`,
    })),
    ...when(modifiers.lightRamp > 0, () => ({
      id: "lightRamp",
      label: label("lightRamp"),
      value: `+${percent(modifiers.lightRamp)}`,
    })),
    ...amount("rage", event.rage),
    ...amount("vulture", event.vulture),
    ...when(event.blocked > 0, () => ({
      id: "blocked",
      label: label("blocked"),
      value: label("blockedValue"),
    })),
    ...when(modifiers.puncture > 0, () => ({
      id: "puncture",
      label: t("legendaryBonus.puncture"),
      value: percent(modifiers.puncture),
    })),
    ...when(physical, () => ({
      id: "armor",
      label: label("armor"),
      value: pierced
        ? label("armorSkipped")
        : formatNumber(Math.round(modifiers.armor)),
    })),
    ...when(magic, () => ({
      id: "magicArmor",
      label: label("magicArmor"),
      value: pierced
        ? label("armorSkipped")
        : formatNumber(Math.round(modifiers.magicArmor)),
    })),
    ...when(
      physical && modifiers.absorb > 0 && modifiers.absorbShare > 0,
      () => ({
        id: "absorb",
        label: label("absorb"),
        value: label("absorbValue", {
          left: formatNumber(Math.round(modifiers.absorb)),
          share: tenths(modifiers.absorbShare),
        }),
      }),
    ),
    ...when(magic && modifiers.absorbMagic > 0, () => ({
      id: "absorbMagic",
      label: label("absorbMagic"),
      value: label("absorbValue", {
        left: formatNumber(Math.round(modifiers.absorbMagic)),
        share: tenths(modifiers.absorbMagicShare),
      }),
    })),
    ...modifiers.elements.map((element) => ({
      id: `resistance-${element.element}`,
      label: label("resistance", {
        element: label(`elements.${element.element}`),
      }),
      value: `−${percent(element.resistance)}`,
    })),
    ...legendary("critred", event.critred),
    ...legendary("facade", event.facade),
    ...amount("takenBonus", event.takenBonus),
    ...amount("crush", event.crush),
    ...amount("unavoidable", event.unavoidable),
    {
      id: "dealt",
      label: label("dealt"),
      value: formatNumber(total(event.damage)),
    },
  ];
};

export function FightTurnDamage({
  row,
  event,
}: {
  row: number;
  event: StrikeEvent;
}) {
  const rows = damageRows(event);

  if (rows.length === 0) return null;

  return (
    <section
      aria-labelledby={`fight-turn-damage-${row}`}
      className="flex flex-col gap-1"
    >
      <h3
        id={`fight-turn-damage-${row}`}
        className="border-b border-border/50 pb-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase"
      >
        {t("fightPage.turn.damageTitle", { row: formatNumber(row) })}
      </h3>
      <dl className="flex flex-col text-[0.8125rem]">
        {rows.map((entry) => (
          <div key={entry.id} className="flex items-baseline gap-2 py-[3px]">
            <dt className="text-muted-foreground">{entry.label}</dt>
            <dd className="ml-auto text-right text-foreground/80 tabular-nums">
              {entry.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
