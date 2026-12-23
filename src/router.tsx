import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const router = createRouter({
    routeTree,
    scrollRestoration: true,
    // a new page starts at its top; only links within a page glide
    scrollRestorationBehavior: "instant",
    // the next page is fetched while the pointer is still on its way to the link
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
  });

  return router;
};
