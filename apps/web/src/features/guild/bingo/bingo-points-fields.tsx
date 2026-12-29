import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { useId, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { BINGO_POINT_FIELDS, type BingoPoints } from "./bingo-points";

type BingoPointsFieldsProps = {
  inputFor: (field: keyof BingoPoints) => ComponentProps<typeof Input>;
};

export function BingoPointsFields({ inputFor }: BingoPointsFieldsProps) {
  const { t } = useTranslation();
  const fieldId = useId();

  return (
    <div className="@container">
      <div className="grid grid-cols-2 gap-3 @min-[36rem]:grid-cols-4">
        {BINGO_POINT_FIELDS.map((field) => {
          const id = `${fieldId}-${field}`;

          return (
            <div
              key={field}
              className="flex min-w-0 flex-col justify-end gap-2"
            >
              <Label className="leading-tight" htmlFor={id}>
                {t(`bingo.createDialog.${field}`)}
              </Label>
              <Input
                id={id}
                type="number"
                min={0}
                max={1000}
                {...inputFor(field)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
