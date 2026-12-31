import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/lib/query-client";
import { SocketProvider } from "@/contexts/socket-context";
import { realtimeAccessPolicyObservers } from "@/composition/feature-observers";
import { ErrorBoundary } from "react-error-boundary";
import { AppErrorBoundaryFallback } from "@/features/error-boundary/app-error-boundary-fallback";
import { AppContent } from "@/app-content";
import { disposeSoundPlayback } from "@/lib/shared-audio-playback";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LoginWindow } from "@/components/login-window";
import { useReauthenticationStore } from "@/store/reauthentication.store";
import { isExtensionClient } from "@/lib/game-client-platform";
import { authClient } from "@/lib/auth-client";
import { useActiveUserId } from "@/hooks/auth/use-active-user-id";
import type { ReactNode } from "react";

type AppView = {
  showGame: boolean;
  connectGame: boolean;
  showLogin: boolean;
};

const resolveAppView = ({
  extension,
  userId,
  activeUserId,
  sessionPending,
  sessionFailed,
  reauthRequired,
}: {
  extension: boolean;
  userId: string | null;
  activeUserId: string | null | undefined;
  sessionPending: boolean;
  sessionFailed: boolean;
  reauthRequired: boolean;
}): AppView => {
  const confirmedUserId =
    sessionPending || sessionFailed ? activeUserId : userId;

  const changingUser =
    activeUserId !== undefined && activeUserId !== confirmedUserId;

  const showGame = !changingUser && (!extension || userId !== null);

  const userscriptSignedOut =
    !extension &&
    !sessionPending &&
    userId === null &&
    (!sessionFailed || !activeUserId);

  return {
    showGame,
    connectGame: activeUserId === undefined || confirmedUserId !== null,
    showLogin: showGame && (userscriptSignedOut || reauthRequired),
  };
};

function App() {
  const session = authClient.useSession();
  const extension = isExtensionClient();
  const userId = session.data?.user.id ?? null;
  const reauthRequired = useReauthenticationStore((state) => state.required);
  const sessionFailed = Boolean(session.error);

  const activeUserId = useActiveUserId({
    userId,
    isSettled: !session.isPending && !session.isRefetching && !sessionFailed,
    discardStartup: extension && !session.isPending && userId === null,
  });

  const { showGame, connectGame, showLogin } = resolveAppView({
    extension,
    userId,
    activeUserId,
    sessionPending: session.isPending,
    sessionFailed,
    reauthRequired,
  });

  let content: ReactNode = (
    <ErrorBoundary
      FallbackComponent={AppErrorBoundaryFallback}
      onError={(error) => {
        disposeSoundPlayback();
        console.warn("[ErrorBoundary]", error);
      }}
    >
      <AppContent />
    </ErrorBoundary>
  );

  if (connectGame)
    content = (
      <SocketProvider accessPolicyObservers={realtimeAccessPolicyObservers}>
        {content}
      </SocketProvider>
    );

  if (!showGame) content = extension ? <LoginWindow /> : null;

  return (
    <TooltipProvider>
      <QueryClientProvider client={queryClient}>
        {content}
        {showLogin ? <LoginWindow /> : null}
      </QueryClientProvider>
    </TooltipProvider>
  );
}

export default App;
