import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import tailwindcss from "@tailwindcss/vite";
import { loadEnv } from "vite";

// Vite only exposes VITE_-prefixed vars, and only to the client. Server code
// (the contact-form handler) reads process.env, which in dev does NOT contain
// anything from .env — so load the file and forward the server-only keys.
// In production these come from the host's real environment (e.g. Vercel).
const fileEnv = loadEnv(process.env.NODE_ENV ?? "development", process.cwd(), "");
for (const key of ["RESEND_API_KEY", "CONTACT_FROM"]) {
  if (!process.env[key] && fileEnv[key]) process.env[key] = fileEnv[key];
}

export default defineConfig({
  // Tailwind is passed explicitly so the CSS pipeline never depends on the
  // wrapper's internal plugin order. Without this the dev server serves
  // src/styles.css raw (uncompiled @theme/@utility) and the app renders unstyled.
  plugins: [
    tailwindcss(),
    {
      // The dev server answers the same address with a stylesheet or with a script, and a browser that
      // kept one from an earlier start would lay new pages out with old styles. So it keeps none.
      name: "fresh-styles",
      apply: "serve",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (/\.css(\?|$)/.test(req.url ?? "")) {
            const set = res.setHeader.bind(res);
            res.setHeader = (name, value) =>
              set(name, name.toLowerCase() === "cache-control" ? "no-store" : value);
          }
          next();
        });
      },
    },
  ],
  vite: {
    server: {
      port: 8080,
      host: true,
      // so the first visit after a start doesn't wait for these to be compiled
      warmup: { clientFiles: ["./src/routes/*.tsx", "./src/components/three/*.ts"] },
    },
  },
});
