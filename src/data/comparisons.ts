export interface MatrixVersionCycle {
  version: string;
  lifecycleStatus: "active" | "approaching_eol" | "extended" | "end_of_life";
  eolDate: string;
  extendedUntil?: string;
  notes?: string;
}

export interface MatrixVendor {
  id: string;
  name: string;
  vendor: string;
  tagline: string;
  badge?: string;
  license: string;
  pricingModel:
    | "Free & Open Source"
    | "Free for Commercial Use"
    | "Tiered / Support Subscription"
    | "Commercial License Required";
  pricingDetail: string;
  standardSupportWindow: string;
  extendedSupportHorizon: string;
  zeroDayPatchSla: string;
  tckCertified: boolean;
  architectures: string[];
  compatibilityNotes: string;
  keyStrengths: string[];
  keyTradeoffs: string[];
  bestFitUseCase: string;
  vendorUrl: string;
  supportedVersions: MatrixVersionCycle[];
}

export interface ComparisonCategory {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  migrationContext: string;
  vendors: MatrixVendor[];
}

export const COMPARISON_CATEGORIES: ComparisonCategory[] = [
  {
    id: "openjdk",
    title: "OpenJDK Distributions & Commercial JVMs",
    shortTitle: "OpenJDK Runtimes",
    description:
      "Compare LTS schedules, TCK compliance, quarterly security patch turnarounds, and commercial extension horizons across major Java distributions.",
    migrationContext:
      "When evaluating Java 8, 11, 17, or 21 LTS migrations, platform teams must balance zero-cost community binaries against guaranteed multi-year patch SLAs and commercial bridge options.",
    vendors: [
      {
        id: "temurin",
        name: "Eclipse Temurin (Adoptium)",
        vendor: "Eclipse Foundation",
        tagline: "Vendor-neutral, community-governed OpenJDK default.",
        badge: "Recommended FOSS",
        license: "GPLv2 with Classpath Exception",
        pricingModel: "Free & Open Source",
        pricingDetail:
          "100% Free for production and container workloads under the Eclipse Foundation.",
        standardSupportWindow:
          "Aligned with upstream OpenJDK LTS cycles (~4-6 years free updates).",
        extendedSupportHorizon:
          "Best-effort community builds while upstream updates are maintained.",
        zeroDayPatchSla: "Usually builds within 24-48 hours of upstream quarterly CPU release tag.",
        tckCertified: true,
        architectures: ["x86_64", "aarch64", "armhf", "ppc64le", "s390x", "Windows", "macOS"],
        compatibilityNotes:
          "Full drop-in binary replacement for Oracle HotSpot JVM; 100% Java SE TCK certified.",
        keyStrengths: [
          "Zero commercial lock-in with multi-vendor backing (IBM, Microsoft, Red Hat).",
          "Ubiquitous in Docker Official Images and CI/CD pipelines.",
          "Rigorous AQAvit quality and performance test verification.",
        ],
        keyTradeoffs: [
          "No commercial SLA or guaranteed phone/ticket support from Eclipse.",
          "Post-community EOL builds depend on volunteer/vendor contributions.",
        ],
        bestFitUseCase:
          "Default general-purpose production standard for cloud-native containers and enterprise microservices.",
        vendorUrl: "https://adoptium.net/temurin/",
        supportedVersions: [
          {
            version: "Java 8",
            lifecycleStatus: "active",
            eolDate: "2026-11-30",
            extendedUntil: "2026-11-30",
          },
          {
            version: "Java 11",
            lifecycleStatus: "active",
            eolDate: "2027-10-31",
            extendedUntil: "2027-10-31",
          },
          {
            version: "Java 17",
            lifecycleStatus: "active",
            eolDate: "2027-10-31",
            extendedUntil: "2027-10-31",
          },
          {
            version: "Java 21",
            lifecycleStatus: "active",
            eolDate: "2029-12-31",
            extendedUntil: "2029-12-31",
          },
        ],
      },
      {
        id: "corretto",
        name: "Amazon Corretto",
        vendor: "Amazon Web Services",
        tagline: "Production-ready, multi-platform OpenJDK distribution by AWS.",
        badge: "Best for AWS",
        license: "GPLv2 with Classpath Exception",
        pricingModel: "Free for Commercial Use",
        pricingDetail: "100% Free with no licensing fees on AWS and external infrastructure.",
        standardSupportWindow: "Long-term support guaranteed by AWS; quarterly CPU releases.",
        extendedSupportHorizon: "Java 8 supported until June 2026; Java 11 through Sept 2027.",
        zeroDayPatchSla:
          "Rapid zero-day security patch deployment integrated directly into AWS fleet.",
        tckCertified: true,
        architectures: ["x86_64", "aarch64", "Windows", "macOS", "Linux (glibc & musl)"],
        compatibilityNotes:
          "Certified drop-in replacement with performance enhancements tuned for Graviton (ARM64).",
        keyStrengths: [
          "Included in AWS Support plans at no additional fee.",
          "Pre-installed and optimized across Amazon Linux, ECS, EKS, and AWS Lambda.",
          "Native Alpine Linux / musl container builds available.",
        ],
        keyTradeoffs: [
          "Governance controlled primarily by Amazon rather than a community consortium.",
          "Bug fixes land upstream, but roadmap aligns closely with AWS priorities.",
        ],
        bestFitUseCase:
          "Workloads hosted on AWS EC2, ECS, EKS, Lambda, or utilizing AWS Graviton processors.",
        vendorUrl: "https://aws.amazon.com/corretto/",
        supportedVersions: [
          { version: "Java 8", lifecycleStatus: "active", eolDate: "2026-06-30" },
          { version: "Java 11", lifecycleStatus: "active", eolDate: "2027-09-30" },
          { version: "Java 17", lifecycleStatus: "active", eolDate: "2027-10-31" },
          { version: "Java 21", lifecycleStatus: "active", eolDate: "2029-10-31" },
        ],
      },
      {
        id: "zulu",
        name: "Azul Zulu Enterprise",
        vendor: "Azul Systems",
        tagline: "Extended lifecycle longevity with mission-critical enterprise SLAs.",
        badge: "Longest Horizon",
        license: "GPLv2 with CE (Free Community) / Commercial SLA",
        pricingModel: "Tiered / Support Subscription",
        pricingDetail: "Free community builds; paid commercial subscriptions per server/desktop.",
        standardSupportWindow:
          "Free community builds match OpenJDK; commercial extends far beyond.",
        extendedSupportHorizon:
          "Java 8 supported until Dec 2030; Java 11 through Sept 2032; Java 17 to 2033.",
        zeroDayPatchSla: "Strict 24-48hr turnaround on critical zero-day CVEs and CPU patches.",
        tckCertified: true,
        architectures: [
          "x86_64",
          "aarch64",
          "arm32",
          "ppc64le",
          "sparc",
          "Windows",
          "macOS",
          "Linux",
        ],
        compatibilityNotes:
          "100% compliant with Java SE specifications; widest legacy architecture support.",
        keyStrengths: [
          "Longest declared support windows in the Java ecosystem (up to 2035).",
          "Dedicated 24/7/365 engineering escalation and indemnification.",
          "Drop-in CRaC (Coordinated Restore at Checkpoint) support for near-instant warmup.",
        ],
        keyTradeoffs: [
          "Commercial extended support requires paid enterprise contract.",
          "Free community tier does not include private security CVE alerts.",
        ],
        bestFitUseCase:
          "Regulated enterprise environments (FinTech, Healthcare) unable to upgrade Java 8/11 before 2026.",
        vendorUrl: "https://www.azul.com/products/core/",
        supportedVersions: [
          {
            version: "Java 8",
            lifecycleStatus: "extended",
            eolDate: "2030-12-31",
            extendedUntil: "2030-12-31",
          },
          {
            version: "Java 11",
            lifecycleStatus: "extended",
            eolDate: "2032-09-30",
            extendedUntil: "2032-09-30",
          },
          {
            version: "Java 17",
            lifecycleStatus: "active",
            eolDate: "2033-09-30",
            extendedUntil: "2033-09-30",
          },
          {
            version: "Java 21",
            lifecycleStatus: "active",
            eolDate: "2035-09-30",
            extendedUntil: "2035-09-30",
          },
        ],
      },
      {
        id: "oracle-jdk",
        name: "Oracle JDK",
        vendor: "Oracle Corporation",
        tagline: "Official reference implementation with Oracle No-Fee / OTN licensing.",
        badge: "Oracle Native",
        license: "Oracle No-Fee Terms and Conditions (NFTC) / Java SE Subscription",
        pricingModel: "Commercial License Required",
        pricingDetail:
          "Free under NFTC for 1 year after subsequent LTS release; paid employee-metric subscription thereafter.",
        standardSupportWindow:
          "Free quarterly updates for 3 years per LTS; commercial subscription thereafter.",
        extendedSupportHorizon:
          "Long-term commercial Extended Support through 2030+ with Oracle Support.",
        zeroDayPatchSla:
          "Primary originator of OpenJDK Quarterly CPU and emergency security alerts.",
        tckCertified: true,
        architectures: ["x86_64", "aarch64", "Windows", "macOS", "Linux"],
        compatibilityNotes: "The authoritative Java SE reference implementation.",
        keyStrengths: [
          "Origin of standard Java features and upstream compiler innovations.",
          "Integrated into Oracle Cloud Infrastructure (OCI) with zero licensing charge.",
          "First-tier support for Oracle Database JDBC, WebLogic, and ERP suites.",
        ],
        keyTradeoffs: [
          "License shifts from free (NFTC) to commercial OTN requiring paid subscription.",
          "Employee-count enterprise pricing model can be cost-prohibitive at scale.",
        ],
        bestFitUseCase:
          "Oracle Enterprise Cloud customers or teams running on-premises WebLogic/Oracle Database applications.",
        vendorUrl: "https://www.oracle.com/java/",
        supportedVersions: [
          {
            version: "Java 8",
            lifecycleStatus: "extended",
            eolDate: "2030-12-31",
            notes: "Commercial OTN required",
          },
          {
            version: "Java 11",
            lifecycleStatus: "extended",
            eolDate: "2032-01-31",
            notes: "Commercial OTN required",
          },
          {
            version: "Java 17",
            lifecycleStatus: "active",
            eolDate: "2024-09-30",
            notes: "NFTC free window ended; OTN active",
          },
          {
            version: "Java 21",
            lifecycleStatus: "active",
            eolDate: "2026-09-30",
            notes: "Free NFTC until Sept 2026",
          },
        ],
      },
      {
        id: "redhat-openjdk",
        name: "Red Hat OpenJDK",
        vendor: "Red Hat (IBM)",
        tagline: "Enterprise Linux integrated OpenJDK with mission-critical SLA.",
        badge: "Best for RHEL",
        license: "GPLv2 with Classpath Exception",
        pricingModel: "Tiered / Support Subscription",
        pricingDetail:
          "Included with Red Hat Enterprise Linux and OpenShift subscriptions; free on Windows/containers.",
        standardSupportWindow: "Aligned with RHEL 10-year enterprise lifecycle.",
        extendedSupportHorizon:
          "Full backporting and ELS coverage through Red Hat Enterprise Linux channels.",
        zeroDayPatchSla:
          "Fast CVE backport turnaround with major leadership in OpenJDK security vulnerability group.",
        tckCertified: true,
        architectures: ["x86_64", "aarch64", "ppc64le", "s390x", "Windows"],
        compatibilityNotes:
          "100% Java SE TCK certified with deep glibc, systemd, and OpenShift optimizations.",
        keyStrengths: [
          "Major upstream maintainer of OpenJDK 8 and OpenJDK 11 update projects.",
          "Native container integration in Red Hat Universal Base Image (UBI).",
          "Enterprise compliance certifications (FIPS 140-2 mode on RHEL).",
        ],
        keyTradeoffs: [
          "Commercial enterprise SLA requires active RHEL or OpenShift subscription.",
          "Release cadence closely coupled to Red Hat enterprise release policies.",
        ],
        bestFitUseCase:
          "Workloads running on Red Hat Enterprise Linux, OpenShift, or IBM Cloud platforms.",
        vendorUrl: "https://access.redhat.com/products/openjdk",
        supportedVersions: [
          { version: "Java 8", lifecycleStatus: "active", eolDate: "2026-11-30" },
          { version: "Java 11", lifecycleStatus: "active", eolDate: "2027-10-31" },
          { version: "Java 17", lifecycleStatus: "active", eolDate: "2027-10-31" },
          { version: "Java 21", lifecycleStatus: "active", eolDate: "2029-12-31" },
        ],
      },
    ],
  },
  {
    id: "containers",
    title: "Container Base OS & Minimal Distributions",
    shortTitle: "Container Base OS",
    description:
      "Evaluate image footprint, libc compatibility (glibc vs. musl), CVE exposure windows, and enterprise maintenance cycles for Docker and Kubernetes workloads.",
    migrationContext:
      "Choosing a base image involves balancing image size and attack surface against libc compatibility for Python/Node C-extensions, package update frequency, and long-term security backports.",
    vendors: [
      {
        id: "ubuntu-lts",
        name: "Ubuntu LTS (Noble / Jammy)",
        vendor: "Canonical",
        tagline: "The industry standard for developer compatibility and hardware support.",
        badge: "Broadest Ecosystem",
        license: "Open Source (GPL, Apache, MIT mix)",
        pricingModel: "Free & Open Source",
        pricingDetail:
          "Free community base images; optional Ubuntu Pro subscription for 10-12 year ESM coverage.",
        standardSupportWindow: "5 years standard public security updates per LTS release.",
        extendedSupportHorizon:
          "Up to 10-12 years through Ubuntu Pro Expanded Security Maintenance (ESM).",
        zeroDayPatchSla:
          "Dedicated Canonical Security Team with automated OVAL and USN security feeds.",
        tckCertified: true,
        architectures: ["x86_64", "aarch64", "armhf", "ppc64le", "s390x", "RISC-V"],
        compatibilityNotes:
          "Full GNU C Library (glibc) standard. Zero compatibility friction for wheels or native binaries.",
        keyStrengths: [
          "Near 100% binary compatibility with Python C-extensions, PyTorch, Node.js, and CUDA.",
          "Chiseled Ubuntu images offer distroless-style < 20MB footprints with glibc.",
          "Massive precompiled package archive with apt repository.",
        ],
        keyTradeoffs: [
          "Standard base images (28-75 MB) are larger than Alpine or distroless.",
          "Unused utilities in standard base can trigger scanner findings without Ubuntu Pro.",
        ],
        bestFitUseCase:
          "Python, AI/ML (CUDA), Node.js, and enterprise Java applications needing hassle-free glibc binaries.",
        vendorUrl: "https://ubuntu.com/containers",
        supportedVersions: [
          {
            version: "20.04 LTS (Focal)",
            lifecycleStatus: "approaching_eol",
            eolDate: "2025-04-02",
            extendedUntil: "2030-04-02",
          },
          {
            version: "22.04 LTS (Jammy)",
            lifecycleStatus: "active",
            eolDate: "2027-04-01",
            extendedUntil: "2032-04-01",
          },
          {
            version: "24.04 LTS (Noble)",
            lifecycleStatus: "active",
            eolDate: "2029-04-25",
            extendedUntil: "2036-04-25",
          },
        ],
      },
      {
        id: "alpine-linux",
        name: "Alpine Linux",
        vendor: "Alpine Linux Project",
        tagline: "Ultra-compact, security-oriented Linux container distribution.",
        badge: "Smallest Size",
        license: "Open Source (GPLv2, MIT, BSD)",
        pricingModel: "Free & Open Source",
        pricingDetail: "100% Free and open-source community distribution.",
        standardSupportWindow: "2 years per release branch (releases every 6 months).",
        extendedSupportHorizon:
          "No formal extended support; requires upgrading base image every 1-2 years.",
        zeroDayPatchSla: "Active community maintainers releasing fixes via apk package manager.",
        tckCertified: false,
        architectures: ["x86_64", "aarch64", "armhf", "x86", "s390x", "ppc64le"],
        compatibilityNotes:
          "Uses musl libc and busybox instead of GNU coreutils. C-extensions and prebuilt binaries may require recompilation or gcompat.",
        keyStrengths: [
          "Tiny compressed footprint (~3.3 MB compressed, ~7.5 MB extracted).",
          "Minimal default software stack dramatically reduces vulnerability attack surface.",
          "Fast container pull, cold boot, and CI pipeline transfer times.",
        ],
        keyTradeoffs: [
          "musl libc incompatibility can break Python wheels (manylinux vs. musllinux) and DNS resolution.",
          "Short 2-year lifecycle requires frequent base image refactoring.",
        ],
        bestFitUseCase:
          "Go, Rust, and statically compiled binaries where minimal image footprint and fast deployments are paramount.",
        vendorUrl: "https://alpinelinux.org/",
        supportedVersions: [
          { version: "3.19", lifecycleStatus: "approaching_eol", eolDate: "2025-11-01" },
          { version: "3.20", lifecycleStatus: "active", eolDate: "2026-05-01" },
          { version: "3.21", lifecycleStatus: "active", eolDate: "2026-11-01" },
        ],
      },
      {
        id: "debian-stable",
        name: "Debian GNU/Linux (Bookworm / Bullseye)",
        vendor: "Debian Project",
        tagline: "The rock-solid universal operating system foundation.",
        badge: "Maximum Stability",
        license: "Debian Free Software Guidelines (DFSG)",
        pricingModel: "Free & Open Source",
        pricingDetail: "100% Free non-profit community operating system.",
        standardSupportWindow: "Approximately 3 years of main Debian Security updates per release.",
        extendedSupportHorizon: "Extended to ~5 years total via Debian LTS community initiative.",
        zeroDayPatchSla:
          "Conservative security backports prioritizing API/ABI stability over new features.",
        tckCertified: true,
        architectures: ["x86_64", "aarch64", "armhf", "ppc64le", "s390x", "mips64el"],
        compatibilityNotes:
          "Full GNU glibc baseline. Highest binary stability and package curation standard.",
        keyStrengths: [
          "Exceptional package stability with minimal regressions between security updates.",
          "Debian slim variants (~30 MB) offer high compatibility with reduced size.",
          "Decades of community governance with no corporate controlling entity.",
        ],
        keyTradeoffs: [
          "Conservative software versions (packages remain frozen throughout release life).",
          "Lifecycle between releases is slightly shorter than Ubuntu LTS (5 vs. 10 years).",
        ],
        bestFitUseCase:
          "Mission-critical applications where rock-solid stability and verified FOSS package provenance are required.",
        vendorUrl: "https://www.debian.org/",
        supportedVersions: [
          {
            version: "11 (Bullseye)",
            lifecycleStatus: "approaching_eol",
            eolDate: "2026-06-30",
            notes: "Debian LTS active",
          },
          { version: "12 (Bookworm)", lifecycleStatus: "active", eolDate: "2028-06-10" },
          {
            version: "13 (Trixie)",
            lifecycleStatus: "active",
            eolDate: "2030-06-01",
            notes: "Target release 2025",
          },
        ],
      },
      {
        id: "chainguard",
        name: "Chainguard Images",
        vendor: "Chainguard",
        tagline: "Secure-by-default, distroless minimal container images with zero known CVEs.",
        badge: "Zero-CVE Guarantee",
        license: "Commercial Subscription / Open Source Developer tier",
        pricingModel: "Tiered / Support Subscription",
        pricingDetail:
          "Free public developer catalog; paid commercial subscription for SLAs, older versions, and compliance.",
        standardSupportWindow:
          "Continuous rolling rebuilds with automated upstream vulnerability patch application.",
        extendedSupportHorizon:
          "Multi-year commercial backports and SBOM attestation under Enterprise tiers.",
        zeroDayPatchSla: "Patches deployed rapidly; SLA for zero known CVEs in production catalog.",
        tckCertified: true,
        architectures: ["x86_64", "aarch64"],
        compatibilityNotes:
          "Distroless architecture (no shell or package manager by default in production images).",
        keyStrengths: [
          "Industry leader in eliminating scanner noise and false-positive CVE alerts.",
          "Every image includes cryptographically signed SLSA-provenance and CycloneDX SBOMs.",
          "Compliant with US Executive Order 14028 and FedRAMP high-assurance controls.",
        ],
        keyTradeoffs: [
          "Commercial enterprise pricing required for older pinned versions and private registries.",
          "Absence of bash/sh package tools requires multi-stage Docker build refactoring.",
        ],
        bestFitUseCase:
          "Zero-trust environments, federal/financial compliance regimes, and teams blocked by vulnerability backlog noise.",
        vendorUrl: "https://www.chainguard.dev/",
        supportedVersions: [
          {
            version: "Continuous Rolling (Latest)",
            lifecycleStatus: "active",
            eolDate: "2028-12-31",
            notes: "Automated daily patch regeneration",
          },
          {
            version: "Enterprise LTS Pinned",
            lifecycleStatus: "extended",
            eolDate: "2027-12-31",
            notes: "Commercial subscription required",
          },
        ],
      },
      {
        id: "redhat-ubi",
        name: "Red Hat Universal Base Image (UBI)",
        vendor: "Red Hat",
        tagline: "Enterprise Linux reliability engineered for containerized application tiers.",
        badge: "RHEL Compatible",
        license: "Red Hat UBI End User License Agreement (Free redistribution)",
        pricingModel: "Free for Commercial Use",
        pricingDetail:
          "Free to build, run, and redistribute on any infrastructure (AWS, Azure, Kubernetes, etc.).",
        standardSupportWindow: "Tracks underlying RHEL version lifecycle (up to 10 years).",
        extendedSupportHorizon:
          "Extended support available with commercial Red Hat OpenShift / RHEL subscriptions.",
        zeroDayPatchSla:
          "Enterprise Red Hat Product Security team backports with OVAL definitions.",
        tckCertified: true,
        architectures: ["x86_64", "aarch64", "ppc64le", "s390x"],
        compatibilityNotes:
          "Complete RHEL userspace binary compatibility with glibc and RPM ecosystem.",
        keyStrengths: [
          "Fully redistributable without requiring Red Hat subscriptions on worker nodes.",
          "UBI-micro and UBI-minimal variants offer reduced footprints (~35 MB).",
          "Seamless support escalation path to full Red Hat commercial support.",
        ],
        keyTradeoffs: [
          "Package repository is restricted to curated UBI subset unless attached to paid RHEL entitlement.",
          "Image size for standard UBI is relatively heavy (~75-85 MB).",
        ],
        bestFitUseCase:
          "Enterprise IT stacks deploying to Kubernetes or OpenShift wanting RHEL compatibility without node licensing costs.",
        vendorUrl: "https://www.redhat.com/en/technologies/linux-platforms/enterprise-linux/ubi",
        supportedVersions: [
          { version: "UBI 8", lifecycleStatus: "active", eolDate: "2029-05-31" },
          { version: "UBI 9", lifecycleStatus: "active", eolDate: "2032-05-31" },
        ],
      },
    ],
  },
  {
    id: "enterprise-linux",
    title: "Enterprise Linux Operating Systems",
    shortTitle: "Enterprise Linux",
    description:
      "Compare binary compatibility, 10-to-14 year extended lifecycles, kernel live patching, and governance models across enterprise Linux distributions.",
    migrationContext:
      "Following the CentOS Linux transition, organizations running host operating systems must evaluate downstream rebuilds versus certified commercial platforms for their core infrastructure.",
    vendors: [
      {
        id: "rhel",
        name: "Red Hat Enterprise Linux (RHEL)",
        vendor: "Red Hat (IBM)",
        tagline: "The world's leading enterprise Linux application platform.",
        badge: "Enterprise Standard",
        license: "GPLv2 and commercial subscription",
        pricingModel: "Commercial License Required",
        pricingDetail:
          "Paid subscription based on physical cores or virtual instances; free individual developer subscriptions.",
        standardSupportWindow:
          "10-year standard lifecycle (5 years Full Support + 5 years Maintenance Support).",
        extendedSupportHorizon:
          "Extended Life Cycle Support (ELS) extends total support horizon up to 14 years.",
        zeroDayPatchSla:
          "Industry benchmark for security triage, kernel live patching (kpatch), and CVSS scoring.",
        tckCertified: true,
        architectures: ["x86_64", "aarch64", "ppc64le", "s390x"],
        compatibilityNotes:
          "The authoritative upstream standard for Enterprise Linux binary compatibility.",
        keyStrengths: [
          "Widest independent software vendor (ISV) certifications (SAP HANA, Oracle, SAS).",
          "Certified FIPS 140-2/3 cryptographic modules and Common Criteria validation.",
          "Integrated Red Hat Insights for automated vulnerability remediation.",
        ],
        keyTradeoffs: [
          "Higher total cost of ownership compared to community downstream rebuilds.",
          "Restricted public source git repos (now hosted primarily through CentOS Stream).",
        ],
        bestFitUseCase:
          "Production workloads requiring certified vendor support, hardware vendor indemnification, and formal regulatory compliance.",
        vendorUrl: "https://www.redhat.com/en/technologies/linux-platforms/enterprise-linux",
        supportedVersions: [
          {
            version: "RHEL 7",
            lifecycleStatus: "extended",
            eolDate: "2024-06-30",
            extendedUntil: "2028-06-30",
            notes: "ELS active",
          },
          {
            version: "RHEL 8",
            lifecycleStatus: "active",
            eolDate: "2029-05-31",
            extendedUntil: "2032-05-31",
          },
          {
            version: "RHEL 9",
            lifecycleStatus: "active",
            eolDate: "2032-05-31",
            extendedUntil: "2035-05-31",
          },
        ],
      },
      {
        id: "rocky-linux",
        name: "Rocky Linux",
        vendor: "Rocky Enterprise Software Foundation (RESF)",
        tagline:
          "Community enterprise operating system designed to be 100% bug-for-bug compatible with RHEL.",
        badge: "Top CentOS Alternative",
        license: "Open Source (BSD, GPL)",
        pricingModel: "Free & Open Source",
        pricingDetail: "100% Free with community governance through Public Interest Management.",
        standardSupportWindow:
          "Matches upstream 10-year lifecycle schedule at zero licensing cost.",
        extendedSupportHorizon:
          "Commercial extended support available through CIQ (Continuous Information Qualified).",
        zeroDayPatchSla: "Rapid build-and-publish automation following upstream package release.",
        tckCertified: true,
        architectures: ["x86_64", "aarch64", "ppc64le", "s390x"],
        compatibilityNotes:
          "1:1 binary compatible with Red Hat Enterprise Linux; supports migrate2rocky script.",
        keyStrengths: [
          "Founded by original CentOS co-founder Gregory Kurtzer.",
          "Charter designed to prevent corporate buyout or trademark privatization.",
          "Official cloud marketplace images available on AWS, Azure, and Google Cloud.",
        ],
        keyTradeoffs: [
          "No native indemnification without third-party commercial contract (CIQ).",
          "Downstream rebuild model introduces minor lag during major point release builds.",
        ],
        bestFitUseCase:
          "Direct drop-in replacement for CentOS Linux and RHEL in cost-conscious enterprise and HPC clusters.",
        vendorUrl: "https://rockylinux.org/",
        supportedVersions: [
          { version: "Rocky 8", lifecycleStatus: "active", eolDate: "2029-05-31" },
          { version: "Rocky 9", lifecycleStatus: "active", eolDate: "2032-05-31" },
        ],
      },
      {
        id: "almalinux",
        name: "AlmaLinux",
        vendor: "AlmaLinux OS Foundation",
        tagline: "Forever-free 501(c)(6) community Linux with ABI binary compatibility.",
        badge: "Community Governed",
        license: "Open Source (GPL and open source mix)",
        pricingModel: "Free & Open Source",
        pricingDetail:
          "100% Free; backed by a non-profit foundation with diverse multi-sponsor backing.",
        standardSupportWindow: "Full 10-year commitment per major release.",
        extendedSupportHorizon: "Commercial multi-year ELS options through TuxCare (CloudLinux).",
        zeroDayPatchSla:
          "Industry-leading turnaround time for security updates and minor release delivery.",
        tckCertified: true,
        architectures: ["x86_64", "aarch64", "ppc64le", "s390x"],
        compatibilityNotes:
          "Application Binary Interface (ABI) compatible with RHEL; broad hardware compatibility.",
        keyStrengths: [
          "Transparent non-profit 501(c)(6) governance with community voting rights.",
          "First to achieve FIPS 140-3 certification among community enterprise Linux rebuilds.",
          "Supports older hardware devices through ELevate and kernel module backports.",
        ],
        keyTradeoffs: [
          "Adopted ABI compatibility charter rather than 1:1 bug-for-bug reproduction.",
          "Direct enterprise phone support requires third-party vendor coverage (TuxCare).",
        ],
        bestFitUseCase:
          "Cloud hosting, web infrastructure, and enterprise data centers seeking transparent community governance.",
        vendorUrl: "https://almalinux.org/",
        supportedVersions: [
          { version: "AlmaLinux 8", lifecycleStatus: "active", eolDate: "2029-05-31" },
          { version: "AlmaLinux 9", lifecycleStatus: "active", eolDate: "2032-05-31" },
        ],
      },
      {
        id: "oracle-linux",
        name: "Oracle Linux",
        vendor: "Oracle Corporation",
        tagline: "Enterprise Linux optimized for high-performance cloud and database workloads.",
        badge: "Ksplice Live Patching",
        license: "GPLv2 with free binaries and updates",
        pricingModel: "Free for Commercial Use",
        pricingDetail:
          "Free to download, use, and update without licensing fees; optional paid Premier support.",
        standardSupportWindow: "10-year standard lifecycle matching RHEL releases.",
        extendedSupportHorizon:
          "Extended support available up to 14 years through Oracle Premier Support.",
        zeroDayPatchSla:
          "Immediate zero-downtime kernel patching via Ksplice without system reboots.",
        tckCertified: true,
        architectures: ["x86_64", "aarch64"],
        compatibilityNotes:
          "100% application binary compatible with RHEL; includes choice of RHCK or Unbreakable Enterprise Kernel (UEK).",
        keyStrengths: [
          "Zero license cost for production servers with public updates available since 2006.",
          "Unbreakable Enterprise Kernel (UEK) provides higher IOPS and modern Btrfs/RDMA features.",
          "Ksplice allows zero-downtime patching for kernel, glibc, and OpenSSL.",
        ],
        keyTradeoffs: [
          "UEK kernel divergence can occasionally introduce minor quirks with specialized proprietary drivers.",
          "Controlled by a single commercial entity (Oracle).",
        ],
        bestFitUseCase:
          "High-throughput database servers, on-premises Oracle Database deployments, and OCI workloads.",
        vendorUrl: "https://www.oracle.com/linux/",
        supportedVersions: [
          {
            version: "Oracle Linux 7",
            lifecycleStatus: "extended",
            eolDate: "2024-06-30",
            extendedUntil: "2028-06-30",
          },
          { version: "Oracle Linux 8", lifecycleStatus: "active", eolDate: "2029-05-31" },
          { version: "Oracle Linux 9", lifecycleStatus: "active", eolDate: "2032-05-31" },
        ],
      },
    ],
  },
  {
    id: "python-runtimes",
    title: "Python Runtimes & Commercial Bridge Options",
    shortTitle: "Python Horizons",
    description:
      "Compare Community Python release cycles with commercial extended support bridges (HeroDevs NES, ActiveState, Ubuntu Pro) for legacy Python 2.7, 3.7, 3.8, and 3.9.",
    migrationContext:
      "Upgrading major Python versions often requires extensive refactoring of deprecated syntax and dependencies. Commercial support bridges provide compensating security patches while migrations proceed.",
    vendors: [
      {
        id: "community-python",
        name: "Community CPython (Python.org)",
        vendor: "Python Software Foundation (PSF)",
        tagline: "The official open-source Python language reference runtime.",
        badge: "Official Standard",
        license: "Python Software Foundation License (PSFL)",
        pricingModel: "Free & Open Source",
        pricingDetail: "100% Free and open-source under the PSF.",
        standardSupportWindow:
          "5 years per release (approx 1.5 years active bugfixes + 3.5 years security updates).",
        extendedSupportHorizon:
          "Strict cutoff at 5 years. Zero official security backports or CVE fixes post-EOL.",
        zeroDayPatchSla:
          "Volunteer release management team; updates land in regular scheduled patch releases.",
        tckCertified: true,
        architectures: ["x86_64", "aarch64", "arm", "Windows", "macOS", "Linux"],
        compatibilityNotes:
          "The canonical standard. All Python packages, wheels, and libraries benchmark against CPython.",
        keyStrengths: [
          "Latest language features (pattern matching, free-threaded GIL in 3.13, JIT optimizations).",
          "Universal compatibility across PyPI package ecosystem.",
          "No corporate fees or licensing restrictions.",
        ],
        keyTradeoffs: [
          "Firm end-of-life cutoff. Legacy versions (2.7, 3.7, 3.8) receive zero official security patches.",
          "No enterprise indemnification or guaranteed support ticket response.",
        ],
        bestFitUseCase:
          "Modern applications able to adopt the annual release cadence and stay on Python 3.11, 3.12, or 3.13.",
        vendorUrl: "https://www.python.org/",
        supportedVersions: [
          { version: "Python 2.7", lifecycleStatus: "end_of_life", eolDate: "2020-01-01" },
          { version: "Python 3.8", lifecycleStatus: "end_of_life", eolDate: "2024-10-07" },
          { version: "Python 3.9", lifecycleStatus: "approaching_eol", eolDate: "2025-10-31" },
          { version: "Python 3.10", lifecycleStatus: "active", eolDate: "2026-10-04" },
          { version: "Python 3.12", lifecycleStatus: "active", eolDate: "2028-10-02" },
        ],
      },
      {
        id: "herodevs-nes",
        name: "HeroDevs NeverEnding Support (NES)",
        vendor: "HeroDevs",
        tagline: "Commercial CVE vulnerability remediation and patch curation for EOL runtimes.",
        badge: "Post-EOL Bridge",
        license: "Commercial Enterprise Subscription",
        pricingModel: "Commercial License Required",
        pricingDetail:
          "Enterprise subscription providing drop-in patched runtimes and dependency feeds.",
        standardSupportWindow: "Starts where official community support ends.",
        extendedSupportHorizon:
          "Extends legacy Python 2.7, 3.7, and 3.8 support indefinitely (typically 5+ additional years).",
        zeroDayPatchSla:
          "Contractually committed SLAs for critical vulnerability remediation and CVE patches.",
        tckCertified: true,
        architectures: ["x86_64", "aarch64", "Linux", "Windows"],
        compatibilityNotes:
          "Binary drop-in replacements maintaining 100% backward compatibility with legacy dependencies.",
        keyStrengths: [
          "Direct patch curation for both the core Python runtime and critical third-party pip dependencies.",
          "Provides formal audit documentation and compliance waivers for PCI-DSS 4.0 and SOC 2 audits.",
          "Buys multi-year runway for complex legacy monolith refactoring.",
        ],
        keyTradeoffs: [
          "Commercial enterprise cost.",
          "Compensating control designed for legacy systems; not a replacement for long-term modernization.",
        ],
        bestFitUseCase:
          "Regulated enterprises unable to refactor mission-critical Python 2.7, 3.7, or 3.8 systems before compliance audit deadlines.",
        vendorUrl: "https://www.herodevs.com/support/nes-python",
        supportedVersions: [
          {
            version: "Python 2.7 NES",
            lifecycleStatus: "extended",
            eolDate: "2028-12-31",
            extendedUntil: "2028-12-31",
          },
          {
            version: "Python 3.7 NES",
            lifecycleStatus: "extended",
            eolDate: "2028-12-31",
            extendedUntil: "2028-12-31",
          },
          {
            version: "Python 3.8 NES",
            lifecycleStatus: "extended",
            eolDate: "2029-12-31",
            extendedUntil: "2029-12-31",
          },
        ],
      },
      {
        id: "activestate-python",
        name: "ActiveState Python",
        vendor: "ActiveState",
        tagline: "Secure, curated Python runtime with automated open-source artifact vetting.",
        badge: "Supply Chain Security",
        license: "ActiveState Platform License",
        pricingModel: "Tiered / Support Subscription",
        pricingDetail:
          "Free community tier for small projects; paid enterprise tiers for business SLAs and legacy ELS.",
        standardSupportWindow: "Continuous updates for supported branches.",
        extendedSupportHorizon:
          "Extended support available for legacy versions through enterprise agreements.",
        zeroDayPatchSla: "Automated vulnerability scanning and dependency rebuild from source.",
        tckCertified: true,
        architectures: ["x86_64", "aarch64", "Windows", "macOS", "Linux"],
        compatibilityNotes:
          "Precompiled, vetted distributions engineered for reproducibility and deterministic builds.",
        keyStrengths: [
          "Guaranteed secure software supply chain with verified source-to-binary attestations.",
          "Resolves and compiles complex C-extension dependencies automatically without system toolchains.",
          "Long historical track record supporting enterprise ActivePython installations.",
        ],
        keyTradeoffs: [
          "Proprietary platform orchestration toolchain (State Tool).",
          "Legacy support requires customized enterprise quotes.",
        ],
        bestFitUseCase:
          "Enterprise development teams requiring strict software supply chain security, SBOM tracking, and vetted packages.",
        vendorUrl: "https://www.activestate.com/products/python/",
        supportedVersions: [
          { version: "Python 3.8 Enterprise", lifecycleStatus: "extended", eolDate: "2027-12-31" },
          { version: "Python 3.10", lifecycleStatus: "active", eolDate: "2026-10-04" },
          { version: "Python 3.12", lifecycleStatus: "active", eolDate: "2028-10-02" },
        ],
      },
    ],
  },
  {
    id: "cloud-databases",
    title: "PostgreSQL Distributions & Managed Cloud DBs",
    shortTitle: "PostgreSQL & Cloud DBs",
    description:
      "Compare 5-year community PostgreSQL lifecycle horizons with AWS Aurora, Google Cloud SQL, and Azure Flexible Server extended maintenance windows.",
    migrationContext:
      "PostgreSQL releases a major version every year, with each supported for exactly 5 years. Cloud managed database providers offer extended support windows to delay mandatory engine upgrades.",
    vendors: [
      {
        id: "community-postgres",
        name: "Community PostgreSQL",
        vendor: "PostgreSQL Global Development Group (PGDG)",
        tagline: "The world's most advanced open-source relational database.",
        badge: "FOSS Benchmark",
        license: "PostgreSQL License (similar to BSD / MIT)",
        pricingModel: "Free & Open Source",
        pricingDetail: "100% Free with zero licensing fees.",
        standardSupportWindow:
          "Exactly 5 years of active support and quarterly bugfix releases per major version.",
        extendedSupportHorizon:
          "Strict community EOL cutoff at 5 years. No community security patches produced after final release.",
        zeroDayPatchSla:
          "Quarterly scheduled updates + emergency patches coordinated by Core Team.",
        tckCertified: true,
        architectures: ["x86_64", "aarch64", "Linux", "Windows", "macOS", "FreeBSD"],
        compatibilityNotes:
          "The definitive reference implementation. 100% SQL standard and extension ecosystem compatibility.",
        keyStrengths: [
          "Zero vendor lock-in; deployable on any bare metal, VM, or Kubernetes cluster via operators (e.g. CloudNativePG).",
          "Rich extension ecosystem (PostGIS, pgvector, TimescaleDB, Citus).",
          "Full control over configuration parameters, replication topologies, and maintenance windows.",
        ],
        keyTradeoffs: [
          "Mandatory upgrade required every 5 years to remain protected against CVEs.",
          "Self-managed high availability and backup orchestration required.",
        ],
        bestFitUseCase:
          "Kubernetes-native deployments, cost-optimized self-hosted infrastructure, and hybrid cloud environments.",
        vendorUrl: "https://www.postgresql.org/",
        supportedVersions: [
          { version: "PostgreSQL 11", lifecycleStatus: "end_of_life", eolDate: "2023-11-09" },
          { version: "PostgreSQL 12", lifecycleStatus: "end_of_life", eolDate: "2024-11-14" },
          { version: "PostgreSQL 13", lifecycleStatus: "approaching_eol", eolDate: "2025-11-13" },
          { version: "PostgreSQL 14", lifecycleStatus: "active", eolDate: "2026-11-12" },
          { version: "PostgreSQL 16", lifecycleStatus: "active", eolDate: "2028-11-09" },
        ],
      },
      {
        id: "aws-aurora",
        name: "Amazon Aurora PostgreSQL",
        vendor: "Amazon Web Services",
        tagline: "High-performance distributed cloud-native relational database engine.",
        badge: "Highest Cloud Scale",
        license: "AWS Managed Service (Proprietary storage engine with PostgreSQL compatibility)",
        pricingModel: "Tiered / Support Subscription",
        pricingDetail:
          "Pay-as-you-go based on vCPU, memory, I/O, and storage; Amazon RDS Extended Support billed per vCPU-hr post-community EOL.",
        standardSupportWindow:
          "Aligned with community PostgreSQL 5-year lifecycle under standard pricing.",
        extendedSupportHorizon:
          "Amazon RDS Extended Support provides up to 3 additional years of critical CVE patches at an escalated hourly rate.",
        zeroDayPatchSla:
          "Automated patch application during customer-configured maintenance windows.",
        tckCertified: true,
        architectures: ["AWS Nitro (x86_64 and Graviton ARM64)"],
        compatibilityNotes:
          "Wire-compatible with standard PostgreSQL client drivers and major extensions.",
        keyStrengths: [
          "Log-structured distributed storage layer across 3 Availability Zones with 6-way replication.",
          "Up to 3x throughput performance compared to standard PostgreSQL on equivalent hardware.",
          "Instant crash recovery and automated storage auto-scaling up to 128 TiB.",
        ],
        keyTradeoffs: [
          "Proprietary cloud storage engine prevents running outside of AWS.",
          "RDS Extended Support charges escalate significantly in years 2 and 3 post-EOL ($0.10 to $0.20+ per vCPU-hr).",
        ],
        bestFitUseCase:
          "High-concurrency microservices, global multi-region applications, and enterprise systems hosted on AWS.",
        vendorUrl: "https://aws.amazon.com/rds/aurora/",
        supportedVersions: [
          {
            version: "Aurora PG 11",
            lifecycleStatus: "extended",
            eolDate: "2024-02-29",
            extendedUntil: "2027-02-28",
            notes: "RDS Extended Support",
          },
          {
            version: "Aurora PG 12",
            lifecycleStatus: "extended",
            eolDate: "2025-02-28",
            extendedUntil: "2028-02-28",
            notes: "RDS Extended Support",
          },
          { version: "Aurora PG 13", lifecycleStatus: "approaching_eol", eolDate: "2026-02-28" },
          { version: "Aurora PG 16", lifecycleStatus: "active", eolDate: "2029-02-28" },
        ],
      },
      {
        id: "gcp-cloud-sql",
        name: "Google Cloud SQL for PostgreSQL",
        vendor: "Google Cloud Platform",
        tagline: "Fully managed PostgreSQL service with integrated Gemini AI assistive tuning.",
        badge: "Best for GCP",
        license: "GCP Managed Service",
        pricingModel: "Tiered / Support Subscription",
        pricingDetail:
          "Hourly instance and storage billing; Extended Support billed per vCPU-hour after community EOL.",
        standardSupportWindow: "Matches community PostgreSQL 5-year window without extra charges.",
        extendedSupportHorizon:
          "Extended Support provides up to 3 years of security patches post-community EOL.",
        zeroDayPatchSla:
          "Automated rolling maintenance updates with zero-downtime planned maintenance options.",
        tckCertified: true,
        architectures: ["GCP Compute Engine (x86_64)"],
        compatibilityNotes:
          "Standard PostgreSQL engine with broad extension support (including pgvector and alloydb omni integration).",
        keyStrengths: [
          "Native integration with Google Cloud IAM, BigQuery federated queries, and Vertex AI.",
          "Automated disk resizing with zero performance impact.",
          "High availability regional dual-zone failover SLA (99.95%).",
        ],
        keyTradeoffs: [
          "Extended Support fees apply after the standard 5-year community EOL date.",
          "Max storage capped at 64 TB per instance.",
        ],
        bestFitUseCase:
          "Cloud-native applications built on Google Cloud Platform requiring seamless BigQuery and Vertex AI connectivity.",
        vendorUrl: "https://cloud.google.com/sql/docs/postgres",
        supportedVersions: [
          {
            version: "Cloud SQL PG 11",
            lifecycleStatus: "extended",
            eolDate: "2023-11-09",
            extendedUntil: "2026-11-09",
          },
          {
            version: "Cloud SQL PG 12",
            lifecycleStatus: "extended",
            eolDate: "2024-11-14",
            extendedUntil: "2027-11-14",
          },
          { version: "Cloud SQL PG 13", lifecycleStatus: "approaching_eol", eolDate: "2025-11-13" },
          { version: "Cloud SQL PG 16", lifecycleStatus: "active", eolDate: "2028-11-09" },
        ],
      },
    ],
  },
];

export function getComparisonCategory(categoryId: string): ComparisonCategory | undefined {
  return COMPARISON_CATEGORIES.find((c) => c.id === categoryId);
}

/**
 * Maps a platform/product name (e.g. "OpenJDK", "Ubuntu", "Python", "PostgreSQL", "Alpine")
 * to its corresponding comparison matrix category.
 */
export function findComparisonCategoryForProduct(
  platformOrProduct: string,
): ComparisonCategory | undefined {
  const query = platformOrProduct.toLowerCase().trim();
  if (
    query.includes("java") ||
    query.includes("jdk") ||
    query.includes("temurin") ||
    query.includes("corretto") ||
    query.includes("zulu") ||
    query.includes("jvm")
  ) {
    return getComparisonCategory("openjdk");
  }
  if (
    query.includes("alpine") ||
    query.includes("container") ||
    query.includes("docker") ||
    query.includes("chainguard") ||
    query.includes("wolfi") ||
    query.includes("distroless") ||
    query.includes("ubi")
  ) {
    return getComparisonCategory("containers");
  }
  if (
    query.includes("ubuntu") ||
    query.includes("debian") ||
    query.includes("rhel") ||
    query.includes("red hat") ||
    query.includes("centos") ||
    query.includes("rocky") ||
    query.includes("almalinux") ||
    query.includes("amazon linux") ||
    query.includes("linux")
  ) {
    return getComparisonCategory("enterprise-linux");
  }
  if (
    query.includes("python") ||
    query.includes("cpython") ||
    query.includes("pypy") ||
    query.includes("conda")
  ) {
    return getComparisonCategory("python-runtimes");
  }
  if (
    query.includes("postgres") ||
    query.includes("mysql") ||
    query.includes("mariadb") ||
    query.includes("aurora") ||
    query.includes("database") ||
    query.includes("sql")
  ) {
    return getComparisonCategory("cloud-databases");
  }
  return undefined;
}
