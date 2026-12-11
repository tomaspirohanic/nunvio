"use client";

// ============================================
// HERO SECTION COMPONENT
// ============================================
// Large hero section with background image and search bar.
// Images are self-hosted in /public/hero (Unsplash License, free for
// commercial use; credits in /public/hero/CREDITS.md).
// ============================================

import { useTranslations } from "next-intl";
import HeroSearch from "./HeroSearch";

interface HeroProps {
  propertyCount: number;
}

type HeroVariant =
  | "interior" | "sunlit" | "calm" | "windows"
  | "rooftops" | "misty" | "prague" | "siena"
  | "dinant" | "archbridge" | "rivertown"
  | "house" | "soft";
const HERO_VARIANT = "dinant" as HeroVariant;

// Per-photo framing and overlay strength (bright photos need a bit more
// shading so the white title stays readable).
const PHOTOS: Record<
  Exclude<HeroVariant, "soft">,
  { position: string; overlay: string }
> = {
  interior: {
    position: "50% 60%",
    overlay: "bg-gradient-to-b from-black/45 via-black/40 to-black/50",
  },
  rooftops: {
    position: "50% 45%",
    overlay: "bg-gradient-to-b from-black/35 via-black/25 to-black/45",
  },
  sunlit: {
    position: "50% 55%",
    overlay: "bg-gradient-to-b from-black/45 via-black/40 to-black/50",
  },
  calm: {
    position: "50% 50%",
    overlay: "bg-gradient-to-b from-black/45 via-black/40 to-black/50",
  },
  windows: {
    position: "50% 55%",
    overlay: "bg-gradient-to-b from-black/40 via-black/35 to-black/50",
  },
  misty: {
    position: "50% 50%",
    overlay: "bg-gradient-to-b from-black/35 via-black/30 to-black/45",
  },
  prague: {
    position: "50% 45%",
    overlay: "bg-gradient-to-b from-black/35 via-black/30 to-black/45",
  },
  siena: {
    position: "50% 85%",
    overlay: "bg-gradient-to-b from-black/35 via-black/30 to-black/45",
  },
  dinant: {
    position: "50% 50%",
    overlay: "bg-gradient-to-b from-black/35 via-black/30 to-black/45",
  },
  archbridge: {
    position: "50% 50%",
    overlay: "bg-gradient-to-b from-black/40 via-black/35 to-black/45",
  },
  rivertown: {
    position: "50% 55%",
    overlay: "bg-gradient-to-b from-black/40 via-black/35 to-black/45",
  },
  house: {
    position: "50% 55%",
    overlay: "bg-gradient-to-b from-black/40 via-black/30 to-black/50",
  },
};

export default function Hero({ propertyCount }: HeroProps) {
  const t = useTranslations("Hero");
  const soft = HERO_VARIANT === "soft";
  const photo = soft ? null : PHOTOS[HERO_VARIANT as Exclude<HeroVariant, "soft">];

  return (
    <section className="relative w-full h-[600px] md:h-[700px] flex items-center justify-center overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0">
        {photo ? (
          <>
            <img
              src={`/hero/${HERO_VARIANT}-1280.webp`}
              srcSet={`/hero/${HERO_VARIANT}-1280.webp 1280w, /hero/${HERO_VARIANT}-2400.webp 2400w`}
              sizes="100vw"
              alt={t("imageAlt")}
              fetchPriority="high"
              className="w-full h-full object-cover"
              style={{ objectPosition: photo.position }}
            />
            <div className={`absolute inset-0 ${photo.overlay}`}></div>
          </>
        ) : (
          <div className="absolute inset-0 bg-[#faf7f3]">
            {/* Soft warm glows */}
            <div className="absolute -top-40 -left-32 w-[640px] h-[640px] rounded-full bg-red-200/40 blur-3xl"></div>
            <div className="absolute -bottom-48 -right-24 w-[720px] h-[720px] rounded-full bg-orange-100/70 blur-3xl"></div>
            <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[900px] h-[400px] rounded-full bg-white/70 blur-3xl"></div>
            {/* Faint grid, like an architect's plan */}
            <div
              className="absolute inset-0 opacity-[0.35]"
              style={{
                backgroundImage:
                  "linear-gradient(rgba(120,100,90,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(120,100,90,0.12) 1px, transparent 1px)",
                backgroundSize: "56px 56px",
                maskImage:
                  "radial-gradient(ellipse at center, black 30%, transparent 75%)",
                WebkitMaskImage:
                  "radial-gradient(ellipse at center, black 30%, transparent 75%)",
              }}
            ></div>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="relative z-10 w-full px-4 py-12">
        <div className="w-[95%] max-w-7xl mx-auto">
          {/* Title and Subtitle */}
          <div className="text-center mb-8">
            <h1
              className={`text-4xl md:text-5xl lg:text-6xl font-bold mb-4 tracking-tight ${
                soft ? "text-gray-900" : "text-white drop-shadow-lg"
              }`}
            >
              {t("title")}
            </h1>
            <p
              className={`text-lg md:text-xl ${
                soft ? "text-gray-600" : "text-white/90 drop-shadow-md"
              }`}
            >
              {/* "Over 10 properties" sounds weak: show the count once it is impressive */}
              {propertyCount >= 1000
                ? t("subtitle", { count: propertyCount })
                : t("subtitleGeneric")}
            </p>
          </div>

          {/* Search Bar */}
          <HeroSearch />
        </div>
      </div>
    </section>
  );
}
