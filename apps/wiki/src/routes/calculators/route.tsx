import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { readCalculatorId } from "@/components/calculators/calculator-list";
import { CalculatorNav } from "@/components/calculators/calculator-nav";
import { PortalPageHeader } from "@lootlog/ui/components/portal-page-header";
import { t } from "@/i18n/messages";
import { WikiPage } from "@/components/layout/wiki-page";

export const Route = createFileRoute("/calculators")({
  component: CalculatorsRoute,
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
    <WikiPage>
      <PortalPageHeader
        title={t("calculators.title")}
        description={t("calculators.description")}
      />
      <div className="grid items-start gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-8">
        <div className="min-w-0 lg:sticky lg:top-20">
          <CalculatorNav />
        </div>
        <Outlet />
      </div>
    </WikiPage>
  );
}
