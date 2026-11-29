# Changelog & Release Notes

All notable changes to **[endoflife.tech](https://endoflife.tech)** are documented in this file.

---

## [v1.7.0]: November 29, 2026

### 🏛️ Enterprise Architecture, Cross-Fleet Portfolio Rollup, Distro-Backports & Governance

- **SSR Route Loaders, Targeted Queries & Schema.org `JSON-LD` (`src/routes/index.tsx`, `src/routes/product.$slug.tsx`, `src/lib/catalog.ts`)**:
  - Added server-rendered `loader`s on `/` (`getHomeHighlights()`) and `/product/$slug` (`getProduct()`) for zero-spinner first paint and SEO crawlability, deferring full-catalog hydration until search interaction or idle.
  - Added dynamic `SoftwareApplication` `application/ld+json` structured data (`buildProductJsonLd`) on product detail pages.
- **Full-Catalog Bulk Synchronization & Delta Provenance (`src/lib/sync.server.ts`, `src/routes/api/sync/cron.ts`)**:
  - Upgraded `runScheduledSync` to ingest all ~490 active upstream products in a single `https://endoflife.date/api/v1/products/full` HTTP request with batched PostgREST upserts.
  - Added `hasCycleLifecycleChanged` delta diffing so unchanged cycles skip redundant `provenance_records` inserts.
- **Transparent SBOM Coverage, Distro-Backports & Privacy-Preserving OSV.dev (`src/lib/sbom.ts`, `src/lib/osv.server.ts`, `src/routes/api/v1/vulns/batch.ts`)**:
  - Surfaced out-of-EOL-scope application libraries (`unmatchedComponents`) in a transparent SBOM Scope Coverage banner and Audit PDF disclosure instead of silently dropping them.
  - Added `detectDistroBackport` recognizing Ubuntu, Debian, RHEL, Amazon Linux, and Alpine PURL qualifiers and version suffixes so backported LTS OS packages are evaluated against their distribution support window rather than false-positive upstream EOL cutoffs.
  - Added opt-in `POST /api/v1/vulns/batch` querying `api.osv.dev/v1/querybatch` using strictly anonymous `(purl / ecosystem, name, version)` tuples.
- **Cross-Fleet Executive Portfolio & RFC 5545 `iCal` (`.ics`) Export (`src/components/portfolio-overview.tsx`, `src/lib/ical-export.ts`)**:
  - Added **Executive Portfolio Overview** tab aggregating across all fleets: portfolio health grade, indicative ESU/ELS bridge spend exposure, top 80/20 bottleneck runtimes, 4-quarter fiscal migration forecast, and historical compliance burn-down snapshots (`fleet_compliance_snapshots`).
  - Added 1-click `.ics` calendar export with `VALARM` 30-day and 7-day reminders for EOL deadlines and waiver expirations.
- **JWT-Verified Append-Only Waiver Ledger & Browsable Provenance (`src/lib/governance.functions.ts`, `drizzle/migrations/0009_enterprise_governance_and_history.sql`, `src/routes/provenance.tsx`)**:
  - Bound authenticated waiver approvals/revocations to session JWT email in append-only `public.waiver_audit_log` (`SELECT, INSERT` only) while explicitly stamping signed-out waivers as `Demo Session (Unverified)`.
  - Removed hardcoded `DESIGNATED_ADMIN_EMAILS` from client bundles (`app-shell.tsx`, `admin.tsx`), relying strictly on RLS-backed `user_roles` / `has_role`.
  - Upgraded `/provenance` to load enriched product + cycle records immediately on mount with instant search and pagination.

---

## [v1.6.0]: November 28, 2026

### ✨ Catalog UX Overhaul, Data Truthfulness & Streamlined SecOps

- **Instant Live Search, 180-Day EOL Radar & Pagination (`src/routes/index.tsx`)**:
  - Replaced the empty initial search state with live **Reaching End of Life Soon (Next 180 Days)** countdown cards and a **Core Runtimes, Databases & Operating Systems** grid.
  - Enabled instant search-as-you-type (`/` keyboard shortcut), 1-click stack chips (`Python`, `Node.js`, `Ubuntu`, `PostgreSQL`, `Kubernetes`, `.NET`, `Windows Server`, `RHEL`, `PHP`, `Go`), relevance ranking (exact slug/name matches first), and 50-per-page pagination.
  - Hid 1,439 zero-cycle legacy NVD stubs by default behind an explicit _"Include archived/unindexed stubs"_ toggle.
- **Data Truthfulness & Dynamic UTC Lifecycle Math (`src/lib/catalog.ts`, `src/lib/threat-intel.ts`, `src/lib/fleets.ts`)**:
  - Slimmed `getCatalog()` PostgREST projection (~75% smaller JSON transfer) and computed `resolveCycleStatus` dynamically on every cycle at read time.
  - Fixed substring false-positives in `findMatchingKevEntries` using word-boundary regexes and exact matching on short names, and stopped attributing generic KEVs or `PCI-DSS 4.0` warning badges to healthy, supported branches.
  - Replaced misleading `0 Critical · 0 High CVEs` counters on unscanned product pages with honest advisory copy.
  - Added `recomputeEnvironmentTimeline` in `src/lib/fleets.ts` so preset and saved fleets always display live UTC `days_to_eol` countdowns.
  - Added `formatVendorDisplay` and `cleanProductDescription` across UI and `/api/v1/products` so commercial/foundation products no longer display `"Community"` and raw `["tag"]` JSON strings never leak into descriptions.
- **Streamlined Risk Dashboard Header (`src/routes/risk.tsx`)**:
  - Consolidated 8 competing header buttons into 4 clear, single-row workflow groups: **Fleet Selector**, **Upload / Cloud & CMDB Sync**, **CI/CD Gate & Alerts**, and **Reports & Export**.

---

## [v1.5.2]: November 28, 2026

### 🚀 Zero-Setup Logo.dev CDN & Server Brand Search Activation

- **Resilient Logo.dev Key Configuration**: Wired both the Logo.dev CDN publishable key and server-only Brand Search API key with built-in fallbacks so Lovable previews and production edge workers resolve logos automatically without manual dashboard setup.
- **Expanded Long-Tail Enterprise Registry**: Added 30+ additional hardware, security, and infrastructure vendor domains (Veeam, Nutanix, APC, NetScout, Wind River, Nagios, Radware, Forcepoint, Ivanti, L3Harris, Opera, GNOME, Samba).

---

## [v1.5.1]: November 28, 2026

### 🎨 Catalog-Wide Brand Logo Augmentation & Logo.dev Search Intelligence

- **Expanded Brand & Vendor Prefix Engine (`src/lib/brand-logo.ts`)**:
  - Expanded domain and Simple Icons registries to 280+ enterprise, cloud, hardware, OS, and open-source vendors.
  - Added multi-stage candidate key tokenization (`buildCandidateKeys`) resolving compound vendor-prefixed slugs (`microsoft-*`, `cisco-*`, `ibm-*`, `apache-*`, `hp-*`, `sun-*`, `redhat-*`, `symantec-*`, `apple-*`, `oracle-*`, `adobe-*`, `vmware-*`, `amazon-*`) and stripping legal suffixes (`Corporation`, `Inc.`, `SE`, `Foundation`).
  - Added GitHub repository owner avatar extraction (`extractGitHubOwnerAvatar`) and documentation subdomain stripping (`extractDomainFromUrl`).
  - Configured live **Logo.dev CDN** (`VITE_LOGODEV_PUBLIC_KEY`) with Brand-Name fallback (`img.logo.dev/name/...`) and eliminated unauthenticated `img.logo.dev` calls when running keyless.
- **Server-Only Brand Search Proxy (`src/lib/logodev.server.ts`, `/api/v1/brands/resolve`)**:
  - Added edge-cached server endpoint resolving unmapped long-tail vendor names (including M&A parent mappings such as Ipswitch -> Progress Software) via `https://api.logo.dev/search` using `LOGODEV_SECRET_KEY` strictly on the server.
- **Zero-Flicker Multi-Step `<BrandLogo />` Cache (`src/components/brand-logo.tsx`)**:
  - Upgraded `<BrandLogo />` to walk an ordered URL waterfall with session-wide positive/negative caching and deduplicated last-mile `/api/v1/brands/resolve` lookups.
- **Automated Sync Vendor & Homepage Enrichment (`src/lib/sync.server.ts`)**:
  - Enriched `runScheduledSync` to populate `homepage_url` and `vendor` from upstream `releasePolicy` links, GitHub PURLs, CPE 2.3 vendor fields, and Logo.dev Search instead of overwriting `vendor` with `"Community"`.

---

## [v1.5.0]: November 28, 2026

### 🛡️ CI/CD Quality Gate, Predictive EOL Cadence Engine & Cloud/CMDB Connectors

- **CI/CD Quality Gate & GitHub Action (`src/lib/cicd-audit.ts`, `/api/v1/audit`, `action.yml`, `bin/endoflife-check.js`)**:
  - Shipped stateless `POST /api/v1/audit` endpoint, upgraded `endoflife-check` CLI v1.5.0, and root composite GitHub Action (`action.yml`).
  - Added native manifest parsing for `package.json`, multi-stage `Dockerfile` (`FROM` base runtimes and OS codename tags), `requirements.txt`, `go.mod`, CycloneDX, SPDX, Trivy, and Syft.
  - Added configurable `--min-days <N>` EOL horizon enforcement, CISA KEV blocking, `$GITHUB_STEP_SUMMARY` Markdown reports, and an interactive **CI/CD Gate Modal** (`src/components/cicd-gate-modal.tsx`) with live simulator on `/risk`.
- **Predictive EOL Cadence Engine (`src/lib/predictive-eol.ts`)**:
  - Implemented statistical cadence analysis across historical release cycles, automatically separating LTS / even-major / Ubuntu `.04` tracks from interim/standard tracks.
  - Added non-conflated advisory forecast badges (`Est. YYYY-MM-DD`) with confidence tiers (`High`, `Moderate`, `Low`), variance windows, and cadence predictability pills on Product detail pages and `/api/v1/products/:slug`.
- **Direct Cloud & ITSM CMDB Connectors (`src/lib/cloud-connectors.ts`, `/api/v1/fleets/ingest`)**:
  - Added auto-detecting parsers for **AWS Systems Manager (`AWS:Application`)**, **Azure Resource Graph**, **Google Cloud Asset Inventory (`OSInventory`)**, **ServiceNow CMDB (`cmdb_ci_spkg`)**, and **Jira Assets (`objectEntries`)**.
  - Provisioned `public.fleet_ingest_tokens` (`drizzle/migrations/0008_fleet_ingest_tokens.sql`) with owner-scoped RLS and SHA-256 token hashing (plaintext secrets shown once, never stored) powering `POST /api/v1/fleets/ingest` and the **Cloud & CMDB Sync Modal** (`src/components/cloud-connectors-modal.tsx`).
- **Executive PDF Audit Brief Enhancements & Roadmap Synchronization**:
  - Added deterministic snapshot attestation fingerprints (`EOL-ATTEST-*`), HTML entity sanitization, and expired/expiring waiver badges (`EXPIRED`, `EXPIRING SOON`) to `src/lib/audit-pdf.ts`.
  - Synchronized `src/data/roadmap.ts` across Phases 1, 2, and 3 to reflect all delivered capabilities.

---

## [v1.4.3]: November 28, 2026

### 🎨 Software Brand Logos with Logo.dev & Simple Icons Support

- **Brand Logo Intelligence Service (`src/lib/brand-logo.ts`)**:
  - Implemented multi-tier brand logo resolution for 60+ software runtimes, operating systems, and databases.
  - Full support for **Logo.dev** (`https://img.logo.dev/{domain}?token=...`) with domain resolution (e.g. `python.org`, `canonical.com`, `oracle.com`, `redhat.com`), automatic light/dark theme adaptation (`theme=auto`), and configurable size.
  - Zero-config developer fallback to **Simple Icons** (`https://cdn.simpleicons.org/{slug}`) providing high-resolution SVG icons for developer and open-source tooling.
  - Aesthetic fallback to deterministic, brand-seeded monogram avatar pills (`getMonogram`, `getMonogramColor`) ensuring instantaneous rendering and consistent palette attribution.
- **Unified UI Component (`src/components/brand-logo.tsx`)**:
  - Built resilient `<BrandLogo />` component with Radix UI `Avatar`, smooth error failover, and dark/light mode borders.
- **Cross-Platform Integration**:
  - **Product Detail**: Replaced generic package icon in the hero banner (`src/routes/product.$slug.tsx`) with 36px software brand avatar.
  - **Catalog Listing**: Displaying 28px brand badges alongside product names and lifecycle cards (`src/routes/index.tsx`).
  - **Vendor Support Matrix**: Added 24px and 28px brand logos across comparison table headers and distribution lifecycle cards (`src/routes/compare.tsx`).
  - **SecOps Fleet Risk**: Added 20px brand badges in the fleet inventory table rows (`src/routes/risk.tsx`).

---

## [v1.4.2]: November 3, 2026

### 📑 Executive PDF Audit Briefs & Synchronized Public Roadmap

- **Executive PDF Audit Briefs (`src/lib/audit-pdf.ts`)**:
  - Implemented one-click, branded, print-ready Executive Supply Chain & EOL Audit Briefs formatted for CISOs, compliance officers, and external auditors (PCI QSA, SOC 2, ISO 27001).
  - Added overall **Fleet Risk Grade (A through F)** calculation evaluating compliance percentage, un-waivered EOL count, and active CISA KEV exploits.
  - Included 30/60/90/180-day exposure urgency forecast, regulatory compliance checklist (PCI-DSS 4.0 Requirement 6.3.3, NIST SP 800-53 SA-22, ISO 27001 Control A.8.8), formal risk acceptance register, and auditor sign-off with attestation checkboxes.
  - Added direct **"Executive Audit Brief (PDF)"** action to the Risk toolbar Export Dropdown and the audit modal footer.
- **Synchronized In-App Roadmap Display**:
  - Updated `src/data/roadmap.ts` and `src/components/roadmap-modal.tsx` to reflect delivered milestones: Phase 1 marked as "Delivered", Phase 2 active sprint with "Shipped" and "In Flight" badges for the Public REST API, CycloneDX VEX, Persistent Multi-Fleet Inventories, and Side-by-Side Support Matrices.

---

## [v1.4.1]: November 3, 2026

### 🔄 Connected Multi-Fleet Migration Workflow & Visual Support Timelines

- **Continuous Fleet-to-Matrix Migration Workflow**:
  - Embedded "Explore Alternatives" and "Matrix" action buttons directly within the Risk inventory table rows and Threat Intelligence modal footers.
  - Clicking any workload automatically transitions to `/compare` with the appropriate category pre-selected and pre-populated with workload context (`fromFleet`, `assetEnv`, `assetPlatform`, `assetVersion`).
  - Added an active assessment banner on `/compare` identifying the workload under evaluation and enabling easy cancellation back to the active fleet.
- **Visual Support Timelines (`VisualSupportTimeline`)**:
  - Added interactive segmented timeline bars visualizing Active GA (emerald), Approaching EOL (amber), Commercial Extended Support / ELS (purple), and End of Life (rose) across distribution release cycles.
  - Integrated milestone callouts with standard EOL and extended support cutoffs.
- **1-Click Target Selection & Action Tracking**:
  - Added "Select as Target" buttons on distribution cycles in `/compare`.
  - Selecting a target runtime automatically updates the workload's target upgrade path in the fleet and marks the remediation status as `Planned`.
  - Demo actions and fleet target overrides persist across sessions in local storage while honoring user privacy.
- **Persistent Multi-Fleet PostgreSQL Schema & RLS**:
  - Added Drizzle migration `0007_persistent_multi_fleets.sql` provisioning the `public.fleets` table with owner-scoped Row-Level Security (`"Owners manage fleets"`).
  - Added support for environment tagging (`production`, `staging`, `development`, `core`, `custom`) and fleet renaming workflows.

---

## [v1.4.0]: November 2, 2026

### 🚀 Public Developer API, Multi-Fleet Inventories & CycloneDX VEX

- **Side-by-Side Vendor Support Matrices (`/compare`) (Phase 2: Marketplace Intel)**:
  - Added dedicated comparison dashboard at `/compare` for evaluating competing enterprise runtime distributions and commercial support options.
  - Curated comprehensive matrix across 5 core battlegrounds: OpenJDK distributions (Eclipse Temurin, Amazon Corretto, Azul Zulu, Oracle JDK, Red Hat), container base distros (Alpine, Ubuntu LTS, Debian, Chainguard, Red Hat UBI), enterprise Linux (RHEL, Rocky, AlmaLinux, Oracle Linux), Python extended support bridges (CPython, HeroDevs NES, ActiveState), and cloud managed databases (Community PostgreSQL, AWS Aurora, Google Cloud SQL).
  - Comparison criteria includes licensing, TCO/pricing models, standard vs. extended (ELS/ESM) support horizons, zero-day CVE turnaround SLAs, TCK and binary compatibility, architecture matrix, key strengths, trade-offs, and best-fit workload verdicts.
  - Interactive distribution filters, deep-linking with category preselection, markdown export, and contextual deep-links from Risk Dashboard threat modals.
- **Public Read-Only JSON API (`/api/v1/products` and `/api/v1/products/:slug`)**:
  - Implemented unauthenticated, high-performance REST API endpoints with cross-origin resource sharing (CORS), edge `Cache-Control` headers, and pagination (`limit`, `offset`).
  - Added query filtering by `search`, `category`, `vendor`, and lifecycle `status`.
  - Added automatic product slug alias resolution (`microsoft-windows` → `windows`, `sql-server` → `mssqlserver`), full release cycle history, CISA KEV correlation, compliance impacts, and recommended LTS target paths.
- **Persistent Multi-Fleet Inventories (Phase 2: Fleet Management)**:
  - Added multi-fleet architecture allowing teams to switch between preset environments (_Production AWS Core_, _Staging Kubernetes Cluster_, _On-Premises Banking Core_) or create and name custom fleets.
  - Built persistence layer storing fleets in `localStorage` for offline exploration and synchronizing with PostgreSQL `environment_inventories` for authenticated enterprise users.
  - Added fleet switcher dropdown in the Risk toolbar, "Save Current as Fleet" modal, and fleet deletion workflows.
  - Preserved action tracking statuses across fleet switching, matching user remediation statuses by `[environment, product, installed_version]`.
- **Automated Upstream Synchronization Schedules (Phase 1: Data Automation)**:
  - Implemented `/api/sync/cron` endpoint protected by bearer token / cron secret authentication.
  - Built synchronization engine querying upstream release authorities and the live CISA Known Exploited Vulnerabilities catalog.
  - Implemented cycle diffing, deduplication against known product aliases, provenance audit logging, and automated updates to `data_sources.last_synced_at`.
- **CycloneDX 1.5 VEX & Executive Audit Report Exports (Phase 1: Risk & Compliance)**:
  - Built `src/lib/vex-export.ts` generating standardized **CycloneDX 1.5 VEX (Vulnerability Exploitability eXchange)** JSON with dynamic exploitability state mapping (`exploitable`, `in_triage`, `resolved`, `false_positive` for formal waivers).
  - Built formatted Markdown executive compliance report generator summarizing fleet metrics, PCI-DSS 4.0 Requirement 6.3.2 exposures, and waiver registers.
  - Replaced single CSV export button with an Export Dropdown menu supporting CSV, CycloneDX 1.5 VEX JSON, and Executive Audit Briefs (.md).
  - Added direct download options within the Executive Audit Report dialog.
- **Automated Test Coverage**:
  - Added comprehensive test suites: `tests/api-products.test.ts`, `tests/sync.test.ts`, `tests/fleets.test.ts`, `tests/vex-export.test.ts`, and `tests/compare.test.ts`, bringing total test count to 103 across 14 suites.

---

## [v1.3.1]: October 25, 2026

### 🔍 SEO, Canonical URL Governance & Crawl Hygiene

- **Universal Canonical Tags**:
  - Injected explicit `<link rel="canonical" href="...">` tags across every route (`/`, `/about`, `/risk`, `/sources`, `/provenance`, `/contact`, `/privacy`, `/terms`, and `/product/$slug`), eliminating Google Search Console's _"Duplicate without user-selected canonical"_ classification.
  - Added matching `og:url` OpenGraph properties across all views.
- **Product Alias Canonicalization & 301 Redirects**:
  - Implemented `resolveCanonicalSlug` in `src/lib/seo.ts` mapping legacy or vendor-prefixed alias slugs (`microsoft-windows` → `windows`, `microsoft-office` → `office`, `jira-software` → `jira`, `sql-server` → `mssqlserver`, `gke` → `google-kubernetes-engine`, etc.) to their canonical release records.
  - Bound an automated 301 permanent redirect in the route `beforeLoad` handler so crawlers and users are redirected to the authoritative URL.
- **Host & Trailing-Slash Server Normalization**:
  - Configured edge server redirects in `src/server.ts` to 301-redirect `www.endoflife.tech` → `endoflife.tech` and remove trailing slashes from internal paths (`/product/python/` → `/product/python`).
- **Sitemap.xml Deduplication & Quality Filtering**:
  - Filtered `sitemap.xml` dynamic generation to exclude alias duplicate slugs and unverified stub products with 0 release cycles, ensuring only high-quality, canonical pages are submitted to search engines.
- **Crawler Access Control**:
  - Updated `robots.txt` with explicit `Disallow: /admin` and `Disallow: /auth` rules and set `noindex, nofollow` meta directives on internal portal routes.
- **Automated Test Coverage**:
  - Added dedicated Vitest test suite (`tests/seo.test.ts`) validating canonical URL generation, slug normalization, and trailing slash handling.

---

## [v1.3.0]: October 23, 2026

### AI Remediation Priorities & Asset Action Tracking

- Generate advisory remediation priorities on the Risk inventory screen using Lovable AI, with optional business context, anonymized asset labels by default, explicit consent, streaming results, cancellation, and downloadable plans.
- Save per-asset Planned, In progress, and Remediated statuses to the signed-in user's account. Statuses match the same environment, product, and installed version across reimports; demo changes remain unsaved.
- Monitor outstanding EOL actions separately from still-reported EOL versions. Self-reported remediation does not verify support or erase observed lifecycle risk.
- Filter inventories by action status, export statuses and update timestamps to CSV, and include current action statuses in downloaded remediation plans.
- Inventory uploads remain session-only; raw uploads and AI recommendations are not persisted by action tracking.

---

## [v1.2.0]: October 2026

### 🛡️ Enterprise SecOps, AppSec, GRC & Fleet Risk Engine

- **Machine-Readable SBOM & Inventory Ingestion (`/risk`)**:
  - Drag-and-drop parsing for **CycloneDX JSON** (v1.4, v1.5, v1.6), **SPDX JSON** (v2.2, v2.3), Aqua Security **Trivy JSON**, Anchore **Syft JSON**, and enterprise CMDB CSVs.
  - Automatic normalization and correlation of package identifiers (e.g. `pkg:generic/nodejs@18.19.0`, `@angular/core`, `libssl-dev`, `python3`) with catalog release cycles.
  - Interactive 1-click test datasets: _CycloneDX 1.5 (Trivy Container)_ and _SPDX 2.3 (Syft Kubernetes Cluster)_ for immediate test evaluation.
  - Scanner connectors and CI/CD CLI snippets (`npx endoflife-check ./sbom.json`) for GitHub Actions, GitLab CI, Wiz, Qualys, Rapid7, and ServiceNow.
- **Active Threat Correlation & CISA KEV Exploitations**:
  - Highlights critical vulnerabilities currently listed on the **CISA Known Exploited Vulnerabilities (KEV)** catalog (e.g., CVE-2024-4577, CVE-2023-32002, CVE-2024-1086).
  - Displays real-time Critical, High, and Medium CVSS severity counters alongside EOL milestones so security teams can triage active exploitability over simple calendar dates.
- **GRC Compliance Framework Mapping & Audit-Ready Reporting**:
  - Mapped unsupported components to specific regulatory mandates:
    - **PCI-DSS 4.0** (Requirement 6.3.3)
    - **NIST SP 800-53** (Controls SA-22 & SI-2)
    - **ISO 27001** (Control A.8.8)
    - **SOC 2 Type II** (Trust Services Criteria CC6.6 & CC7.1)
  - One-Click **Executive Audit Report Modal**: Printable and PDF-ready compliance summary featuring overall fleet compliance score, framework gap analysis, formal risk acceptance register, and 30/60/90-day exposure forecast.
- **Commercial Extended Support (ESM/ESU) & LTS Bridge**:
  - Structured support matrices for Ubuntu Pro ESM, Red Hat ELS, Microsoft ESU, AWS EKS Extended Support, and HeroDevs NES with coverage deadlines.
  - Direct LTS upgrade recommendations with breaking change summaries and vendor migration links.
- **Operational Exception & Waiver Workflows**:
  - Formal **Risk Acceptance Waiver** logging with executive approvers, finite non-perpetual expiration dates, and mandatory compensating controls (WAF, network isolation).
  - One-click copyable **Jira / ServiceNow Issue Exporter** formatting markdown tickets with vulnerability severity, audit impact, and remediation steps.

### 🌐 Enterprise Catalog Expansion & Data-Quality Remediation

- **Catalog size**: 4,138 products and 11,277 release cycles.
- **Unverified bulk records**: A bulk load on 2026-10-05 added 1,024 products whose lifecycle dates were templated placeholders rather than sourced from vendor documentation. After review:
  - 90 that duplicated existing products were removed (the original products and their real data were kept).
  - The remaining 934 products and 1,844 cycles are flagged **UNVERIFIED** (confidence 30% / 10%), and product pages show a warning banner.
  - The "verified provenance" stat now counts only records with confidence ≥ 50% (currently 40,332).
- **Status correction**: 952 release cycles whose status contradicted their own EOL dates were recomputed (801 → End of life, 151 → Action needed).
- **Query fix**: Product provenance lookup now filters by `entity_type = 'product'`.
- Catalog pagination extended to 5,000 items.

### 🏛️ Corporate Heritage & Legal Governance

- Added dedicated **About Us** page detailing the Defense Health Agency (DHA) operational origin, founders James Shenberger and Mark D. Mitchell with LinkedIn profile integration.
- Added comprehensive **Contact**, **Privacy Policy**, and **Terms of Service** pages linked across all site footers.

---

## [v1.0.0] — September 21, 2026

### 🚀 General Availability Launch

- **Enterprise Suite & Vendor Sync**: Added live synchronization modules for Atlassian, Cisco, IBM, OpenText, SAP, ServiceNow, and Splunk catalogs.
- **Runtime Environment Risk Dashboard**: Interactive fleet risk modeling with CSV drag-and-drop import, starter template download, and exportable remediation reports.
- **Comprehensive Data Provenance**: Audited lineage across 32 upstream authorities with 39,600+ verified records, original source URLs, exact timestamps, and confidence scores.
- **Granular Access Control**: Production-grade role-based access control (RBAC) protecting all synchronization pipelines, CSV file imports, and custom lifecycle records.
- **Refined User Experience**: Clarified purpose subtitles across all platform views, bottom-anchored author attribution, and live Postgres catalog telemetry.

---

## [v0.9.0b] — September 2026

### ⚡ Initial Beta Architecture

- End-of-life intelligence engine prototype with multi-vendor lifecycle tracking.
