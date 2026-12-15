import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { t } from "@/i18n/messages";
import { CALCULATOR_GROUPS } from "@/components/calculators/calculator-list";
import { OVERLINE_CLASS } from "@lootlog/ui/lib/overline";

const revealCurrentCalculator = (scroller: HTMLDivElement | null) => {
  const current = scroller?.querySelector('[aria-current="page"]');

  if (!scroller || !current) return;

  const offset =
    current.getBoundingClientRect().left -
    scroller.getBoundingClientRect().left;

  scroller.scrollLeft += offset - scroller.clientWidth / 4;
};

export function CalculatorNav() {
  return (
    <nav aria-label={t("calculators.contents")}>
      <div
        ref={revealCurrentCalculator}
        className="-mx-3 flex gap-6 overflow-x-auto px-3 pb-1 [scrollbar-width:none] sm:-mx-4 sm:px-4 lg:mx-0 lg:flex-col lg:gap-5 lg:overflow-visible lg:px-0"
      >
        {CALCULATOR_GROUPS.map(({ titleKey, calculators }) => (
          <section key={titleKey} className="flex shrink-0 flex-col gap-1.5">
            <h2 className={cn("px-2", OVERLINE_CLASS)}>{t(titleKey)}</h2>
            <ul className="flex gap-1 lg:flex-col">
              {calculators.map(({ id, titleKey: labelKey, icon: Icon }) => (
                <li key={id}>
                  <Link
                    to="/calculators/$calculator"
                    params={{ calculator: id }}
                    resetScroll={false}
                    className="flex min-h-9 items-center gap-2.5 rounded-md px-2 py-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors duration-150 not-aria-[current=page]:hover:bg-accent/50 not-aria-[current=page]:hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none lg:whitespace-normal aria-[current=page]:bg-primary/12 aria-[current=page]:font-semibold aria-[current=page]:text-primary"
                  >
                    <Icon aria-hidden="true" className="size-4 shrink-0" />
                    {t(labelKey)}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </nav>
  );
}
