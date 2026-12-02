import { useState } from "react";
import { t } from "@/i18n/messages";
import { professionChangeCost } from "@/lib/calculators";
import { formatScales } from "@/lib/calculator-format";
import { readNumberInput } from "@/lib/number-input";
import { CalculatorCard } from "./calculator-card";
import { CALCULATOR_FIELDS } from "./calculator-fields";
import { CalculatorNumberField } from "./calculator-number-field";
import { CalculatorResults } from "./calculator-results";

export function ProfessionChangeCalculator() {
  const [level, setLevel] = useState("");
  const value = readNumberInput(level, { min: 1, max: 1000 });

  return (
    <CalculatorCard
      id="profession-change"
      title={t("calculators.profession.title")}
      description={t("calculators.profession.description")}
      source="community"
      formula={t("calculators.profession.formula")}
      results={
        <CalculatorResults
          results={[
            {
              label: t("calculators.profession.cost"),
              value:
                value === undefined
                  ? undefined
                  : formatScales(professionChangeCost(value)),
            },
          ]}
        />
      }
    >
      <div className={CALCULATOR_FIELDS}>
        <CalculatorNumberField
          label={t("calculators.characterLevel")}
          value={level}
          onChange={setLevel}
          min={1}
          max={1000}
        />
      </div>
    </CalculatorCard>
  );
}
