import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // a new page starts at its top; only links within a page glide
    scrollRestorationBehavior: "instant",
    // the next page is fetched while the pointer is still on its way to the link
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
  });

  return router;
};
