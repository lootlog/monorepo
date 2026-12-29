import { useId } from "react";
import { Controller, type Control } from "react-hook-form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import { EVENT_SCORING_NUMERIC_OPERATORS } from "@lootlog/domain/scoring";
import { OPERATOR_SYMBOLS } from "../../utils/scoring-rule-labels";
import { ScoringField } from "./scoring-field";
import type { ScoringRulesFormValues } from "./scoring-rules-editor";

interface ScoringOperatorSelectProps {
  control: Control<ScoringRulesFormValues>;
  name: `scoringRules.rules.${number}.conditions.${number}.operator`;
  label: string;
}

export const ScoringOperatorSelect = ({
  control,
  name,
  label,
}: ScoringOperatorSelectProps) => {
  const id = useId();

  return (
    <ScoringField label={label} htmlFor={id}>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          <Select
            value={field.value}
            onValueChange={field.onChange}
            items={EVENT_SCORING_NUMERIC_OPERATORS.map((operator) => ({
              value: operator,
              label: <>{OPERATOR_SYMBOLS[operator]}</>,
            }))}
          >
            <SelectTrigger id={id} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EVENT_SCORING_NUMERIC_OPERATORS.map((operator) => (
                <SelectItem key={operator} value={operator}>
                  {OPERATOR_SYMBOLS[operator]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
    </ScoringField>
  );
};
