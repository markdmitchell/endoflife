/**
 * SEO & Canonical URL Management
 *
 * Provides standardized canonical URLs, alias slug redirects,
 * and meta link helpers to prevent "Duplicate without user-selected canonical"
 * warnings in Google Search Console.
 */

export const SITE_URL = "https://endoflife.tech";

/**
 * Mapping of known duplicate or alias product slugs to their canonical slug.
 * Any request to an alias will be canonically pointed to (and 301-redirected to)
 * the primary slug.
 */
export const SLUG_CANONICAL_MAP: Record<string, string> = {
  // Microsoft aliases
  "microsoft-windows": "windows",
  "microsoft-office": "office",
  "microsoft-exchange-server": "exchange-server",
  "microsoft-visual-studio": "visual-studio",
  "microsoft-sql-server": "mssqlserver",
  "sql-server": "mssqlserver",

  // Cloud & Container engines
  gke: "google-kubernetes-engine",

  // Developer & Collaboration tools
  "jira-software": "jira",
  "joomla-joomla!": "joomla",

  // Frameworks & Libraries
  "apache-hbase-nosql": "hbase",
  "apache-solr-search": "solr",
  "opentofu-iac": "opentofu",
  "phoenix-elixir-platform": "phoenix-framework",
  "micronaut-java-framework": "micronaut",
  "netapp-data-ontap": "netapp-ontap",
};

/**
 * Resolves a given product slug to its authoritative canonical slug.
 * Also handles URL decoding and lowercasing.
 */
export function resolveCanonicalSlug(rawSlug: string): string {
  if (!rawSlug) return "";
  let clean = decodeURIComponent(rawSlug).trim().toLowerCase();

  // Strip trailing slashes or file extensions if present
  clean = clean.replace(/\/+$/, "").replace(/\.html?$/, "");

  // Check alias map
  const mapped = SLUG_CANONICAL_MAP[clean];
  if (mapped) {
    return mapped;
  }

  // Handle redundant "microsoft-" prefix for products that have a non-prefixed canonical entry
  if (clean.startsWith("microsoft-")) {
    const stripped = clean.replace(/^microsoft-/, "");
    if (
      SLUG_CANONICAL_MAP[stripped] ||
      ["windows", "office", "visual-studio", "edge"].includes(stripped)
    ) {
      return SLUG_CANONICAL_MAP[stripped] || stripped;
    }
  }

  return clean;
}

/**
 * Constructs an absolute canonical URL for any site path.
 * Strips query parameters, hashes, and trailing slashes (except root "/").
 */
export function getCanonicalUrl(path = "/"): string {
  const cleanPath = (path.split("?")[0] ?? "").split("#")[0] ?? "";
  if (!cleanPath || cleanPath === "/" || cleanPath === "") {
    return `${SITE_URL}/`;
  }
  const normalized = cleanPath.startsWith("/") ? cleanPath : `/${cleanPath}`;
  // Remove trailing slash for consistency on internal paths
  const trimmed = normalized.replace(/\/+$/, "");
  return `${SITE_URL}${trimmed}`;
}

/**
 * Generates head link tag for canonical URL.
 */
export function canonicalLink(path = "/"): { rel: "canonical"; href: string } {
  return {
    rel: "canonical",
    href: getCanonicalUrl(path),
  };
}
