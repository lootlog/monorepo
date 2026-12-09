import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import { TooltipProvider } from "@lootlog/ui/components/tooltip";
import { StatusFooter } from "@/components/status-footer";
import { StatusHeader } from "@/components/status-header";
import { StatusPageContent } from "@/components/status-page-content";

export function App() {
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
      <TooltipProvider>
        <div className="flex min-h-dvh flex-col bg-background text-foreground">
          <StatusHeader />
          <main
            id="portal-content"
            tabIndex={-1}
            className="flex-1 outline-none"
          >
            <StatusPageContent />
          </main>
          <StatusFooter />
        </div>
      </TooltipProvider>
    </QueryClientProvider>
  );
}
