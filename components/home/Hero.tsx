"use client";

// ============================================
// HERO SECTION COMPONENT
// ============================================
// Large hero section with background image and search bar.
// The image is self-hosted in /public/hero (Unsplash License, free for
// commercial use; source in /public/hero/CREDITS.md).
// ============================================

import { useTranslations } from "next-intl";
import { Map as MapIcon } from "lucide-react";
import { Link } from "@/src/i18n/routing";
import HeroSearch from "./HeroSearch";

interface HeroProps {
  propertyCount: number;
}

export default function Hero({ propertyCount }: HeroProps) {
  const t = useTranslations("Hero");

  return (
    <section className="relative w-full h-[600px] md:h-[700px] flex items-center justify-center overflow-hidden">
      {/* Background Image with Overlay */}
      <div className="absolute inset-0">
        <img
          src="/hero/city-river-1280.webp"
          srcSet="/hero/city-river-1280.webp 1280w, /hero/city-river-2400.webp 2400w"
          sizes="100vw"
          alt={t("imageAlt")}
          fetchPriority="high"
          className="w-full h-full object-cover"
          style={{ objectPosition: "50% 45%" }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/30 to-black/45"></div>
      </div>

      {/* Content */}
      <div className="relative z-10 w-full px-4 py-12">
        <div className="w-[95%] max-w-7xl mx-auto">
          {/* Title and Subtitle */}
          <div className="text-center mb-8">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-4 tracking-tight drop-shadow-lg">
              {t("title")}
            </h1>
            <p className="text-lg md:text-xl text-white/90 drop-shadow-md">
              {/* "Over 10 properties" sounds weak: show the count once it is impressive */}
              {propertyCount >= 1000
                ? t("subtitle", { count: propertyCount })
                : t("subtitleGeneric")}
            </p>
          </div>

          {/* Search Bar */}
          <HeroSearch />

          {/* Map search: opens the list + map view around the visitor's
              area (from the hosting's location headers), no typing needed. */}
          <div className="mt-5 flex justify-center">
            <Link
              href="/properties?near=1"
              prefetch={false}
              className="inline-flex items-center gap-2 rounded-full bg-white/95 px-5 py-2.5 text-sm md:text-base font-semibold text-gray-900 shadow-lg ring-1 ring-black/5 transition hover:bg-white hover:shadow-xl"
            >
              <MapIcon className="w-5 h-5 text-red-600" aria-hidden />
              {t("mapSearch")}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
