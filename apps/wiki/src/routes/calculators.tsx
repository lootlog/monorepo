import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { AnguishCalculator } from "@/components/calculators/anguish-calculator";
import { AttackSpeedCalculator } from "@/components/calculators/attack-speed-calculator";
import {
  type CalculatorId,
  type CalculatorPrefill,
  DEFAULT_CALCULATOR,
  readCalculatorId,
  validateCalculatorSearch,
} from "@/components/calculators/calculator-list";
import { CalculatorNav } from "@/components/calculators/calculator-nav";
import { DefenceChanceCalculator } from "@/components/calculators/defence-chance-calculator";
import { HolyTouchCalculator } from "@/components/calculators/holy-touch-calculator";
import { LegendaryBonusCalculator } from "@/components/calculators/legendary-bonus-calculator";
import { ProfessionChangeCalculator } from "@/components/calculators/profession-change-calculator";
import { QuestExperienceCalculator } from "@/components/calculators/quest-experience-calculator";
import { TransferCostCalculator } from "@/components/calculators/transfer-cost-calculator";
import { UnbindCostCalculator } from "@/components/calculators/unbind-cost-calculator";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";
import { WikiPage } from "@/components/layout/wiki-page";

const CALCULATORS: Record<
  CalculatorId,
  (props: { prefill: CalculatorPrefill }) => React.JSX.Element
> = {
  defence: DefenceChanceCalculator,
  "attack-speed": AttackSpeedCalculator,
  "legendary-bonus": LegendaryBonusCalculator,
  anguish: AnguishCalculator,
  "holy-touch": HolyTouchCalculator,
  "character-transfer": TransferCostCalculator,
  unbind: UnbindCostCalculator,
  "profession-change": ProfessionChangeCalculator,
  "quest-experience": QuestExperienceCalculator,
};

export const Route = createFileRoute("/calculators")({
  component: CalculatorsRoute,
  head: () =>
    wikiPageHead({
      path: "/calculators",
      title: t("calculators.metaTitle"),
      description: t("meta.calculatorsDescription"),
    }),
  validateSearch: validateCalculatorSearch,
});

function CalculatorsRoute() {
  const { calculator, ...prefill } = Route.useSearch();
  const navigate = Route.useNavigate();
  const current = calculator ?? DEFAULT_CALCULATOR;
  const Calculator = CALCULATORS[current];

  useEffect(() => {
    const anchor = readCalculatorId(
      decodeURIComponent(window.location.hash.slice(1)),
    );

    if (!calculator && anchor) {
      void navigate({ search: { calculator: anchor }, replace: true });
    }
  }, [calculator, navigate]);

  return (
    <WikiPage>
      <PortalPageHeader
        title={t("calculators.title")}
        description={t("calculators.description")}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-8">
        <div className="min-w-0 lg:sticky lg:top-20">
          <CalculatorNav current={current} />
        </div>
        <Calculator key={current} prefill={prefill} />
      </div>
    </WikiPage>
  );
}
