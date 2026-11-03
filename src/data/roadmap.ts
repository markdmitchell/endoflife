export interface RoadmapItem {
  title: string;
  description: string;
  tag?: string;
  status: "completed" | "in-progress" | "planned" | "exploring";
}

export interface RoadmapPhase {
  phase: string;
  timeline: string;
  theme: string;
  badge: string;
  status: "completed" | "active" | "upcoming";
  items: RoadmapItem[];
}

export const ROADMAP_PHASES: RoadmapPhase[] = [
  {
    phase: "Phase 1",
    timeline: "Delivered (v1.0 – v1.4)",
    theme: "Operational Automation, Public API & Compliance",
    badge: "Delivered",
    status: "completed",
    items: [
      {
        title: "Automated Upstream Synchronization Schedules",
        description:
          "Automated background cron triggers querying upstream release authorities and CISA KEV feeds with cycle diffing, deduplication, and provenance audit logging.",
        tag: "Data Automation",
        status: "completed",
      },
      {
        title: "Public Read-Only JSON API (/api/v1/products)",
        description:
          "Unauthenticated, high-speed REST endpoints (/api/v1/products and /api/v1/products/:slug) with CORS, edge caching, cycle timelines, and CISA KEV correlation.",
        tag: "Developer API",
        status: "completed",
      },
      {
        title: "CycloneDX 1.5 VEX & Advanced Risk Exports",
        description:
          "Machine-readable CycloneDX 1.5 Vulnerability Exploitability eXchange (VEX) JSON and formatted Markdown executive compliance briefs reflecting active waivers.",
        tag: "Risk & Compliance",
        status: "completed",
      },
      {
        title: "Release Notes & Interactive Roadmap Modals",
        description:
          "In-app governance modals surfacing platform version milestones and transparent architectural direction.",
        tag: "User Experience",
        status: "completed",
      },
    ],
  },
  {
    phase: "Phase 2",
    timeline: "Current Sprint (v1.4 – v1.5)",
    theme: "Fleet Management & Decision Intelligence",
    badge: "Active",
    status: "active",
    items: [
      {
        title: "Software Bill of Materials (SBOM) Ingestion",
        description:
          "Drag-and-drop parsing for CycloneDX JSON, SPDX JSON, Trivy, and CMDB CSV inventories with instant container and cluster risk evaluation.",
        tag: "Cybersecurity",
        status: "completed",
      },
      {
        title: "Persistent Multi-Fleet Inventories",
        description:
          "Dedicated PostgreSQL fleets table with Row-Level Security (RLS), environment tagging (production, staging, development, core), and multi-fleet switching.",
        tag: "Fleet Management",
        status: "completed",
      },
      {
        title: "Proactive EOL Alerts (Slack, Teams, Discord)",
        description:
          "Saved monitoring preferences, hourly milestone checks, waiver suppression, encrypted webhook credentials, and delivery history.",
        tag: "Alerts & Webhooks",
        status: "completed",
      },
      {
        title: "Side-by-Side Vendor Support Matrices (/compare)",
        description:
          "Cross-vendor comparison across OpenJDK, containers, enterprise Linux, Python, and cloud databases with visual support timeline bars and 1-click migration target selection.",
        tag: "Marketplace Intel",
        status: "completed",
      },
      {
        title: "Executive PDF Audit Briefs & Compliance Attestation",
        description:
          "One-click branded executive audit summaries with supply chain health grades (A–F), EOL exposure breakdown, waiver registers, and signed auditor attestations.",
        tag: "Executive Reporting",
        status: "in-progress",
      },
    ],
  },
  {
    phase: "Phase 3",
    timeline: "Months 4–6",
    theme: "Advanced Intelligence & Enterprise Connectors",
    badge: "Future Vision",
    status: "upcoming",
    items: [
      {
        title: "CI/CD Quality Gate & Automated Scanner (GitHub Action / CLI)",
        description:
          "Official GitHub Action (`endoflife-checker-action`) and CLI exit codes auditing dependencies against /api/v1/products to stop unsupported packages in pull requests.",
        tag: "DevSecOps",
        status: "planned",
      },
      {
        title: "Predictive EOL Cadence Engine",
        description:
          "Statistical modeling evaluating historical support durations and vendor cadences to forecast likely EOL dates before official deprecation announcements.",
        tag: "Predictive AI",
        status: "exploring",
      },
      {
        title: "Bi-directional ITSM / CMDB Synchronization",
        description:
          "Enterprise connectors to automatically ingest runtime packages directly from AWS Systems Manager, Azure Resource Graph, ServiceNow, and Jira Assets.",
        tag: "Enterprise Integrations",
        status: "exploring",
      },
      {
        title: "ECMA-428 CLE Compliance Validator",
        description:
          "Interactive compliance checker auditing vendor lifecycle metadata against the ECMA-428 Common Lifecycle Enumeration standard.",
        tag: "Standards & Governance",
        status: "planned",
      },
    ],
  },
];
