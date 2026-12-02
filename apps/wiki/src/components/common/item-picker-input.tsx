import { CommandInput } from "@lootlog/ui/components/command";
import { Spinner } from "@lootlog/ui/components/spinner";

type ItemPickerInputProps = {
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  isRefreshing: boolean;
};

export function ItemPickerInput({
  value,
  onValueChange,
  placeholder,
  isRefreshing,
}: ItemPickerInputProps) {
  return (
    <div className="relative">
      <CommandInput
        value={value}
        onValueChange={onValueChange}
        placeholder={placeholder}
        className="pr-12 text-base"
      />
      {isRefreshing ? (
        <Spinner className="absolute top-1/2 right-12 size-4 -translate-y-1/2 text-muted-foreground" />
      ) : null}
    </div>
  );
}
