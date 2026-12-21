import { cn } from "cn";
import {
  createContext,
  useContext,
  useState,
  type ComponentProps,
} from "react";
import { useAnimationEffects } from "@/hooks/use-animation-effects";
import { usePresence } from "./primitives/use-presence";

const CollapsibleContext = createContext<{
  open: boolean;
  toggle: () => void;
}>({ open: false, toggle: () => {} });

const Collapsible = (props: ComponentProps<"div">) => {
  const [open, setOpen] = useState(false);

  return (
    <CollapsibleContext.Provider
      // oxlint-disable-next-line react-doctor/jsx-no-constructed-context-values -- Vite React Compiler caches this object by its fields (vite.shared.ts enables compiler: true).
      value={{ open, toggle: () => setOpen(!open) }}
    >
      <div data-open={open ? "" : undefined} {...props} />
    </CollapsibleContext.Provider>
  );
};

const CollapsibleTrigger = (props: ComponentProps<"button">) => {
  const { open, toggle } = useContext(CollapsibleContext);

  return (
    <button
      type="button"
      aria-expanded={open}
      data-panel-open={open ? "" : undefined}
      {...props}
      onClick={toggle}
    />
  );
};

const CollapsibleContent = ({
  className,
  children,
  ...props
}: ComponentProps<"div">) => {
  const { open } = useContext(CollapsibleContext);
  const animationEffectsEnabled = useAnimationEffects();
  const { elementRef, ending, mounted } = usePresence<HTMLDivElement>(open);

  if (!mounted) return null;

  return (
    <div
      ref={elementRef}
      data-ending-style={ending ? "" : undefined}
      className={cn(
        "ll:overflow-hidden ll:origin-top",
        animationEffectsEnabled &&
          "ll:animate-in ll:fade-in-0 ll:zoom-in-95 ll:duration-150 ll:data-[ending-style]:animate-out ll:data-[ending-style]:fade-out-0 ll:data-[ending-style]:zoom-out-95 ll:data-[ending-style]:duration-100",
        className,
      )}
      {...props}
    >
      <div className="ll:pt-2 ll:pb-4 ll:px-3">{children}</div>
    </div>
  );
};

export { Collapsible, CollapsibleContent, CollapsibleTrigger };
