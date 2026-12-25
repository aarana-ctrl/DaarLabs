import {
  Outlet,
  createRootRoute,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

// Side-effect import: routes the stylesheet through the module graph so Vite
// injects the *compiled* Tailwind output. The `?url` link below alone is
// fragile — the raw file can be served straight off disk, which leaves
// @theme/@utility unprocessed and the app unstyled.
import "../styles.css";
import appCss from "../styles.css?url";
import { Lost } from "../components/site/Lost";
import { DESCRIPTION } from "../components/site/studio";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return <Lost title="Nothing here" line="That page doesn’t exist, or it has moved." />;
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  return (
    <Lost
      title="This didn’t load"
      line="Something went wrong on our end. Try again, or head home."
      retry={() => {
        router.invalidate();
        reset();
      }}
    />
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "DaarLabs" },
      {
        name: "description",
        content: DESCRIPTION,
      },
      { name: "author", content: "DaarLabs" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    // Poster.tsx marks it while the first page arrives
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  // Required: nested routes render here. Removing <Outlet /> breaks all child routes.
  return <Outlet />;
}
