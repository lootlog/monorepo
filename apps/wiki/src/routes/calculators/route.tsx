import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { readCalculatorId } from "@/components/calculators/calculator-list";
import { CalculatorNav } from "@/components/calculators/calculator-nav";
import { t } from "@/i18n/messages";
import { BROWSER_LAYOUT } from "@/components/layout/wiki-layout-options";

export const Route = createFileRoute("/calculators")({
  component: CalculatorsRoute,
  staticData: { wikiLayout: BROWSER_LAYOUT },
});

function CalculatorsRoute() {
  const navigate = useNavigate();

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- moves the router to the calculator an old #anchor link names, since the server never sees the fragment
  useEffect(() => {
    const anchor = readCalculatorId(
      decodeURIComponent(window.location.hash.slice(1)),
    );

    if (anchor) {
      void navigate({
        to: "/calculators/$calculator",
        params: { calculator: anchor },
        hash: "",
        replace: true,
      });
    }
  }, [navigate]);

  return (
    <div className="-mx-4 grid items-start md:-mx-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <h1 className="sr-only">{t("calculators.title")}</h1>
      <div className="min-w-0 border-b border-border px-3 py-4 sm:px-4 lg:sticky lg:top-(--page-sticky-top) lg:h-[calc(100dvh-var(--page-sticky-top)-var(--wiki-dock-height,0rem))] lg:overflow-y-auto lg:border-r lg:border-b-0 lg:[scrollbar-width:thin]">
        <CalculatorNav />
      </div>
      <Outlet />
    </div>
  );
}
