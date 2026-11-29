import { supabase } from "@/integrations/supabase/client";
import type { CatalogProduct } from "@/lib/catalog";
import {
  evaluateAuditComponents,
  extractManifestComponents,
  type AuditPolicy,
  type ExtractedDependency,
  type ManifestFormat,
} from "@/lib/cicd-audit";

export const AUDIT_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
} as const;

const JSON_NO_STORE_HEADERS = {
  ...AUDIT_CORS_HEADERS,
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
} as const;

interface AuditRequestBody {
  manifestContent?: string;
  filename?: string;
  components?: Array<{ name?: string; version?: string }>;
  policy?: Partial<AuditPolicy>;
}

const MAX_BODY_BYTES = 1_048_576; // 1 MiB
const MAX_COMPONENTS = 500;

async function fetchMatchingCatalogProducts(names: string[]): Promise<CatalogProduct[]> {
  if (names.length === 0) return [];
  try {
    const normalizedSlugs = Array.from(
      new Set(
        names
          .map((n) =>
            n
              .toLowerCase()
              .trim()
              .replace(/^pkg:[a-z0-9-_.]+\//, "")
              .replace(/^@[a-z0-9-_.]+\//, ""),
          )
          .filter(Boolean),
      ),
    ).slice(0, 100);

    if (normalizedSlugs.length === 0) return [];

    const { data, error } = await supabase
      .from("products")
      .select("id, name, slug, vendor, category, release_cycles(*)")
      .in("slug", normalizedSlugs);

    if (error || !Array.isArray(data)) return [];
    return data as unknown as CatalogProduct[];
  } catch {
    return [];
  }
}

export async function handlePostAudit(request: Request): Promise<Response> {
  try {
    const rawBody = await request.text();
    if (rawBody.length > MAX_BODY_BYTES) {
      return new Response(
        JSON.stringify({
          apiVersion: "1.0",
          error: "Payload too large (max 1 MiB).",
        }),
        { status: 413, headers: JSON_NO_STORE_HEADERS },
      );
    }

    let body: AuditRequestBody;
    try {
      body = JSON.parse(rawBody) as AuditRequestBody;
    } catch {
      return new Response(
        JSON.stringify({
          apiVersion: "1.0",
          error: "Invalid JSON request body.",
        }),
        { status: 400, headers: JSON_NO_STORE_HEADERS },
      );
    }

    let detectedFormat: ManifestFormat = "Custom";
    let dependencies: ExtractedDependency[] = [];

    if (typeof body.manifestContent === "string" && body.manifestContent.trim().length > 0) {
      try {
        const extracted = extractManifestComponents(body.manifestContent, body.filename || "");
        detectedFormat = extracted.format;
        dependencies = extracted.components;
      } catch (err) {
        return new Response(
          JSON.stringify({
            apiVersion: "1.0",
            error: err instanceof Error ? err.message : "Manifest parsing failed.",
          }),
          { status: 400, headers: JSON_NO_STORE_HEADERS },
        );
      }
    } else if (Array.isArray(body.components)) {
      dependencies = body.components
        .filter((c) => typeof c?.name === "string" && c.name.trim().length > 0)
        .map((c) => ({
          name: String(c.name).trim(),
          version: String(c.version ?? "unknown").trim(),
          source: "API",
        }));
    } else {
      return new Response(
        JSON.stringify({
          apiVersion: "1.0",
          error: "Provide either `manifestContent` (string) or `components` (array).",
        }),
        { status: 400, headers: JSON_NO_STORE_HEADERS },
      );
    }

    const boundedDeps = dependencies.slice(0, MAX_COMPONENTS);
    const catalog = await fetchMatchingCatalogProducts(boundedDeps.map((d) => d.name));

    const report = evaluateAuditComponents(boundedDeps, {
      catalog,
      detectedFormat,
      policy: body.policy,
    });

    const url = new URL(request.url);
    const strictHttpStatus = url.searchParams.get("strictStatus") === "true";
    const status = strictHttpStatus && !report.pass ? 422 : 200;

    return new Response(
      JSON.stringify({
        apiVersion: "1.0",
        ...report,
      }),
      { status, headers: JSON_NO_STORE_HEADERS },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        apiVersion: "1.0",
        error: "Internal audit error",
        detail: err instanceof Error ? err.message : String(err),
      }),
      { status: 500, headers: JSON_NO_STORE_HEADERS },
    );
  }
}
