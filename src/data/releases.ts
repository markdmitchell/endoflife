export interface ReleaseNote {
  version: string;
  badge?: string;
  releaseDate: string;
  title: string;
  tagline: string;
  highlights: string[];
}

export const RELEASES: ReleaseNote[] = [
  {
    version: "v1.7.0",
    badge: "Enterprise Architecture, Portfolio Rollup & Governance",
    releaseDate: "November 29, 2026",
    title:
      "SSR & JSON-LD Architecture, Full-Catalog Bulk Sync, Distro-Backport + OSV.dev Scanning & Executive Portfolio Governance",
    tagline:
      "Addresses core CTO, CISO, and CIO enterprise readiness gaps across SSR performance, 490-product bulk sync, Linux distro-backport intelligence, live OSV.dev scanning, cross-fleet portfolio forecasting, iCal export, and JWT-verified waiver auditing.",
    highlights: [
      "SSR Route Loaders & Schema.org JSON-LD: Added server-rendered route loaders on `/` (`getHomeHighlights`) and `/product/$slug` (`getProduct`) with dynamic `SoftwareApplication` JSON-LD structured data and deferred full-catalog hydration.",
      "Full-Catalog Bulk Sync & Delta Diffing: Upgraded `/api/sync/cron` (`runScheduledSync`) to ingest all ~490 active upstream products in one `products/full` HTTP request with batched PostgREST upserts and cycle-level diffing (`hasCycleLifecycleChanged`).",
      "Transparent SBOM Scope, Distro-Backport Intelligence & Live OSV.dev Batch Scan: Surfaced out-of-EOL-scope application libraries transparently, added Linux distro-backport PURL/suffix recognition (Ubuntu, Debian, RHEL, Amazon Linux, Alpine), and added privacy-preserving `POST /api/v1/vulns/batch` OSV.dev advisory lookups.",
      "Executive Cross-Fleet Portfolio & RFC 5545 iCal Export: Added an Executive Portfolio Overview tab aggregating all fleets (A–F rollup grade, indicative ESU/ELS bridge exposure, 80/20 bottleneck runtimes, 4-quarter horizon, and compliance burn-down snapshots) plus 1-click `.ics` calendar export with 30-day & 7-day alarms.",
      "JWT-Verified Append-Only Waiver Ledger & Human-Readable Provenance: Bound authenticated waiver approvals to session JWT identity in append-only `waiver_audit_log`, explicitly labeled signed-out demo waivers as unverified, removed hardcoded client admin emails, and redesigned `/provenance` with resolved product/cycle context.",
    ],
  },
  {
    version: "v1.6.0",
    badge: "Catalog UX, Data Truthfulness & Speed",
    releaseDate: "November 28, 2026",
    title: "Instant Live Catalog, 180-Day EOL Radar, Truthful Threat Badges & Streamlined SecOps",
    tagline:
      "Major quality-of-life overhaul fixing unindexed ghost stubs, adding instant search-as-you-type and upcoming EOL countdowns, eliminating false-positive security alerts, and decluttering the Risk toolbar.",
    highlights: [
      "Instant Live Catalog & 180-Day EOL Radar: Replaced the blank landing box with search-as-you-type (`/` shortcut), quick-lookup stack chips, a live 'Reaching End of Life Soon' countdown radar, core runtimes grid, and 50-per-page pagination.",
      "Ghost-Stub Filtering & 75% Lighter Payload: Filtered 1,400+ zero-cycle legacy stubs out of the primary index (available via opt-in toggle) and slimmed initial PostgREST catalog queries.",
      "Truthful Security & Lifecycle Telemetry: Eliminated false-positive substring CISA KEV matches (`go`/`r`), removed misleading historical `PCI-DSS 4.0` badges from healthy products, replaced `0 CVEs` on unscanned entries with honest guidance, and switched all cycle statuses and fleet countdowns to live UTC math.",
      "Vendor & Description Cleanup + Streamlined Risk Toolbar: Replaced `Community` labels on AWS/Canonical/CNCF/Meta products with accurate owners, sanitized raw JSON tag descriptions across UI and API, and consolidated the Risk header into 4 clean workflow groups.",
    ],
  },
  {
    version: "v1.5.2",
    badge: "Logo.dev Live Keys & Long-Tail Vendors",
    releaseDate: "November 28, 2026",
    title: "Zero-Setup Logo.dev CDN & Server Brand Search Activation",
    tagline:
      "Built-in Logo.dev publishable CDN and server Brand Search API activation with 300+ enterprise & legacy vendor domains.",
    highlights: [
      "Zero-Setup Logo.dev Activation: Wired both CDN publishable key and server-only Brand Search key directly with resilient fallbacks across Lovable preview and production workers.",
      "Long-Tail Legacy & Enterprise Vendors: Added 30+ additional hardware, networking, and enterprise software vendor mappings (Veeam, Nutanix, APC, NetScout, Wind River, Nagios, Radware, Forcepoint, Ivanti, L3Harris, Opera, GNOME, Samba).",
    ],
  },
  {
    version: "v1.5.1",
    badge: "Logo Coverage & Brand Search",
    releaseDate: "November 28, 2026",
    title: "Catalog-Wide Brand Logo Augmentation & Logo.dev Search Intelligence",
    tagline:
      "Expanded vendor & product logo resolution across 280+ ecosystems, live Logo.dev CDN & server Brand Search API integration, session URL caching, and sync domain enrichment.",
    highlights: [
      "280+ Vendor & Prefix Registry: Added compound slug tokenization (`microsoft-*`, `cisco-*`, `ibm-*`, `apache-*`, `vmware-*`, `amazon-*`) and corporate suffix normalization (`Corporation`, `Inc.`, `SE`, `Broadcom / VMware`).",
      "Authenticated Logo.dev CDN & Brand Search API: Enabled live Logo.dev publishable CDN resolution, Brand-Name lookup, and a server-only `/api/v1/brands/resolve` endpoint powered by Logo.dev Search.",
      "Multi-URL Waterfall & Zero-Flicker Session Cache: Upgraded `<BrandLogo />` to walk ordered candidate queues (Logo.dev -> Simple Icons -> GitHub Org Avatar -> Domain Favicon -> Monogram) with in-memory negative/positive caching.",
      "Upstream Sync Enrichment: Updated `runScheduledSync` to populate `homepage_url` and canonical `vendor` names from upstream metadata, CPE identifiers, and Logo.dev Search.",
    ],
  },
  {
    version: "v1.5.0",
    badge: "DevSecOps Gates, Predictive AI & Cloud Sync",
    releaseDate: "November 28, 2026",
    title: "CI/CD Quality Gate, Predictive EOL Cadence Engine & Direct Cloud/CMDB Connectors",
    tagline:
      "Shift-left pull request quality gates, statistical EOL horizon forecasting with confidence scores, and SHA-256 token-authenticated Cloud & CMDB push ingestion.",
    highlights: [
      "CI/CD Quality Gate & GitHub Action: Added POST /api/v1/audit, composite GitHub Action (action.yml), CLI v1.5 (endoflife-check), and in-app workflow generator auditing package.json, Dockerfile, requirements.txt, go.mod, and SBOMs with --min-days thresholds and $GITHUB_STEP_SUMMARY tables.",
      "Predictive EOL Cadence Engine: Statistical release-to-EOL cadence modeling separating LTS vs. standard tracks to forecast advisory EOL cutoffs and confidence ratings on unreleased vendor cycles.",
      "Direct Cloud & CMDB Push Connectors: Native parsers and SHA-256 bearer-token push ingestion (/api/v1/fleets/ingest) for AWS Systems Manager, Azure Resource Graph, GCP Cloud Asset Inventory, ServiceNow CMDB, and Jira Assets.",
      "Executive PDF Audit Brief Attestations & Roadmap Sync: Added deterministic attestation IDs (EOL-ATTEST-*), expired waiver warnings, and synchronized Phase 1–3 roadmap delivery statuses.",
    ],
  },
  {
    version: "v1.4.3",
    badge: "Brand & Logo Intelligence",
    releaseDate: "November 28, 2026",
    title: "Software Brand Logos with Logo.dev & Simple Icons Support",
    tagline:
      "High-resolution vendor and software brand logos powered by Logo.dev and Simple Icons with zero-latency monogram pill fallbacks across catalog, matrix, and risk views.",
    highlights: [
      "Brand Logo Integration: High-fidelity brand logos for 60+ enterprise and open-source runtimes, operating systems, and databases across the Catalog listing, Product lifecycle details, Vendor Support Matrix, and Fleet Risk inventory.",
      "Logo.dev CDN Support: Full integration with Logo.dev (img.logo.dev) using VITE_LOGODEV_PUBLIC_KEY, automatic theme detection, and corporate domain resolution.",
      "Simple Icons & Monogram Fallbacks: Zero-config fallback to Simple Icons vector logos and deterministic, brand-seeded monogram avatars ensuring aesthetic rendering for every software product.",
      "Privacy & Theme Adaptive: Client-side avatars with dark/light mode compatibility, lazy loading, and zero tracking.",
    ],
  },
  {
    version: "v1.4.2",
    badge: "Executive Briefs & Roadmap Sync",
    releaseDate: "November 3, 2026",
    title: "Executive PDF Audit Briefs & Synchronized Public Roadmap",
    tagline:
      "One-click printable executive audit briefs with supply chain health grades (A–F), signed compliance attestations, and synchronized in-app roadmap.",
    highlights: [
      "Executive PDF Audit Briefs: Print-optimized, branded compliance briefs with fleet risk grades (A through F), exposure urgency breakdown, regulatory checklists (PCI-DSS 4.0, NIST SP 800-53, ISO 27001), active risk waivers, and official auditor sign-off attestations.",
      "Export Dropdown Integration: Added 1-click 'Executive Audit Brief (PDF)' option to the Risk toolbar and audit modal.",
      "Synchronized In-App Roadmap: Updated roadmap phases and item statuses to reflect delivered capabilities (Public REST API, CycloneDX VEX, Multi-Fleet Inventories, Vendor Support Matrices) with 'Shipped' and 'In Flight' badges.",
    ],
  },
  {
    version: "v1.4.1",
    badge: "Fleet & Decision Engine Workflow",
    releaseDate: "November 3, 2026",
    title: "Connected Multi-Fleet Migration Workflow & Visual Support Timelines",
    tagline:
      "Deep workflow linking fleet inventory risk in SecOps with side-by-side vendor support matrices, visual lifecycle bars, and 1-click migration target selection.",
    highlights: [
      "Continuous Fleet Migration Workflow: 1-click 'Explore Alternatives' buttons in the Risk inventory table rows directly launch /compare with pre-filtered software categories and workload context.",
      "Visual Support Timelines: Interactive segmented timeline bars across vendor release cycles displaying Active GA, Approaching EOL, Commercial Extended Support (ELS), and End of Life with exact milestone dates.",
      "1-Click Target Selection & Action Tracking: Selecting an LTS migration target in /compare automatically updates the asset's upgrade path in the fleet and records the remediation status as 'Planned'.",
      "Persistent Multi-Fleet PostgreSQL Schema: Added dedicated public.fleets database table with Row-Level Security (RLS), environment tagging (production, staging, development, core), and seamless offline cache fallback.",
    ],
  },
  {
    version: "v1.4.0",
    badge: "API & Fleet Management",
    releaseDate: "November 2, 2026",
    title: "Public Developer API, Multi-Fleet Inventories & CycloneDX VEX",
    tagline:
      "Public read-only REST API, persistent enterprise multi-fleet management, automated background synchronization, and CycloneDX 1.5 VEX compliance exports.",
    highlights: [
      "Side-by-Side Vendor Support Matrices: Compare lifecycle windows, patch SLAs, and commercial bridge horizons across competing OpenJDK, container, Linux, Python, and cloud database distributions at /compare.",
      "Public Read-Only JSON API: High-speed, unauthenticated REST endpoints (/api/v1/products and /api/v1/products/:slug) with CORS, aggressive edge cache headers, cycle timelines, and CISA KEV threat intelligence correlation.",
      "Persistent Multi-Fleet Inventories: Switch between named runtime fleets (Production AWS Core, Staging Kubernetes Cluster, On-Premises Banking Core) or persist custom scanner inventories directly to PostgreSQL and local cache.",
      "Automated Upstream Synchronization: Scheduled cron worker (/api/sync/cron) for regular catalog refreshes from upstream authorities and CISA KEV feeds with deduplication and provenance audit records.",
      "CycloneDX 1.5 VEX & Audit Brief Exports: Machine-readable Vulnerability Exploitability eXchange (VEX) JSON and formatted Markdown executive audit reports reflecting active remediation statuses and approved waivers.",
    ],
  },
  {
    version: "v1.3.0",
    badge: "AI Remediation",
    releaseDate: "October 23, 2026",
    title: "AI Remediation Priorities & Asset Action Tracking",
    tagline:
      "Prioritize inventory remediation with Lovable AI and track planned, in-progress, and remediated actions alongside outstanding end-of-life risk.",
    highlights: [
      "AI Remediation Priorities: Generate advisory remediation plans from uploaded inventories and optional business context, with anonymized asset labels by default, explicit consent, streaming results, Stop, and downloadable plans.",
      "Saved Asset Action Statuses: Mark assets as Planned, In progress, or Remediated. Account-saved statuses survive reimport of the same environment, product, and installed version; demo changes are not saved.",
      "Outstanding EOL Action Monitoring: Track open EOL actions separately from still-reported EOL versions. Self-reported completion does not establish verified support or clear observed lifecycle risk.",
      "Operational Follow-through: Filter inventories by action status, export statuses and update timestamps to CSV, and include current statuses in downloaded AI plans.",
    ],
  },
  {
    version: "v1.2.0",
    badge: "Enterprise SecOps & Scale",
    releaseDate: "October 2026",
    title: "Enterprise SecOps, SBOM Risk Engine & 4,200+ Products Scale",
    tagline:
      "CycloneDX/SPDX SBOM ingestion, CISA KEV active exploit correlation, PCI-DSS/GRC audit reporting, commercial support bridges, and catalog expansion to 4,228 products.",
    highlights: [
      "Machine-Readable SBOM & Scanner Ingestion: Drag-and-drop parsing for CycloneDX JSON (1.4–1.6), SPDX JSON (2.2–2.3), Trivy, Syft, and CMDB CSVs with instant container and cluster risk evaluation.",
      "Active Threat Correlation & CISA KEV Alerts: Real-time flags for vulnerabilities in the CISA Known Exploited Vulnerabilities catalog (e.g. CVE-2024-4577, CVE-2023-32002) paired with CVSS Critical/High severities.",
      "GRC Compliance Mapping & Audit-Ready Reporting: Built-in regulatory checks for PCI-DSS 4.0 (Req 6.3.3), NIST SP 800-53 (SA-22/SI-2), ISO 27001 (A.8.8), and SOC 2 with printable 1-click executive compliance reports.",
      "Commercial Extended Support & LTS Migration Targets: Enterprise support bridge windows for Ubuntu Pro ESM, Red Hat ELS, Microsoft ESU, AWS EKS, and HeroDevs NES, plus stable LTS upgrade paths.",
      "Operational Exception & Waiver Workflows: Formal Risk Acceptance logging with executive approvers, finite expiration dates, and compensating WAF/network controls, plus copyable Jira and ServiceNow issue templates.",
      "Lightweight CI/CD CLI Gate: Added 'endoflife-check' CLI (npx endoflife-check ./sbom.json) for GitHub Actions / GitLab CI with exit-code enforcement, JSON piping, and automated test coverage across CycloneDX, SPDX, Trivy, and live CISA KEV feeds.",
      "Enterprise Catalog Expansion: Catalog now lists 4,138 products and 11,277 release cycles. About 930 products added in this release are flagged as unverified pending vendor source review; duplicates of existing products were removed and lifecycle statuses recomputed from their dates.",
    ],
  },
  {
    version: "v1.0.0",
    badge: "General Availability",
    releaseDate: "September 21, 2026",
    title: "Official v1.0.0 General Availability (GA) Launch",
    tagline:
      "Full enterprise suite synchronization, runtime risk fleet modeling, 32 verified source authorities, and GA stability.",
    highlights: [
      "Enterprise Suite & Vendor Sync: Added live synchronization modules for Atlassian, Cisco, IBM, OpenText, SAP, ServiceNow, and Splunk catalogs.",
      "Runtime Environment Risk Dashboard: Interactive fleet risk modeling with CSV drag-and-drop import, starter template download, and exportable remediation reports.",
      "Comprehensive Data Provenance: Audited lineage across 32 upstream authorities with 39,600+ verified records, original source URLs, exact timestamps, and confidence scores.",
      "Granular Access Control: Production-grade role-based access control (RBAC) protecting all synchronization pipelines, CSV file imports, and custom lifecycle records.",
      "Refined User Experience: Clarified purpose subtitles across all platform views, bottom-anchored author attribution, and live Postgres catalog telemetry.",
    ],
  },
  {
    version: "v0.9b beta",
    badge: "Cloud Architecture",
    releaseDate: "September 2026",
    title: "Lovable Cloud Integration & Architecture Overhaul",
    tagline:
      "Cloud migration with Supabase PostgreSQL, modernized UI system, and expanded enterprise catalog.",
    highlights: [
      "Supabase Database Architecture: Migrated core storage to managed PostgreSQL with Row Level Security (RLS) policies and optimized RPC query functions.",
      "UI & Navigation Overhaul: Re-engineered layout with TanStack Router, custom responsive sidebar, dark mode support, and shadcn/ui components.",
      "Expanded Lifecycle Index: Scaled tracking to 2,900+ enterprise products, 8,800+ release cycles, and 41 integrated primary data sources.",
      "Authentication & Role Gating: Implemented Google OAuth and email sign-in with administrative role verification.",
    ],
  },
  {
    version: "v0.5",
    badge: "Public Release",
    releaseDate: "August 2026",
    title: "First Public GitHub Release",
    tagline: "Open-source publication of the endoflife platform with automated REST API ingestion.",
    highlights: [
      "GitHub Community Publication: Published the official codebase and repository to GitHub for public collaboration.",
      "Automated REST API Ingestion: Automated data pipelines harvesting software support dates directly from vendor public APIs.",
      "Initial Data Provenance Tracking: Established the foundation for tracking source authorities, licenses, and collection timestamps.",
      "Runtime Fleet CSV Standard: Defined the initial data schema for mapping host environments to lifecycle milestones.",
    ],
  },
  {
    version: "v0.1 beta",
    badge: "Initial Prototype",
    releaseDate: "August 2026",
    title: "Initial Prototype & Foundations",
    tagline: "Project inception with core lifecycle schema, basic product catalog, and taxonomy.",
    highlights: [
      "Core Lifecycle Data Model: Established foundational relational schemas for products, release cycles, and support windows.",
      "Initial Catalog Directory: Seeded the first 50 core runtime languages, operating systems, and database engines.",
      "Status Classification Engine: Implemented rule-based lifecycle states (Supported, Action Needed, End of Life).",
      "Proof-of-Concept Interface: Initial search and filter interface for exploring lifecycle milestones.",
    ],
  },
];
