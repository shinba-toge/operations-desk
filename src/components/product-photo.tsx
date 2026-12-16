import type { CSSProperties } from "react";
import type { Photo } from "@/domain/operations";

const original: Record<string, [number, number]> = {
  mug: [100, 0],
  tray: [0, 100],
  linen: [100, 100],
};

function picture(kind: Photo): CSSProperties {
  const base = original[kind];
  if (base) {
    return { backgroundImage: 'url("/shop-photos.jpg")', backgroundSize: "200% 200%", backgroundPosition: `${base[0]}% ${base[1]}%` };
  }

  const match = /^catalog-([ab])([0-8])$/.exec(kind);
  if (!match) return {};
  const index = Number(match[2]);
  return {
    backgroundImage: `url("/catalog-${match[1]}.jpg")`,
    backgroundSize: "300% 300%",
    backgroundPosition: `${index % 3 * 50}% ${Math.floor(index / 3) * 50}%`,
  };
}

export function ProductPhoto({ kind, className = "" }: { kind: Photo; className?: string }) {
  return <div aria-hidden="true" className={`product-photo ${className}`} style={picture(kind)} />;
}
