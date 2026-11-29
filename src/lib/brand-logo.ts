/**
 * Brand & Software Logo Resolution Service
 *
 * Multi-tier logo intelligence supporting:
 *   1. Logo.dev Domain & Brand-Name CDN (when `VITE_LOGODEV_PUBLIC_KEY` is configured)
 *   2. Simple Icons vector SVG CDN (zero-config open-source tech & vendor marks)
 *   3. GitHub Organization Avatars (when `homepageUrl` points to a GitHub repository)
 *   4. High-DPI Root-Domain Favicon CDN (Google S2 / DuckDuckGo `ip3` for corporate domains)
 *   5. Deterministic brand-seeded monogram pill avatars
 */

export interface BrandLogoOptions {
  name: string;
  slug?: string;
  homepageUrl?: string | null;
  vendor?: string | null;
  size?: number;
  logoDevToken?: string;
}

export interface BrandLogoDescriptor {
  urls: string[];
  primaryUrl: string | null;
  fallbackUrl: string | null;
  monogram: string;
  monogramColor: { bg: string; text: string; border: string };
  domain: string | null;
}

const DOCS_SUBDOMAIN_PREFIX =
  /^(www|docs|doc|dev|developer|developers|devguide|wiki|support|help|kb|download|downloads|archive|ftp|portal|community|blog|code|git|hg|svn)\./i;

const PRESERVED_CLOUD_HOSTS = new Set([
  "aws.amazon.com",
  "cloud.google.com",
  "firebase.google.com",
  "azure.microsoft.com",
  "code.visualstudio.com",
]);

/**
 * Extracts a clean corporate/project hostname from a URL, stripping generic
 * documentation/mirror subdomains (`docs.python.org` -> `python.org`) while
 * preserving meaningful cloud product hosts (`cloud.google.com`, `aws.amazon.com`).
 */
export function extractDomainFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
    const host = parsed.hostname.replace(/^www\./i, "").toLowerCase();
    if (!host || !host.includes(".")) return null;
    if (PRESERVED_CLOUD_HOSTS.has(host)) return host;

    // Do not treat generic code/registry aggregators as the brand's own domain
    if (
      host === "github.com" ||
      host === "gitlab.com" ||
      host === "bitbucket.org" ||
      host === "sourceforge.net" ||
      host === "npmjs.com" ||
      host === "pypi.org" ||
      host === "endoflife.date" ||
      host === "en.wikipedia.org" ||
      host.endsWith(".wikipedia.org")
    ) {
      return null;
    }

    const stripped = host.replace(DOCS_SUBDOMAIN_PREFIX, "");
    const parts = stripped.split(".");
    // Collapse deeper project subdomains like `kafka.apache.org` -> `apache.org` only if >2 parts and not `.co.uk` etc.
    if (parts.length >= 3) {
      const lastTwo = parts.slice(-2).join(".");
      const secondLevel = parts[parts.length - 2]!;
      if (secondLevel.length > 3 && !["github", "gitlab", "apache"].includes(secondLevel)) {
        return lastTwo;
      }
    }
    return stripped;
  } catch {
    return null;
  }
}

/**
 * Extracts a GitHub organization/owner avatar URL when a homepage URL points
 * to `https://github.com/<owner>/<repo>`.
 */
export function extractGitHubOwnerAvatar(
  url: string | null | undefined,
  size = 128,
): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim().startsWith("http") ? url.trim() : `https://${url.trim()}`);
    if (parsed.hostname.replace(/^www\./i, "").toLowerCase() !== "github.com") return null;
    const segs = parsed.pathname.split("/").filter(Boolean);
    const owner = segs[0];
    if (!owner || ["orgs", "topics", "marketplace", "features", "settings"].includes(owner)) {
      return null;
    }
    return `https://github.com/${encodeURIComponent(owner)}.png?size=${Math.max(64, size)}`;
  } catch {
    return null;
  }
}

/**
 * Comprehensive Product, Vendor & Prefix -> Canonical Domain Registry.
 * Covers the top enterprise, open-source, cloud, hardware, and DevOps vendors
 * across the 4,100+ product catalog.
 */
export const KNOWN_PRODUCT_DOMAINS: Record<string, string> = {
  // Languages & Runtimes
  python: "python.org",
  cpython: "python.org",
  nodejs: "nodejs.org",
  node: "nodejs.org",
  "node-js": "nodejs.org",
  deno: "deno.com",
  bun: "bun.sh",
  go: "go.dev",
  golang: "go.dev",
  rust: "rust-lang.org",
  php: "php.net",
  ruby: "ruby-lang.org",
  perl: "perl.org",
  lua: "lua.org",
  julia: "julialang.org",
  elixir: "elixir-lang.org",
  erlang: "erlang.org",
  scala: "scala-lang.org",
  kotlin: "kotlinlang.org",
  groovy: "groovy-lang.org",
  clojure: "clojure.org",
  haskell: "haskell.org",
  zig: "ziglang.org",
  dart: "dart.dev",
  swift: "swift.org",
  r: "r-project.org",
  typescript: "typescriptlang.org",

  // Java & OpenJDK Distributions
  java: "oracle.com",
  openjdk: "openjdk.org",
  temurin: "adoptium.net",
  "eclipse-temurin": "adoptium.net",
  adoptium: "adoptium.net",
  corretto: "aws.amazon.com",
  "amazon-corretto": "aws.amazon.com",
  zulu: "azul.com",
  azul: "azul.com",
  graalvm: "graalvm.org",
  liberica: "bell-sw.com",
  sapmachine: "sap.com",
  semeru: "ibm.com",

  // Linux, BSD & Operating Systems
  linux: "kernel.org",
  "linux-kernel": "kernel.org",
  ubuntu: "ubuntu.com",
  canonical: "canonical.com",
  debian: "debian.org",
  alpine: "alpinelinux.org",
  "alpine-linux": "alpinelinux.org",
  redhat: "redhat.com",
  rhel: "redhat.com",
  centos: "centos.org",
  fedora: "fedoraproject.org",
  rocky: "rockylinux.org",
  "rocky-linux": "rockylinux.org",
  almalinux: "almalinux.org",
  suse: "suse.com",
  sles: "suse.com",
  opensuse: "opensuse.org",
  gentoo: "gentoo.org",
  arch: "archlinux.org",
  archlinux: "archlinux.org",
  manjaro: "manjaro.org",
  kali: "kali.org",
  nixos: "nixos.org",
  linuxmint: "linuxmint.com",
  slackware: "slackware.com",
  mageia: "mageia.org",
  mandrakesoft: "mandriva.com",
  freebsd: "freebsd.org",
  openbsd: "openbsd.org",
  netbsd: "netbsd.org",
  chainguard: "chainguard.dev",
  flatcar: "flatcar.org",
  coreos: "fedoraproject.org",
  talos: "siderolabs.com",

  // Microsoft Ecosystem
  microsoft: "microsoft.com",
  windows: "microsoft.com",
  "windows-server": "microsoft.com",
  dotnet: "microsoft.com",
  ".net": "microsoft.com",
  csharp: "microsoft.com",
  "sql-server": "microsoft.com",
  mssqlserver: "microsoft.com",
  azure: "azure.microsoft.com",
  office: "microsoft.com",
  exchange: "microsoft.com",
  "exchange-server": "microsoft.com",
  sharepoint: "microsoft.com",
  powershell: "microsoft.com",
  "visual-studio": "microsoft.com",
  vscode: "code.visualstudio.com",
  iis: "microsoft.com",

  // Top Enterprise Vendors (Hardware, Networking, Security, ERP)
  cisco: "cisco.com",
  meraki: "meraki.com",
  webex: "webex.com",
  splunk: "splunk.com",
  ibm: "ibm.com",
  websphere: "ibm.com",
  db2: "ibm.com",
  hp: "hp.com",
  hpe: "hpe.com",
  compaq: "hp.com",
  aruba: "arubanetworks.com",
  oracle: "oracle.com",
  "oracle-database": "oracle.com",
  "oracle-jdk": "oracle.com",
  sun: "oracle.com",
  solaris: "oracle.com",
  virtualbox: "virtualbox.org",
  bea: "oracle.com",
  symantec: "broadcom.com",
  broadcom: "broadcom.com",
  vmware: "vmware.com",
  vsphere: "vmware.com",
  esxi: "vmware.com",
  tanzu: "vmware.com",
  bluecoat: "broadcom.com",
  altiris: "broadcom.com",
  apple: "apple.com",
  macos: "apple.com",
  ios: "apple.com",
  ipados: "apple.com",
  safari: "apple.com",
  xcode: "apple.com",
  gnu: "gnu.org",
  gcc: "gnu.org",
  glibc: "gnu.org",
  bash: "gnu.org",
  emacs: "gnu.org",
  gimp: "gimp.org",
  novell: "opentext.com",
  microfocus: "opentext.com",
  opentext: "opentext.com",
  hummingbird: "opentext.com",
  adobe: "adobe.com",
  macromedia: "adobe.com",
  magento: "adobe.com",
  coldfusion: "adobe.com",
  acrobat: "adobe.com",
  avaya: "avaya.com",
  nortel: "nokia.com",
  nokia: "nokia.com",
  lucent: "nokia.com",
  mcafee: "mcafee.com",
  trellix: "trellix.com",
  citrix: "citrix.com",
  netscaler: "netscaler.com",
  xenserver: "xenserver.com",
  autodesk: "autodesk.com",
  intel: "intel.com",
  amd: "amd.com",
  xilinx: "amd.com",
  nvidia: "nvidia.com",
  checkpoint: "checkpoint.com",
  juniper: "juniper.net",
  fortinet: "fortinet.com",
  fortios: "fortinet.com",
  fortigate: "fortinet.com",
  paloalto: "paloaltonetworks.com",
  paloaltonetworks: "paloaltonetworks.com",
  "pan-os": "paloaltonetworks.com",
  f5: "f5.com",
  "big-ip": "f5.com",
  dell: "dell.com",
  emc: "dell.com",
  sgi: "hpe.com",
  ipswitch: "progress.com",
  progress: "progress.com",
  chef: "chef.io",
  puppet: "puppet.com",
  sap: "sap.com",
  sybase: "sap.com",
  businessobjects: "sap.com",
  canon: "canon.com",
  mozilla: "mozilla.org",
  firefox: "mozilla.org",
  thunderbird: "thunderbird.net",
  pgp: "broadcom.com",
  ssh: "ssh.com",
  openssh: "openssh.com",
  esri: "esri.com",
  rsa: "rsa.com",
  zonelabs: "checkpoint.com",
  logitech: "logitech.com",
  sendmail: "proofpoint.com",
  veritas: "veritas.com",
  yahoo: "yahoo.com",
  samsung: "samsung.com",
  sony: "sony.com",
  lg: "lg.com",
  lenovo: "lenovo.com",
  asus: "asus.com",
  acer: "acer.com",
  huawei: "huawei.com",
  xiaomi: "mi.com",
  motorola: "motorola.com",
  oneplus: "oneplus.com",
  "3com": "hpe.com",
  bmc: "bmc.com",
  isc: "isc.org",
  corel: "corel.com",
  nec: "nec.com",
  netapp: "netapp.com",
  synology: "synology.com",
  qnap: "qnap.com",
  ubiquiti: "ui.com",
  mikrotik: "mikrotik.com",
  netgear: "netgear.com",
  tplink: "tp-link.com",
  "tp-link": "tp-link.com",
  dlink: "dlink.com",
  iss: "ibm.com",
  netscape: "mozilla.org",
  nero: "nero.com",
  veeam: "veeam.com",
  alcatel: "alcatel-lucent.com",
  apc: "apc.com",
  autonomy: "opentext.com",
  ca: "broadcom.com",
  cray: "hpe.com",
  firaxis: "firaxis.com",
  mit: "mit.edu",
  radware: "radware.com",
  roxio: "roxio.com",
  surfcontrol: "forcepoint.com",
  tumbleweed: "axway.com",
  componentone: "mescius.com",
  nutanix: "nutanix.com",
  ati: "amd.com",
  cognos: "ibm.com",
  frontrange: "ivanti.com",
  gnome: "gnome.org",
  harris: "l3harris.com",
  netscout: "netscout.com",
  samba: "samba.org",
  windriver: "windriver.com",
  mandriva: "mandriva.com",
  nagios: "nagios.org",
  aol: "aol.com",
  opera: "opera.com",

  // Cloud Providers
  amazon: "aws.amazon.com",
  aws: "aws.amazon.com",
  "amazon-linux": "aws.amazon.com",
  google: "google.com",
  gcp: "cloud.google.com",
  android: "android.com",
  chrome: "google.com",
  chromium: "chromium.org",
  firebase: "firebase.google.com",
  alibaba: "alibabacloud.com",
  alibabacloud: "alibabacloud.com",
  digitalocean: "digitalocean.com",
  cloudflare: "cloudflare.com",
  akamai: "akamai.com",
  linode: "akamai.com",
  fastly: "fastly.com",
  vercel: "vercel.com",
  netlify: "netlify.com",
  heroku: "heroku.com",
  openstack: "openstack.org",

  // Databases, Messaging & Data Infrastructure
  postgresql: "postgresql.org",
  postgres: "postgresql.org",
  mysql: "mysql.com",
  mariadb: "mariadb.org",
  sqlite: "sqlite.org",
  mongodb: "mongodb.com",
  redis: "redis.io",
  valkey: "valkey.io",
  memcached: "memcached.org",
  cassandra: "cassandra.apache.org",
  couchdb: "couchdb.apache.org",
  couchbase: "couchbase.com",
  neo4j: "neo4j.com",
  influxdb: "influxdata.com",
  clickhouse: "clickhouse.com",
  cockroachdb: "cockroachlabs.com",
  timescale: "timescale.com",
  timescaledb: "timescale.com",
  snowflake: "snowflake.com",
  databricks: "databricks.com",
  supabase: "supabase.com",
  elastic: "elastic.co",
  elasticsearch: "elastic.co",
  kibana: "elastic.co",
  logstash: "elastic.co",
  beats: "elastic.co",
  opensearch: "opensearch.org",
  kafka: "kafka.apache.org",
  spark: "spark.apache.org",
  rabbitmq: "rabbitmq.com",
  activemq: "activemq.apache.org",
  nats: "nats.io",
  pulsar: "pulsar.apache.org",

  // DevOps, Containers, CNCF & Observability
  docker: "docker.com",
  containerd: "containerd.io",
  podman: "podman.io",
  kubernetes: "kubernetes.io",
  kube: "kubernetes.io",
  k8s: "kubernetes.io",
  k3s: "k3s.io",
  helm: "helm.sh",
  istio: "istio.io",
  envoy: "envoyproxy.io",
  cilium: "cilium.io",
  traefik: "traefik.io",
  haproxy: "haproxy.org",
  nginx: "nginx.org",
  apache: "apache.org",
  "apache-http-server": "apache.org",
  tomcat: "tomcat.apache.org",
  caddy: "caddyserver.com",
  hashicorp: "hashicorp.com",
  terraform: "terraform.io",
  opentofu: "opentofu.org",
  vault: "vaultproject.io",
  consul: "consul.io",
  nomad: "nomadproject.io",
  packer: "packer.io",
  vagrant: "vagrantup.com",
  pulumi: "pulumi.com",
  ansible: "ansible.com",
  jenkins: "jenkins.io",
  gitlab: "gitlab.com",
  github: "github.com",
  bitbucket: "atlassian.com",
  circleci: "circleci.com",
  argocd: "argo-cd.readthedocs.io",
  argo: "argoproj.github.io",
  flux: "fluxcd.io",
  grafana: "grafana.com",
  prometheus: "prometheus.io",
  opentelemetry: "opentelemetry.io",
  jaeger: "jaegertracing.io",
  datadog: "datadoghq.com",
  newrelic: "newrelic.com",
  dynatrace: "dynatrace.com",
  keda: "keda.sh",
  longhorn: "longhorn.io",
  proxmox: "proxmox.com",

  // Web Frameworks, CMS & Enterprise Apps
  react: "react.dev",
  nextjs: "nextjs.org",
  next: "nextjs.org",
  angular: "angular.dev",
  angularjs: "angularjs.org",
  vue: "vuejs.org",
  vuejs: "vuejs.org",
  nuxt: "nuxt.com",
  svelte: "svelte.dev",
  astro: "astro.build",
  vite: "vite.dev",
  remix: "remix.run",
  ember: "emberjs.com",
  jquery: "jquery.com",
  bootstrap: "getbootstrap.com",
  tailwindcss: "tailwindcss.com",
  spring: "spring.io",
  "spring-boot": "spring.io",
  "spring-framework": "spring.io",
  django: "djangoproject.com",
  flask: "palletsprojects.com",
  fastapi: "fastapi.tiangolo.com",
  rails: "rubyonrails.org",
  "ruby-on-rails": "rubyonrails.org",
  laravel: "laravel.com",
  symfony: "symfony.com",
  wordpress: "wordpress.org",
  drupal: "drupal.org",
  joomla: "joomla.org",
  typo3: "typo3.org",
  moodle: "moodle.org",
  ghost: "ghost.org",
  strapi: "strapi.io",
  nextcloud: "nextcloud.com",
  owncloud: "owncloud.com",
  akeneo: "akeneo.com",
  "akeneo-pim": "akeneo.com",
  shopware: "shopware.com",
  prestashop: "prestashop.com",
  woocommerce: "woocommerce.com",
  eclipse: "eclipse.org",
  jetbrains: "jetbrains.com",
  atlassian: "atlassian.com",
  jira: "atlassian.com",
  confluence: "atlassian.com",
  servicenow: "servicenow.com",
  salesforce: "salesforce.com",
  slack: "slack.com",
  okta: "okta.com",
  auth0: "auth0.com",
  crowdstrike: "crowdstrike.com",
  sentinelone: "sentinelone.com",
  snyk: "snyk.io",
  sonarqube: "sonarsource.com",
  jfrog: "jfrog.com",
  sonatype: "sonatype.com",
  trivy: "aquasec.com",
  openssl: "openssl.org",
  wireshark: "wireshark.org",
  openvpn: "openvpn.net",
  wireguard: "wireguard.com",
  tailscale: "tailscale.com",
};

/**
 * Curated Product & Vendor -> Simple Icons SVG Slug Map (`cdn.simpleicons.org/{slug}`).
 * Note: Only verified Simple Icons slugs are included here so keyless mode renders
 * crisp vector icons immediately.
 */
export const KNOWN_SIMPLE_ICONS: Record<string, string> = {
  // Languages & Runtimes
  python: "python",
  cpython: "python",
  nodejs: "nodedotjs",
  node: "nodedotjs",
  "node-js": "nodedotjs",
  deno: "deno",
  bun: "bun",
  go: "go",
  golang: "go",
  rust: "rust",
  php: "php",
  ruby: "ruby",
  perl: "perl",
  lua: "lua",
  julia: "julia",
  elixir: "elixir",
  erlang: "erlang",
  scala: "scala",
  kotlin: "kotlin",
  groovy: "apachegroovy",
  clojure: "clojure",
  haskell: "haskell",
  zig: "zig",
  dart: "dart",
  swift: "swift",
  r: "r",
  typescript: "typescript",
  openjdk: "openjdk",
  temurin: "eclipseadoptium",
  "eclipse-temurin": "eclipseadoptium",
  adoptium: "eclipseadoptium",

  // Linux, BSD & OS
  linux: "linux",
  "linux-kernel": "linux",
  ubuntu: "ubuntu",
  canonical: "canonical",
  debian: "debian",
  alpine: "alpinelinux",
  "alpine-linux": "alpinelinux",
  redhat: "redhat",
  rhel: "redhat",
  centos: "centos",
  fedora: "fedora",
  rocky: "rockylinux",
  "rocky-linux": "rockylinux",
  almalinux: "almalinux",
  suse: "suse",
  sles: "suse",
  opensuse: "opensuse",
  gentoo: "gentoo",
  arch: "archlinux",
  archlinux: "archlinux",
  manjaro: "manjaro",
  kali: "kalilinux",
  nixos: "nixos",
  linuxmint: "linuxmint",
  slackware: "slackware",
  mageia: "mageia",
  freebsd: "freebsd",
  openbsd: "openbsd",
  netbsd: "netbsd",

  // Microsoft, Apple, Google, Cloud & Hardware Vendors
  dotnet: "dotnet",
  ".net": "dotnet",
  csharp: "csharp",
  cisco: "cisco",
  meraki: "meraki",
  webex: "webex",
  splunk: "splunk",
  hp: "hp",
  hpe: "hewlettpackardenterprise",
  compaq: "hp",
  oracle: "oracle",
  "oracle-database": "oracle",
  "oracle-jdk": "oracle",
  sun: "oracle",
  virtualbox: "virtualbox",
  broadcom: "broadcom",
  symantec: "broadcom",
  vmware: "vmware",
  vsphere: "vmware",
  esxi: "vmware",
  apple: "apple",
  macos: "macos",
  ios: "ios",
  ipados: "apple",
  safari: "safari",
  xcode: "xcode",
  gnu: "gnu",
  gcc: "gnu",
  bash: "gnubash",
  emacs: "gnuemacs",
  gimp: "gimp",
  mcafee: "mcafee",
  citrix: "citrix",
  autodesk: "autodesk",
  intel: "intel",
  amd: "amd",
  xilinx: "amd",
  nvidia: "nvidia",
  juniper: "junipernetworks",
  fortinet: "fortinet",
  fortios: "fortinet",
  fortigate: "fortinet",
  paloalto: "paloaltonetworks",
  paloaltonetworks: "paloaltonetworks",
  "pan-os": "paloaltonetworks",
  f5: "f5",
  "big-ip": "f5",
  dell: "dell",
  emc: "dell",
  nokia: "nokia",
  lucent: "nokia",
  chef: "chef",
  puppet: "puppet",
  sap: "sap",
  sybase: "sap",
  businessobjects: "sap",
  mozilla: "mozilla",
  firefox: "firefoxbrowser",
  thunderbird: "thunderbird",
  esri: "esri",
  logitech: "logitech",
  samsung: "samsung",
  sony: "sony",
  lg: "lg",
  lenovo: "lenovo",
  asus: "asus",
  acer: "acer",
  huawei: "huawei",
  xiaomi: "xiaomi",
  motorola: "motorola",
  oneplus: "oneplus",
  nec: "nec",
  netapp: "netapp",
  synology: "synology",
  qnap: "qnap",
  ubiquiti: "ubiquiti",
  mikrotik: "mikrotik",
  netgear: "netgear",
  tplink: "tplink",
  "tp-link": "tplink",
  google: "google",
  gcp: "googlecloud",
  android: "android",
  chrome: "googlechrome",
  chromium: "googlechrome",
  firebase: "firebase",
  alibaba: "alibabacloud",
  alibabacloud: "alibabacloud",
  digitalocean: "digitalocean",
  cloudflare: "cloudflare",
  akamai: "akamai",
  linode: "akamai",
  fastly: "fastly",
  vercel: "vercel",
  netlify: "netlify",
  openstack: "openstack",

  // Databases & Data
  postgresql: "postgresql",
  postgres: "postgresql",
  mysql: "mysql",
  mariadb: "mariadb",
  sqlite: "sqlite",
  mongodb: "mongodb",
  redis: "redis",
  valkey: "valkey",
  cassandra: "apachecassandra",
  couchdb: "apachecouchdb",
  couchbase: "couchbase",
  neo4j: "neo4j",
  influxdb: "influxdb",
  clickhouse: "clickhouse",
  cockroachdb: "cockroachlabs",
  timescale: "timescale",
  timescaledb: "timescale",
  snowflake: "snowflake",
  databricks: "databricks",
  supabase: "supabase",
  elastic: "elastic",
  elasticsearch: "elasticsearch",
  kibana: "kibana",
  logstash: "logstash",
  beats: "elastic",
  opensearch: "opensearch",
  kafka: "apachekafka",
  spark: "apachespark",
  rabbitmq: "rabbitmq",
  activemq: "apache",
  pulsar: "apachepulsar",

  // Containers, CNCF, DevOps & Observability
  docker: "docker",
  containerd: "containerd",
  podman: "podman",
  kubernetes: "kubernetes",
  kube: "kubernetes",
  k8s: "kubernetes",
  k3s: "k3s",
  helm: "helm",
  istio: "istio",
  envoy: "envoyproxy",
  cilium: "cilium",
  traefik: "traefikproxy",
  nginx: "nginx",
  apache: "apache",
  "apache-http-server": "apache",
  tomcat: "apachetomcat",
  caddy: "caddy",
  hashicorp: "hashicorp",
  terraform: "terraform",
  opentofu: "opentofu",
  vault: "vault",
  consul: "consul",
  nomad: "nomad",
  packer: "packer",
  vagrant: "vagrant",
  pulumi: "pulumi",
  ansible: "ansible",
  jenkins: "jenkins",
  gitlab: "gitlab",
  github: "github",
  bitbucket: "bitbucket",
  circleci: "circleci",
  argo: "argo",
  argocd: "argo",
  flux: "flux",
  grafana: "grafana",
  prometheus: "prometheus",
  opentelemetry: "opentelemetry",
  jaeger: "jaeger",
  datadog: "datadog",
  newrelic: "newrelic",
  dynatrace: "dynatrace",
  proxmox: "proxmox",

  // Frameworks, CMS & Security
  react: "react",
  nextjs: "nextdotjs",
  next: "nextdotjs",
  angular: "angular",
  angularjs: "angularjs",
  vue: "vuedotjs",
  vuejs: "vuedotjs",
  nuxt: "nuxtdotjs",
  svelte: "svelte",
  astro: "astro",
  vite: "vite",
  remix: "remix",
  ember: "emberdotjs",
  jquery: "jquery",
  bootstrap: "bootstrap",
  tailwindcss: "tailwindcss",
  spring: "spring",
  "spring-boot": "springboot",
  "spring-framework": "spring",
  django: "django",
  flask: "flask",
  fastapi: "fastapi",
  rails: "rubyonrails",
  "ruby-on-rails": "rubyonrails",
  laravel: "laravel",
  symfony: "symfony",
  wordpress: "wordpress",
  drupal: "drupal",
  joomla: "joomla",
  typo3: "typo3",
  moodle: "moodle",
  ghost: "ghost",
  strapi: "strapi",
  nextcloud: "nextcloud",
  owncloud: "owncloud",
  shopware: "shopware",
  prestashop: "prestashop",
  woocommerce: "woocommerce",
  eclipse: "eclipseide",
  jetbrains: "jetbrains",
  atlassian: "atlassian",
  jira: "jira",
  confluence: "confluence",
  salesforce: "salesforce",
  slack: "slack",
  okta: "okta",
  auth0: "auth0",
  snyk: "snyk",
  sonarqube: "sonarqube",
  jfrog: "jfrog",
  sonatype: "sonatype",
  trivy: "trivy",
  openssl: "openssl",
  wireshark: "wireshark",
  openvpn: "openvpn",
  wireguard: "wireguard",
  tailscale: "tailscale",
};

const CORPORATE_STOP_WORDS = new Set([
  "community",
  "corporation",
  "corp",
  "inc",
  "incorporated",
  "ltd",
  "limited",
  "llc",
  "plc",
  "se",
  "ag",
  "nv",
  "gmbh",
  "co",
  "company",
  "software",
  "foundation",
  "project",
  "organization",
  "org",
  "authors",
  "cncf",
  "the",
  "group",
  "systems",
  "technologies",
  "technology",
  "networks",
  "international",
  "global",
  "development",
  "enterprise",
  "os",
  "server",
]);

/**
 * Produces prioritized lookup candidate keys from `(slug, name, vendor)`:
 *   1. Exact normalized slug (`amazon-corretto`, `spring-boot`)
 *   2. Exact normalized product name (`node-js`, `oracle-database`)
 *   3. Specific sub-product tokens (`apache-kafka` -> `kafka`, `amazon-rds-postgresql` -> `postgresql`)
 *   4. Leading vendor prefix (`microsoft-exchange-server` -> `microsoft`, `cisco-ios-xe` -> `cisco`)
 *   5. Cleaned vendor tokens (`"Red Hat, Inc."` -> `redhat`, `"Broadcom / VMware"` -> `vmware`, `broadcom`)
 */
export function buildCandidateKeys(name: string, slug?: string, vendor?: string | null): string[] {
  const candidates: string[] = [];
  const pushUnique = (val: string | undefined) => {
    if (!val) return;
    const k = val.trim().toLowerCase();
    if (k && !candidates.includes(k)) candidates.push(k);
  };

  const normName = name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9.-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const normSlug = (slug || normName)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9.-]+/g, "-")
    .replace(/^-+|-+$/g, "");

  pushUnique(normSlug);
  pushUnique(normName);

  // Split slug tokens (`amazon-rds-postgresql` -> check specific product tokens then prefix)
  const slugParts = normSlug.split("-").filter(Boolean);
  if (slugParts.length >= 2) {
    // Check two-token combinations (`spring-boot`, `sql-server`, `alpine-linux`)
    pushUnique(`${slugParts[0]}-${slugParts[1]}`);
    pushUnique(`${slugParts[slugParts.length - 2]}-${slugParts[slugParts.length - 1]}`);
    // Check specific trailing product tokens before generic vendor prefix (so `apache-kafka` -> `kafka`, `amazon-rds-postgresql` -> `postgresql`)
    for (let i = slugParts.length - 1; i >= 1; i--) {
      const tok = slugParts[i]!;
      if (tok.length >= 3 && !CORPORATE_STOP_WORDS.has(tok)) {
        pushUnique(tok);
      }
    }
    // Leading vendor prefix (`microsoft`, `cisco`, `ibm`, `hp`, `sun`, `redhat`, `apple`, `adobe`, `amazon`)
    pushUnique(slugParts[0]);
  }

  // Extract vendor tokens (`"Red Hat, Inc."` -> `redhat`, `"Broadcom / VMware"` -> `vmware`, `broadcom`)
  if (vendor && vendor.trim().toLowerCase() !== "community") {
    const segments = vendor
      .split(/[/,|]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .reverse(); // Prefer more specific sub-brand on the right (`Broadcom / VMware` -> `VMware` first)

    for (const seg of segments) {
      const words = seg
        .toLowerCase()
        .replace(/[^a-z0-9\s-]+/g, " ")
        .split(/\s+/)
        .filter((w) => w && !CORPORATE_STOP_WORDS.has(w));
      if (words.length > 0) {
        pushUnique(words.join("")); // e.g., "Red Hat" -> "redhat", "Palo Alto" -> "paloalto"
        pushUnique(words.join("-"));
        pushUnique(words[0]);
      }
    }
  }

  // Name tokens fallback (`Microsoft SQL Server` -> `microsoft`)
  const nameWords = name
    .toLowerCase()
    .replace(/[^a-z0-9\s.+]+/g, " ")
    .split(/\s+/)
    .filter((w) => w && !CORPORATE_STOP_WORDS.has(w));
  for (const w of nameWords) {
    if (w.length >= 2) pushUnique(w);
  }

  return candidates;
}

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
 * Infers a clean human-readable vendor name when upstream records omit vendor.
 */
export function inferVendorDisplayName(slug: string, name: string): string | null {
  const normSlug = slug.toLowerCase().trim();
  // Prefix-first check for cloud/suite families (`amazon-aurora-postgresql` -> AWS, not PostgreSQL)
  if (normSlug.startsWith("amazon-") || normSlug.startsWith("aws-")) {
    return "Amazon Web Services";
  }
  if (normSlug.startsWith("google-") || normSlug.startsWith("gcp-")) {
    return "Google Cloud";
  }
  if (normSlug.startsWith("azure-") || normSlug.startsWith("microsoft-")) {
    return "Microsoft";
  }
  if (normSlug.startsWith("alibaba-")) {
    return "Alibaba Cloud";
  }

  const keys = buildCandidateKeys(name, slug, null);
  const VENDOR_LABELS: Record<string, string> = {
    microsoft: "Microsoft",
    windows: "Microsoft",
    dotnet: "Microsoft",
    azure: "Microsoft",
    typescript: "Microsoft",
    powershell: "Microsoft",
    amazon: "Amazon Web Services",
    aws: "Amazon Web Services",
    google: "Google",
    gcp: "Google Cloud",
    android: "Google",
    angular: "Google",
    flutter: "Google",
    go: "Google",
    golang: "Google",
    apple: "Apple",
    macos: "Apple",
    ios: "Apple",
    swift: "Apple",
    cisco: "Cisco",
    splunk: "Cisco (Splunk)",
    ibm: "IBM",
    oracle: "Oracle",
    mysql: "Oracle",
    java: "Oracle / OpenJDK",
    redhat: "Red Hat",
    rhel: "Red Hat",
    ansible: "Red Hat",
    centos: "CentOS Project",
    fedora: "Fedora Project",
    vmware: "VMware by Broadcom",
    broadcom: "Broadcom",
    symantec: "Broadcom (Symantec)",
    apache: "Apache Software Foundation",
    kafka: "Apache Software Foundation",
    spark: "Apache Software Foundation",
    tomcat: "Apache Software Foundation",
    cassandra: "Apache Software Foundation",
    hashicorp: "HashiCorp",
    terraform: "HashiCorp",
    vault: "HashiCorp",
    elastic: "Elastic",
    elasticsearch: "Elastic",
    atlassian: "Atlassian",
    jira: "Atlassian",
    confluence: "Atlassian",
    bitbucket: "Atlassian",
    canonical: "Canonical",
    ubuntu: "Canonical",
    debian: "Debian Project",
    alpine: "Alpine Linux Project",
    almalinux: "AlmaLinux OS Foundation",
    rocky: "Rocky Enterprise Software Foundation",
    suse: "SUSE",
    opensuse: "openSUSE Project",
    sap: "SAP",
    adobe: "Adobe",
    fortinet: "Fortinet",
    paloaltonetworks: "Palo Alto Networks",
    juniper: "Juniper Networks",
    cloudflare: "Cloudflare",
    python: "Python Software Foundation",
    nodejs: "OpenJS Foundation",
    node: "OpenJS Foundation",
    react: "Meta Open Source",
    vue: "Vue.js Core Team",
    nextjs: "Vercel",
    vercel: "Vercel",
    kubernetes: "CNCF",
    prometheus: "CNCF",
    envoy: "CNCF",
    helm: "CNCF",
    cilium: "CNCF",
    opentelemetry: "CNCF",
    docker: "Docker, Inc.",
    postgresql: "PostgreSQL Global Dev Group",
    postgres: "PostgreSQL Global Dev Group",
    mongodb: "MongoDB, Inc.",
    redis: "Redis Ltd.",
    mariadb: "MariaDB Foundation",
    nginx: "F5 / NGINX",
    f5: "F5",
    grafana: "Grafana Labs",
    gitlab: "GitLab",
    github: "GitHub",
    jetbrains: "JetBrains",
    kotlin: "JetBrains",
    spring: "Broadcom (Spring)",
    akeneo: "Akeneo",
  };
  for (const k of keys) {
    if (VENDOR_LABELS[k]) return VENDOR_LABELS[k]!;
  }
  return null;
}

const DEFAULT_LOGODEV_PUBLIC_KEY = "pk_Mb2vgp0zR9O0L9ygdOsICg";

/**
 * Resolves an ordered candidate waterfall (`urls`) + monogram fallback for any
 * software brand, runtime, OS, hardware appliance, or vendor.
 */
export function getBrandLogoDescriptor(options: BrandLogoOptions): BrandLogoDescriptor {
  const { name, slug, homepageUrl, vendor, size = 32 } = options;
  const candidateKeys = buildCandidateKeys(name, slug, vendor);

  // 1. Resolve domain & GitHub owner avatar
  let domain = extractDomainFromUrl(homepageUrl);
  const githubAvatarUrl = extractGitHubOwnerAvatar(homepageUrl, size * 3);

  if (!domain) {
    for (const key of candidateKeys) {
      if (KNOWN_PRODUCT_DOMAINS[key]) {
        domain = KNOWN_PRODUCT_DOMAINS[key]!;
        break;
      }
    }
  }

  // 2. Resolve Simple Icons slug
  let simpleIconSlug: string | null = null;
  for (const key of candidateKeys) {
    if (KNOWN_SIMPLE_ICONS[key]) {
      simpleIconSlug = KNOWN_SIMPLE_ICONS[key]!;
      break;
    }
  }

  // 3. Read Logo.dev publishable key (`pk_...`) with resilient default fallback
  let logoDevToken = DEFAULT_LOGODEV_PUBLIC_KEY;
  if (options.logoDevToken !== undefined) {
    logoDevToken = options.logoDevToken.trim();
  } else {
    try {
      if (typeof import.meta !== "undefined" && import.meta.env?.["VITE_LOGODEV_PUBLIC_KEY"]) {
        logoDevToken = String(import.meta.env["VITE_LOGODEV_PUBLIC_KEY"]).trim();
      }
    } catch {
      // ignore
    }
  }

  const urls: string[] = [];
  const pushUrl = (u: string | null | undefined) => {
    if (u && !urls.includes(u)) urls.push(u);
  };

  const pixelSize = Math.max(64, size * 2);
  const simpleIconsUrl = simpleIconSlug ? `https://cdn.simpleicons.org/${simpleIconSlug}` : null;

  const isPlaceholderInternalName =
    /^(custom|internal|unknown|local|private|sample|my-|app-)\b/i.test(name.trim());

  if (logoDevToken) {
    // Authenticated Logo.dev CDN (highest commercial fidelity)
    if (domain) {
      pushUrl(
        `https://img.logo.dev/${domain}?token=${encodeURIComponent(logoDevToken)}&size=${pixelSize}&format=png&theme=auto&fallback=404`,
      );
    } else if (!isPlaceholderInternalName) {
      // Logo.dev Brand-Name lookup when domain is unknown
      const rawBrandSource =
        vendor && vendor.trim().toLowerCase() !== "community"
          ? vendor.split(/[/,|]+/)[0]!
          : name.split(/\s+/)[0] || name;
      const cleanBrand = rawBrandSource.replace(/[^a-zA-Z0-9\s.-]/g, "").trim();
      if (cleanBrand.length >= 2) {
        pushUrl(
          `https://img.logo.dev/name/${encodeURIComponent(cleanBrand)}?token=${encodeURIComponent(logoDevToken)}&size=${pixelSize}&format=png&theme=auto&fallback=404`,
        );
      }
    }
    pushUrl(simpleIconsUrl);
    pushUrl(githubAvatarUrl);
    if (domain) {
      pushUrl(`https://icons.duckduckgo.com/ip3/${domain}.ico`);
    }
  } else {
    // Keyless zero-config waterfall (NEVER call tokenless img.logo.dev which 401s!)
    pushUrl(simpleIconsUrl);
    pushUrl(githubAvatarUrl);
    if (domain) {
      // DuckDuckGo ip3 returns clean 404 on missing domains and high-res favicons for corporate domains (IBM, Microsoft, Adobe, Avaya, etc.)
      pushUrl(`https://icons.duckduckgo.com/ip3/${domain}.ico`);
      pushUrl(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`);
    }
  }

  const monogram = getMonogram(name);
  const monogramColor = getMonogramColor(name);

  return {
    urls,
    primaryUrl: urls[0] ?? null,
    fallbackUrl: urls[1] ?? null,
    monogram,
    monogramColor,
    domain,
  };
}
