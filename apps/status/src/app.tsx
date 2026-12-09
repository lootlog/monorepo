import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SkipLink } from "@lootlog/ui/components/skip-link";
import { StatusFooter } from "@/components/status-footer";
import { StatusHeader } from "@/components/status-header";
import { StatusPageContent } from "@/components/status-page-content";

const STATUS_CONTENT_ID = "status-content";

export function App() {
  const { t } = useTranslation();

  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: false,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <SkipLink target={STATUS_CONTENT_ID}>
          {t("status.skipToContent")}
        </SkipLink>
        <StatusHeader />
        <main
          id={STATUS_CONTENT_ID}
          tabIndex={-1}
          className="flex-1 outline-none"
        >
          <StatusPageContent />
        </main>
        <StatusFooter />
      </div>
    </QueryClientProvider>
  );
}
