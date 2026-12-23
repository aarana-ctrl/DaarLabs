import siteCss from "@/styles/site.css?url";

/**
 * Two faces. The display one is as wide and black as the trident; the text one has an axis that
 * sharpens its corners, which is what the lightning does to a name it strikes.
 */
export const DISPLAY = '"Special Gothic Expanded One", "Arial Black", sans-serif';
export const SITE_FONT = '"Geologica", system-ui, sans-serif';
/** The big face, fetched ahead of site.css asking for it (same address there). The text face can wait
    its turn: until it lands the words are set in one that takes the same room. */
const FACE =
  "https://fonts.gstatic.com/s/specialgothicexpandedone/v2/IurO6Zxk74-YaYk1r3HOet4g75ENmBxUmOK61tA0Iu5QmJF_CBYFvA.woff2";

/** Where the site lives. Set VITE_SITE_URL when it gets its own domain. */
export const SITE_URL = (
  (import.meta.env.VITE_SITE_URL as string | undefined) ?? "https://daar-labs.vercel.app"
).replace(/\/$/, "");

/** Head tags for a page in the new design: its title, description, the face and the site's styles. */
export function siteHead({
  title,
  description,
  path,
  image = "/share.jpg",
  css = [],
  data,
}: {
  title: string;
  /** The page's address, for its canonical link and for shares. */
  path?: string;
  /** The picture a shared link shows. */
  image?: string;
  description?: string;
  css?: string[];
  /** What the page is about, for search engines (schema.org). */
  data?: Record<string, unknown>;
}) {
  const picture = SITE_URL + image;
  const meta: Record<string, string>[] = [
    { title },
    { property: "og:title", content: title },
    { property: "og:site_name", content: "DaarLabs" },
    { property: "og:image", content: picture },
    { name: "twitter:image", content: picture },
  ];
  if (path) meta.push({ property: "og:url", content: SITE_URL + path });
  if (description) {
    meta.push(
      { name: "description", content: description },
      { property: "og:description", content: description },
    );
  }
  return {
    meta,
    links: [
      {
        rel: "preload",
        as: "font",
        type: "font/woff2",
        href: FACE,
        crossOrigin: "anonymous" as const,
      },
      { rel: "stylesheet", href: siteCss },
      ...css.map((href) => ({ rel: "stylesheet", href })),
      ...(path ? [{ rel: "canonical", href: SITE_URL + path }] : []),
    ],
    scripts: data
      ? [
          {
            type: "application/ld+json",
            children: JSON.stringify({ "@context": "https://schema.org", ...data }),
          },
        ]
      : [],
  };
}
