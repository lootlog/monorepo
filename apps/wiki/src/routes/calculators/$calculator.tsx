import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { AnguishCalculator } from "@/components/calculators/anguish-calculator";
import { AttackSpeedCalculator } from "@/components/calculators/attack-speed-calculator";
import {
  type CalculatorId,
  type CalculatorPrefill,
  calculatorTitleKey,
  isCalculatorId,
  readCalculatorId,
  validateCalculatorPrefill,
} from "@/components/calculators/calculator-list";
import { DefenceChanceCalculator } from "@/components/calculators/defence-chance-calculator";
import { HolyTouchCalculator } from "@/components/calculators/holy-touch-calculator";
import { LegendaryBonusCalculator } from "@/components/calculators/legendary-bonus-calculator";
import { ProfessionChangeCalculator } from "@/components/calculators/profession-change-calculator";
import { QuestExperienceCalculator } from "@/components/calculators/quest-experience-calculator";
import { TransferCostCalculator } from "@/components/calculators/transfer-cost-calculator";
import { UnbindCostCalculator } from "@/components/calculators/unbind-cost-calculator";
import { t } from "@/i18n/messages";
import { wikiPageHead } from "@/lib/link-preview";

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

export const Route = createFileRoute("/calculators/$calculator")({
  component: CalculatorRoute,
  validateSearch: validateCalculatorPrefill,
  params: {
    parse: ({ calculator }) => {
      if (isCalculatorId(calculator)) return { calculator };

      const renamed = readCalculatorId(calculator);

      if (renamed) {
        throw redirect({
          to: "/calculators/$calculator",
          params: { calculator: renamed },
          statusCode: 301,
        });
      }

      throw notFound();
    },
    stringify: ({ calculator }) => ({ calculator }),
  },
  head: ({ params }) =>
    wikiPageHead({
      path: `/calculators/${params.calculator}`,
      title: t(calculatorTitleKey(params.calculator)),
      description: t("meta.calculatorsDescription"),
    }),
});

function CalculatorRoute() {
  const { calculator } = Route.useParams();
  const prefill = Route.useSearch();
  const Calculator = CALCULATORS[calculator];

  return <Calculator key={calculator} prefill={prefill} />;
}
