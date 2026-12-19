import { Search } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "cn";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@lootlog/ui/components/input-group";

const SearchInput = ({
  className,
  wrapperClassName,
  endAdornment,
  size,
  ref,
  ...props
}: Omit<React.ComponentProps<"input">, "size"> & {
  wrapperClassName?: string;
  endAdornment?: ReactNode;
  size?: React.ComponentProps<typeof InputGroup>["size"];
}) => {
  return (
    <InputGroup
      size={size}
      className={cn(
        "has-[>[data-align=inline-start]]:[&>input]:pl-2 rounded-lg bg-background dark:bg-background hover:border-foreground/20 hover:bg-foreground/[0.04] dark:hover:bg-foreground/[0.04]",
        wrapperClassName,
        className,
      )}
    >
      <InputGroupAddon className="pl-3">
        <Search aria-hidden="true" />
      </InputGroupAddon>
      <InputGroupInput
        {...props}
        type="search"
        ref={ref}
        className={className}
      />
      {endAdornment ? (
        <InputGroupAddon align="inline-end" className="pr-3">
          {endAdornment}
        </InputGroupAddon>
      ) : null}
    </InputGroup>
  );
};

export { SearchInput };
