import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import {
  createContext,
  useContext,
  type ReactNode,
  type PropsWithChildren,
} from "react";
import { parseSearch, stringifySearch } from "@/lib/router/search-string";

export const createGuildTestRouter = (
  content: ReactNode,
  initialEntry = "/guild-1",
) => {
  const root = createRootRoute();

  const guild = createRoute({
    getParentRoute: () => root,
    path: "$guildId",
    component: () => content,
  });

  return createRouter({
    routeTree: root.addChildren([guild]),
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
    parseSearch,
    stringifySearch,
    defaultPendingMinMs: 0,
  });
};

export const createGuildTestWrapper = async (initialEntry = "/guild-1") => {
  const TestContent = createContext<ReactNode>(null);

  function Content() {
    return useContext(TestContent);
  }

  const router = createGuildTestRouter(<Content />, initialEntry);
  await router.load();

  return function GuildTestWrapper({ children }: PropsWithChildren) {
    return (
      <TestContent.Provider value={children}>
        <RouterProvider router={router} />
      </TestContent.Provider>
    );
  };
};
