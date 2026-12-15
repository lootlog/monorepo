import { useDiscordSignIn } from "@lootlog/client/auth-session";
import { useWikiContext } from "@/contexts/wiki-context";

export const useWikiSignIn = () => {
  const { config, authClient } = useWikiContext();
  const signIn = useDiscordSignIn(authClient);

  return {
    isPending: signIn.isPending,
    hasError: signIn.hasError,
    start: () =>
      void signIn.signIn({
        callbackURL: window.location.href,
        webOrigin: config.webAppUrl,
      }),
  };
};
