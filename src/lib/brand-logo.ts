/**
 * Brand & Software Logo Resolution Service
 * Supports Logo.dev CDN with fallback to Simple Icons and deterministic monogram avatars.
 */

export interface BrandLogoOptions {
  name: string;
  slug?: string;
  homepageUrl?: string | null;
  vendor?: string | null;
  size?: number;
}

export interface BrandLogoDescriptor {
  primaryUrl: string | null;
  fallbackUrl: string | null;
  monogram: string;
  monogramColor: { bg: string; text: string; border: string };
  domain: string | null;
}

export function extractDomainFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
    return parsed.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
}

export const KNOWN_PRODUCT_DOMAINS: Record<string, string> = {
  python: "python.org",
  ubuntu: "ubuntu.com",
  debian: "debian.org",
  nodejs: "nodejs.org",
  node: "nodejs.org",
  postgresql: "postgresql.org",
  postgres: "postgresql.org",
  mysql: "mysql.com",
  redis: "redis.io",
  docker: "docker.com",
  kubernetes: "kubernetes.io",
  linux: "kernel.org",
  alpine: "alpinelinux.org",
  "alpine-linux": "alpinelinux.org",
  oracle: "oracle.com",
  "oracle-database": "oracle.com",
  "oracle-jdk": "oracle.com",
  temurin: "adoptium.net",
  corretto: "aws.amazon.com",
  zulu: "azul.com",
  chainguard: "chainguard.dev",
  nginx: "nginx.org",
  apache: "apache.org",
  "apache-http-server": "apache.org",
  php: "php.net",
  go: "go.dev",
  golang: "go.dev",
  rust: "rust-lang.org",
  windows: "microsoft.com",
  "windows-server": "microsoft.com",
  dotnet: "microsoft.com",
  ".net": "microsoft.com",
  csharp: "microsoft.com",
  redhat: "redhat.com",
  rhel: "redhat.com",
  centos: "centos.org",
  rocky: "rockylinux.org",
  "rocky-linux": "rockylinux.org",
  almalinux: "almalinux.org",
  "amazon-linux": "aws.amazon.com",
  aws: "aws.amazon.com",
  azure: "microsoft.com",
  gcp: "cloud.google.com",
  cisco: "cisco.com",
  vmware: "vmware.com",
  hashicorp: "hashicorp.com",
  terraform: "terraform.io",
  mongodb: "mongodb.com",
  mariadb: "mariadb.org",
  sqlite: "sqlite.org",
  cloudflare: "cloudflare.com",
  gitlab: "gitlab.com",
  github: "github.com",
  grafana: "grafana.com",
  prometheus: "prometheus.io",
  ansible: "ansible.com",
  jenkins: "jenkins.io",
  kafka: "kafka.apache.org",
  spark: "spark.apache.org",
  spring: "spring.io",
  ruby: "ruby-lang.org",
  rails: "rubyonrails.org",
};

export const KNOWN_SIMPLE_ICONS: Record<string, string> = {
  python: "python",
  ubuntu: "ubuntu",
  debian: "debian",
  nodejs: "nodedotjs",
  node: "nodedotjs",
  postgresql: "postgresql",
  postgres: "postgresql",
  mysql: "mysql",
  redis: "redis",
  docker: "docker",
  kubernetes: "kubernetes",
  linux: "linux",
  alpine: "alpinelinux",
  "alpine-linux": "alpinelinux",
  oracle: "oracle",
  temurin: "eclipseadoptium",
  nginx: "nginx",
  apache: "apache",
  "apache-http-server": "apache",
  php: "php",
  go: "go",
  golang: "go",
  rust: "rust",
  windows: "windows",
  "windows-server": "windows",
  dotnet: "dotnet",
  ".net": "dotnet",
  csharp: "csharp",
  redhat: "redhat",
  rhel: "redhat",
  centos: "centos",
  rocky: "rockylinux",
  "rocky-linux": "rockylinux",
  almalinux: "almalinux",
  "amazon-linux": "amazon",
  aws: "amazonwebservices",
  cisco: "cisco",
  vmware: "vmware",
  hashicorp: "hashicorp",
  terraform: "terraform",
  mongodb: "mongodb",
  mariadb: "mariadb",
  sqlite: "sqlite",
  cloudflare: "cloudflare",
  gitlab: "gitlab",
  github: "github",
  grafana: "grafana",
  prometheus: "prometheus",
  ansible: "ansible",
  jenkins: "jenkins",
  kafka: "apachekafka",
  spark: "apachespark",
  spring: "spring",
  ruby: "ruby",
  rails: "rubyonrails",
};

const MONOGRAM_PALETTE = [
  { bg: "#eff6ff", text: "#1d4ed8", border: "#93c5fd" }, // Blue
  { bg: "#ecfdf5", text: "#047857", border: "#6ee7b7" }, // Emerald
  { bg: "#f5f3ff", text: "#6d28d9", border: "#c4b5fd" }, // Purple
  { bg: "#fff7ed", text: "#c2410c", border: "#fdba74" }, // Orange
  { bg: "#f0fdfa", text: "#0f766e", border: "#5eead4" }, // Teal
  { bg: "#fdf2f8", text: "#be185d", border: "#f472b6" }, // Pink
  { bg: "#f8fafc", text: "#334155", border: "#cbd5e1" }, // Slate
  { bg: "#fefce8", text: "#a16207", border: "#fde047" }, // Amber
];

/**
 * Generate a consistent, aesthetic color palette for monogram fallback
 */
export function getMonogramColor(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  const index = Math.abs(hash) % MONOGRAM_PALETTE.length;
  return MONOGRAM_PALETTE[index]!;
}

/**
 * Extract 1 or 2 letter monogram from product or vendor name
 */
export function getMonogram(name: string): string {
  const cleaned = name.replace(/[^a-zA-Z0-9\s]/g, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase() || "SW";
}

/**
 * Get logo candidate URLs for a software product or company
 */
export function getBrandLogoDescriptor(options: BrandLogoOptions): BrandLogoDescriptor {
  const { name, slug, homepageUrl, vendor, size = 32 } = options;

  const keySlug = (slug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-")).trim();

  // 1. Resolve domain
  let domain = extractDomainFromUrl(homepageUrl);
  if (!domain && KNOWN_PRODUCT_DOMAINS[keySlug]) {
    domain = KNOWN_PRODUCT_DOMAINS[keySlug]!;
  }
  if (!domain && vendor) {
    const vendorSlug = vendor.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    if (KNOWN_PRODUCT_DOMAINS[vendorSlug]) {
      domain = KNOWN_PRODUCT_DOMAINS[vendorSlug]!;
    }
  }

  // 2. Resolve SimpleIcons slug
  const simpleIconSlug = KNOWN_SIMPLE_ICONS[keySlug] || null;

  // 3. Logo.dev public API token
  let logoDevToken = "";
  try {
    if (typeof import.meta !== "undefined" && import.meta.env?.["VITE_LOGODEV_PUBLIC_KEY"]) {
      logoDevToken = String(import.meta.env["VITE_LOGODEV_PUBLIC_KEY"]);
    }
  } catch {
    // ignore
  }

  const monogram = getMonogram(name);
  const monogramColor = getMonogramColor(name);

  // If Logo.dev API token is configured, use Logo.dev CDN with SimpleIcons as fallback
  if (logoDevToken && domain) {
    const logoDevUrl = `https://img.logo.dev/${domain}?token=${logoDevToken}&size=${size * 2}&format=png&theme=auto&fallback=404`;
    const fallbackUrl = simpleIconSlug ? `https://cdn.simpleicons.org/${simpleIconSlug}` : null;
    return {
      primaryUrl: logoDevUrl,
      fallbackUrl,
      monogram,
      monogramColor,
      domain,
    };
  }

  // If no Logo.dev token, use SimpleIcons as primary with fallback to Logo.dev / monogram
  if (simpleIconSlug) {
    const simpleIconsUrl = `https://cdn.simpleicons.org/${simpleIconSlug}`;
    const fallbackUrl = domain
      ? `https://img.logo.dev/${domain}?size=${size * 2}&format=png&fallback=monogram`
      : null;
    return {
      primaryUrl: simpleIconsUrl,
      fallbackUrl,
      monogram,
      monogramColor,
      domain,
    };
  }

  // Otherwise try domain via Logo.dev
  if (domain) {
    return {
      primaryUrl: `https://img.logo.dev/${domain}?size=${size * 2}&format=png&fallback=monogram`,
      fallbackUrl: null,
      monogram,
      monogramColor,
      domain,
    };
  }

  return {
    primaryUrl: null,
    fallbackUrl: null,
    monogram,
    monogramColor,
    domain: null,
  };
}
