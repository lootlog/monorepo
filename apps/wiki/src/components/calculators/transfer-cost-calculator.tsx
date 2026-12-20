import { useState } from "react";
import { t } from "@/i18n/messages";
import {
  characterTransferCost,
  SERVICES_DOCUMENTATION_URL,
  type TransferRoute,
} from "@/lib/calculators";
import { formatScales } from "@/lib/calculator-format";
import { readNumberInput } from "@/lib/number-input";
import { CalculatorCard } from "./calculator-card";
import { CALCULATOR_FIELDS } from "./calculator-fields";
import { CalculatorNumberField } from "./calculator-number-field";
import { CalculatorResults } from "./calculator-results";
import { CalculatorSelectField } from "./calculator-select-field";

const ROUTES = ["standard", "uniaToPrivate"] as const satisfies TransferRoute[];

const ROUTE_OPTIONS = ROUTES.map((route) => ({
  value: route,
  label: t(`calculators.transfer.routes.${route}`),
}));

const isTransferRoute = (value: string): value is TransferRoute =>
  ROUTES.some((route) => route === value);

export function TransferCostCalculator() {
  const [level, setLevel] = useState("");
  const [route, setRoute] = useState<TransferRoute>("standard");
  const value = readNumberInput(level, { min: 1, max: 1000 });

  return (
    <CalculatorCard
      id="character-transfer"
      title={t("calculators.transfer.title")}
      description={t("calculators.transfer.description")}
      source="official"
      sourceUrl={SERVICES_DOCUMENTATION_URL}
      formula={t("calculators.transfer.formula")}
      results={
        <CalculatorResults
          results={[
            {
              label: t("calculators.transfer.cost"),
              value:
                value === undefined
                  ? undefined
                  : formatScales(characterTransferCost(value, route)),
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
        <CalculatorSelectField
          label={t("calculators.transfer.route")}
          value={route}
          options={ROUTE_OPTIONS}
          isValue={isTransferRoute}
          onChange={setRoute}
        />
      </div>
      {route === "uniaToPrivate" ? (
        <p className="text-xs text-muted-foreground">
          {t("calculators.transfer.uniaFee")}
        </p>
      ) : null}
    </CalculatorCard>
  );
}
