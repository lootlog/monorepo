import { usePrefersReducedMotion } from "@lootlog/ui/hooks/use-prefers-reduced-motion";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
} from "@tanstack/react-router";
import { lazy, Suspense, useEffect } from "react";
import { GlobalContextProvider } from "@/contexts/global-provider";
import { useWorkspaceLayout } from "@/themes/use-workspace-layout";
import { ThemeProvider } from "@/contexts/theme-provider";
import type { RouterContext } from "@/App";
import { DocumentTitleUpdater } from "@/components/router/document-title-updater";
import { RootRouteError } from "@/components/router/root-route-error";
import { RootRouteNotFound } from "@/components/router/root-route-not-found";
import { resolveAppNavigation } from "@/navigation/app-navigation";
import { ThemeRootEffects, ThemeDecorationsProvider } from "@/themes/adapters";
import { Toaster } from "@lootlog/ui/components/sonner";
import { TooltipProvider } from "@lootlog/ui/components/tooltip";
import { useTranslation } from "react-i18next";

import "../styles.css";
import "@lootlog/ui/themes/muted.css";
import "@lootlog/ui/themes/backgrounds.css";
import "@lootlog/ui/scrollbars.css";
import "../scrollbars.css";
import "@lootlog/ui/page-scroll.css";
import "@/i18n/config";

const ReactQueryDevtools = lazy(() =>
  import("@tanstack/react-query-devtools").then((module) => ({
    default: module.ReactQueryDevtools,
  })),
);

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const layout = useWorkspaceLayout();
  const prefersReducedMotion = usePrefersReducedMotion();
  const { t } = useTranslation();

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- marks the document root ready so theme transitions start after the first paint
  useEffect(() => {
    document.documentElement.classList.add("theme-ready");
  }, []);

  return (
    <>
      <HeadContent />
      <DocumentTitleUpdater queryClient={queryClient} />
      <QueryClientProvider client={queryClient}>
        <ThemeProvider layout={layout}>
          <ThemeDecorationsProvider>
            <GlobalContextProvider>
              <TooltipProvider delay={100}>
                <Outlet />
              </TooltipProvider>
              <Toaster
                offset={{ bottom: "calc(var(--tab-bar-offset, 0px) + 24px)" }}
                mobileOffset={{
                  bottom: "calc(var(--tab-bar-offset, 0px) + 16px)",
                }}
                toastOptions={{ closeButtonAriaLabel: t("common.close") }}
              />
              {!prefersReducedMotion && <ThemeRootEffects />}
              {import.meta.env.DEV ? (
                <Suspense fallback={null}>
                  <ReactQueryDevtools initialIsOpen={false} />
                </Suspense>
              ) : null}
            </GlobalContextProvider>
          </ThemeDecorationsProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </>
  );
}

export const Route = createRootRouteWithContext<RouterContext>()({
  head: ({ matches }) => ({
    meta: [{ title: resolveAppNavigation({ matches }).documentTitle }],
  }),
  component: RootComponent,
  errorComponent: RootRouteError,
  notFoundComponent: RootRouteNotFound,
});
