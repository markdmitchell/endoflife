import { useState, useEffect } from "react";
import { getBrandLogoDescriptor, type BrandLogoOptions } from "@/lib/brand-logo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export interface BrandLogoProps extends BrandLogoOptions {
  className?: string;
  fallbackClassName?: string;
  alt?: string;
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
  const descriptor = getBrandLogoDescriptor({
    name,
    size,
    ...(slug !== undefined ? { slug } : {}),
    ...(homepageUrl !== undefined ? { homepageUrl } : {}),
    ...(vendor !== undefined ? { vendor } : {}),
  });
  const [currentSrc, setCurrentSrc] = useState<string | null>(descriptor.primaryUrl);
  const [hasFailedAll, setHasFailedAll] = useState(false);

  useEffect(() => {
    setCurrentSrc(descriptor.primaryUrl);
    setHasFailedAll(false);
  }, [descriptor.primaryUrl, descriptor.fallbackUrl]);

  const handleError = () => {
    if (currentSrc === descriptor.primaryUrl && descriptor.fallbackUrl) {
      setCurrentSrc(descriptor.fallbackUrl);
    } else {
      setHasFailedAll(true);
    }
  };

  return (
    <Avatar
      className={cn(
        "rounded-md border border-border/70 bg-card shrink-0 flex items-center justify-center overflow-hidden transition-colors",
        className,
      )}
      style={{ width: size, height: size }}
    >
      {!hasFailedAll && currentSrc ? (
        <AvatarImage
          src={currentSrc}
          alt={alt || `${name} logo`}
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
