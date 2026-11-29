import { useState, useEffect, useMemo } from "react";
import { getBrandLogoDescriptor, type BrandLogoOptions } from "@/lib/brand-logo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export interface BrandLogoProps extends BrandLogoOptions {
  className?: string;
  fallbackClassName?: string;
  alt?: string;
}

/**
 * Session-wide cache of verified working URLs (or `"MONOGRAM"` terminal fallback)
 * keyed by brand identity so virtualized/paginated tables never re-request 404s.
 */
const resolvedLogoCache = new Map<string, string | "MONOGRAM">();
const inflightServerSearches = new Map<string, Promise<string | null>>();

async function resolveUnknownBrandDomainFromServer(query: string): Promise<string | null> {
  const clean = query.trim();
  if (clean.length < 2) return null;
  const key = clean.toLowerCase();
  const existing = inflightServerSearches.get(key);
  if (existing) return existing;

  const promise = fetch(`/api/v1/brands/resolve?q=${encodeURIComponent(clean)}`)
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as { found?: boolean; domain?: string | null };
      return data.found && typeof data.domain === "string" ? data.domain : null;
    })
    .catch(() => null)
    .finally(() => {
      inflightServerSearches.delete(key);
    });

  inflightServerSearches.set(key, promise);
  return promise;
}

export function BrandLogo({
  name,
  slug,
  homepageUrl,
  vendor,
  size = 32,
  className,
  fallbackClassName,
  alt,
}: BrandLogoProps) {
  const cacheKey = `${(slug || name).toLowerCase().trim()}|${homepageUrl || ""}|${vendor || ""}`;

  const descriptor = useMemo(
    () =>
      getBrandLogoDescriptor({
        name,
        size,
        ...(slug !== undefined ? { slug } : {}),
        ...(homepageUrl !== undefined ? { homepageUrl } : {}),
        ...(vendor !== undefined ? { vendor } : {}),
      }),
    [name, size, slug, homepageUrl, vendor],
  );

  const [candidates, setCandidates] = useState<string[]>(descriptor.urls);
  const [urlIndex, setUrlIndex] = useState<number>(0);
  const [triedServerResolve, setTriedServerResolve] = useState<boolean>(false);

  const cachedValue = resolvedLogoCache.get(cacheKey);

  useEffect(() => {
    const hit = resolvedLogoCache.get(cacheKey);
    if (hit && hit !== "MONOGRAM") {
      setCandidates([hit]);
      setUrlIndex(0);
      setTriedServerResolve(true);
      return;
    }
    if (hit === "MONOGRAM") {
      setCandidates([]);
      setUrlIndex(0);
      setTriedServerResolve(true);
      return;
    }
    setCandidates(descriptor.urls);
    setUrlIndex(0);
    setTriedServerResolve(false);
  }, [cacheKey, descriptor.urls]);

  const activeSrc = cachedValue === "MONOGRAM" ? null : cachedValue || candidates[urlIndex] || null;

  const handleLoad = () => {
    if (activeSrc) {
      resolvedLogoCache.set(cacheKey, activeSrc);
    }
  };

  const handleError = () => {
    if (urlIndex + 1 < candidates.length) {
      setUrlIndex((prev) => prev + 1);
      return;
    }

    // Last-mile server Brand Search fallback when domain was unknown locally
    if (!triedServerResolve && !descriptor.domain && typeof window !== "undefined") {
      setTriedServerResolve(true);
      const brandQuery =
        vendor && vendor.trim().toLowerCase() !== "community"
          ? vendor.split(/[/,|]+/)[0]!
          : name.split(/\s+/)[0] || name;

      void resolveUnknownBrandDomainFromServer(brandQuery).then((resolvedDomain) => {
        if (resolvedDomain) {
          const upgraded = getBrandLogoDescriptor({
            name,
            size,
            homepageUrl: `https://${resolvedDomain}`,
          });
          if (upgraded.urls.length > 0) {
            setCandidates(upgraded.urls);
            setUrlIndex(0);
            return;
          }
        }
        resolvedLogoCache.set(cacheKey, "MONOGRAM");
        setCandidates([]);
      });
      return;
    }

    resolvedLogoCache.set(cacheKey, "MONOGRAM");
    setCandidates([]);
  };

  return (
    <Avatar
      className={cn(
        "rounded-md border border-border/70 bg-card shrink-0 flex items-center justify-center overflow-hidden transition-colors",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {activeSrc ? (
        <AvatarImage
          src={activeSrc}
          alt={alt || `${name} logo`}
          onLoad={handleLoad}
          onError={handleError}
          className="object-contain p-0.5 rounded-sm"
          loading="lazy"
        />
      ) : null}
      <AvatarFallback
        className={cn(
          "flex h-full w-full items-center justify-center font-bold text-[10px] tracking-wider rounded-none uppercase select-none",
          fallbackClassName,
        )}
        style={{
          backgroundColor: descriptor.monogramColor.bg,
          color: descriptor.monogramColor.text,
        }}
      >
        {descriptor.monogram}
      </AvatarFallback>
    </Avatar>
  );
}
