import { Search } from "lucide-react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@lootlog/ui/components/input-group";
import { cn } from "cn";

type SearchQueryFieldProps = {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
  className?: string;
};

export function SearchQueryField({
  value,
  onChange,
  label,
  placeholder,
  className,
}: SearchQueryFieldProps) {
  return (
    <InputGroup size="lg" className={cn("min-w-48 flex-1", className)}>
      <InputGroupAddon>
        <Search aria-hidden="true" />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        placeholder={placeholder}
      />
    </InputGroup>
  );
}
