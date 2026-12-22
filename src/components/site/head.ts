import siteCss from "@/styles/site.css?url";

/**
 * Two faces. The display one is as wide and black as the trident; the text one has an axis that
 * sharpens its corners, which is what the lightning does to a name it strikes.
 */
export const DISPLAY = '"Special Gothic Expanded One", "Arial Black", sans-serif';
export const SITE_FONT = '"Geologica", system-ui, sans-serif';
export const FONTS =
  "https://fonts.googleapis.com/css2?family=Geologica:wght,CRSV,SHRP@100..900,0,0..100&family=Special+Gothic+Expanded+One&display=swap";

/** Head tags for a page in the new design: its title, description, the face and the site's styles. */
export function siteHead({
  title,
  description,
  css = [],
  fonts = [],
}: {
  title: string;
  description?: string;
  css?: string[];
  /** Extra font stylesheets, for a page with a display face of its own. */
  fonts?: string[];
}) {
  const meta: Record<string, string>[] = [{ title }, { property: "og:title", content: title }];
  if (description) {
    meta.push(
      { name: "description", content: description },
      { property: "og:description", content: description },
    );
  }
  return {
    meta,
    links: [
      { rel: "stylesheet", href: FONTS },
      ...fonts.map((href) => ({ rel: "stylesheet", href })),
      { rel: "stylesheet", href: siteCss },
      ...css.map((href) => ({ rel: "stylesheet", href })),
    ],
  };
}
