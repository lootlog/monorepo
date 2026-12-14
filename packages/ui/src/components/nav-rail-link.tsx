import { mergeProps } from "@base-ui/react/merge-props";
import { useRender } from "@base-ui/react/use-render";
import { cn } from "cn";
import type { ReactNode } from "react";

type NavRailLinkProps = useRender.ComponentProps<"a"> & {
  icon: ReactNode;
  label: string;
  active?: boolean;
  badge?: ReactNode;
};

export function NavRailLink({
  icon,
  label,
  active = false,
  badge,
  render,
  className,
  ...props
}: NavRailLinkProps) {
  const link = useRender({
    defaultTagName: "a",
    render,
    props: mergeProps<"a">(
      {
        "aria-current": active ? "page" : undefined,
        className: cn(
          "relative flex w-full flex-col items-center gap-1 px-1 py-2.5 text-[0.6875rem]/tight font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset motion-reduce:transition-none [&_svg]:size-5 [&_svg]:shrink-0",
          active
            ? "bg-primary/12 text-primary"
            : "text-muted-foreground hover:bg-primary/10 hover:text-primary",
          className,
        ),
        children: (
          <>
            <span className="relative flex">
              {icon}
              {badge ? (
                <span className="absolute -top-1.5 left-3.5">{badge}</span>
              ) : null}
            </span>
            <span className="max-w-full truncate">{label}</span>
          </>
        ),
      },
      props,
    ),
  });

  return <li>{link}</li>;
}
