import { HOME_DESCRIPTION } from "./content";

/**
 * Describes Meridian to search engines (https://schema.org/WebApplication). Only what is true today:
 * no ratings or prices. `<` is escaped so no text in it could end the script tag it sits in.
 */
export function structuredData(siteUrl: string | undefined): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Meridian",
    description: HOME_DESCRIPTION,
    applicationCategory: "LifestyleApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript",
    ...(siteUrl ? { url: siteUrl } : {}),
  }).replaceAll("<", "\\u003c");
}
