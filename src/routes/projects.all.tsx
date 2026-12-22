import { createFileRoute, redirect } from "@tanstack/react-router";

/** The list is part of the work page now; old links to it still land there. */
export const Route = createFileRoute("/projects/all")({
  beforeLoad: () => {
    throw redirect({ to: "/projects", hash: "list", statusCode: 301 });
  },
});
