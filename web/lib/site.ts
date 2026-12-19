// Where the site lives and how it describes itself to search engines and link previews.
// SITE_URL is the one place the address is set: the canonical links, sitemap, robots file
// and preview cards all follow it. The apex domain is primary; Vercel redirects www to it.

import type { Metadata } from "next";

export const SITE_URL = "https://curbmishaps.com";
export const SITE_NAME = "Curb Mishaps";
export const SITE_DESCRIPTION =
  "Every financial mishap Larry suffers over Curb Your Enthusiasm's 24 year, 12 season run, priced and set against Larry David's real net worth. A dbt semantic layer project.";

// The home page's title, shown as is (no " · Curb Mishaps" added): the show's name first, for
// fans searching it, then the site's.
export const HOME_TITLE = `Every Curb Your Enthusiasm Mishap, Priced · ${SITE_NAME}`;

// website is Rich's own site, his main address (the author URL in metadata and structured data);
// the exact URL it is served on, with www and no redirect.
export const AUTHOR = {
  name: "Rich Marafioti",
  website: "https://www.richmarafioti.com",
  linkedin: "https://www.linkedin.com/in/richmarafioti/",
  github: "https://github.com/rmarafioti",
  email: "richmarafioti@gmail.com",
};
// The author's profiles elsewhere, for structured data's sameAs, so search engines connect them.
export const AUTHOR_SAME_AS = [AUTHOR.website, AUTHOR.linkedin, AUTHOR.github];

// Generated images (favicon, preview card) can't read CSS variables, so these repeat the
// tokens at the top of app/globals.css. Keep them in step.
export const BRAND = {
  navy: "#0b1f33",     // --page
  surface: "#13283c",  // --surface
  yellow: "#f5c400",   // --heading
  ink: "#eef5fa",      // --ink
  inkSecondary: "#b7c9d8", // --ink-secondary
};

/** The preview card drawn by app/opengraph-image.tsx */
export const OG_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: `${SITE_NAME}, every financial mishap Larry suffers over Curb Your Enthusiasm's 24 year, 12 season run, priced`,
};

/**
 * A page's metadata: its title (the layout adds " · Curb Mishaps"; { absolute } is shown as is,
 * the home page's), description, canonical address, and the same title and description for link
 * previews. A page that sets its own openGraph loses the card Next adds from
 * app/opengraph-image.tsx, so it's named here.
 */
export function pageMetadata(path: string, title: string | { absolute: string }, description: string): Metadata {
  const fullTitle = typeof title === "string" ? `${title} · ${SITE_NAME}` : title.absolute;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      url: path,
      title: fullTitle,
      description,
      images: [OG_IMAGE],
    },
    twitter: { card: "summary_large_image", title: fullTitle, description, images: [OG_IMAGE] },
  };
}
