"use client";

// ============================================
// LISTING VIDEO + 3D TOUR (detail page)
// ============================================
// - Jump buttons under the gallery ("Video", "3D prehliadka").
// - A section with a tab per medium. The player (YouTube, Vimeo, Matterport…)
//   loads only after a click, so the page stays fast and no third party is
//   contacted until the visitor wants it.
// - Unknown providers are never embedded: the visitor gets an "open" link.
// ============================================

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink, Maximize2, Play, Rotate3d } from "lucide-react";
import { mediaEmbed, type MediaKind } from "@/lib/listing-media";

const SECTION_ID = "video-3d";

export function ListingMediaJump({ hasVideo, hasTour }: { hasVideo: boolean; hasTour: boolean }) {
  const t = useTranslations("PropertyDetail");
  const go = (kind: MediaKind) => {
    window.dispatchEvent(new CustomEvent("nv:listing-media", { detail: kind }));
    document.getElementById(SECTION_ID)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const btn =
    "inline-flex items-center gap-2 rounded-full border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-900 shadow-sm hover:border-gray-400 hover:bg-gray-50";
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {hasVideo && (
        <button type="button" onClick={() => go("video")} className={btn}>
          <Play className="h-4 w-4 fill-current text-red-600" aria-hidden />
          {t("mediaVideo")}
        </button>
      )}
      {hasTour && (
        <button type="button" onClick={() => go("tour")} className={btn}>
          <Rotate3d className="h-4 w-4 text-red-600" aria-hidden />
          {t("mediaTour")}
        </button>
      )}
    </div>
  );
}

export default function ListingMediaSection({
  videoUrl,
  virtualTourUrl,
  title,
}: {
  videoUrl: string | null;
  virtualTourUrl: string | null;
  title: string;
}) {
  const t = useTranslations("PropertyDetail");
  const tabs = [
    ...(videoUrl ? [{ kind: "video" as const, url: videoUrl }] : []),
    ...(virtualTourUrl ? [{ kind: "tour" as const, url: virtualTourUrl }] : []),
  ];
  const [active, setActive] = useState<MediaKind>(tabs[0]?.kind ?? "video");
  const [loaded, setLoaded] = useState<Record<string, boolean>>({});

  // Jump buttons under the gallery pick the tab and start loading it.
  useEffect(() => {
    const onJump = (e: Event) => {
      const kind = (e as CustomEvent<MediaKind>).detail;
      setActive(kind);
      setLoaded((l) => ({ ...l, [kind]: true }));
    };
    window.addEventListener("nv:listing-media", onJump);
    return () => window.removeEventListener("nv:listing-media", onJump);
  }, []);

  const current = tabs.find((x) => x.kind === active) ?? tabs[0];
  if (!current) return null;
  const embed = mediaEmbed(current.url);
  if (!embed) return null;
  const label = current.kind === "video" ? t("mediaVideo") : t("mediaTour");
  const isLoaded = loaded[current.kind] || embed.type === "file";

  return (
    <section id={SECTION_ID} className="mt-6 scroll-mt-24 rounded-2xl border border-gray-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-gray-950">{t("mediaTitle")}</h2>
        {tabs.length > 1 && (
          <div role="tablist" className="inline-flex rounded-full border border-gray-200 bg-gray-50 p-1">
            {tabs.map((x) => (
              <button
                key={x.kind}
                type="button"
                role="tab"
                aria-selected={x.kind === current.kind}
                onClick={() => setActive(x.kind)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${
                  x.kind === current.kind ? "bg-gray-950 text-white" : "text-gray-700 hover:text-gray-950"
                }`}
              >
                {x.kind === "video" ? (
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden />
                ) : (
                  <Rotate3d className="h-4 w-4" aria-hidden />
                )}
                {x.kind === "video" ? t("mediaVideo") : t("mediaTour")}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative mt-4 aspect-video w-full overflow-hidden rounded-xl bg-gray-950">
        {embed.type === "link" ? (
          <a
            href={embed.src}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white"
          >
            {current.kind === "video" ? <Play className="h-12 w-12" aria-hidden /> : <Rotate3d className="h-12 w-12" aria-hidden />}
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-gray-950">
              {current.kind === "video" ? t("mediaOpenVideo") : t("mediaOpenTour")}
              <ExternalLink className="h-4 w-4" aria-hidden />
            </span>
            <span className="text-xs text-white/70">{embed.provider}</span>
          </a>
        ) : embed.type === "file" ? (
          <video src={embed.src} controls preload="metadata" playsInline className="h-full w-full" />
        ) : isLoaded ? (
          <iframe
            src={embed.src}
            title={`${label}: ${title}`}
            className="absolute inset-0 h-full w-full"
            allow="autoplay; fullscreen; picture-in-picture; xr-spatial-tracking; gyroscope; accelerometer"
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button
            type="button"
            onClick={() => setLoaded((l) => ({ ...l, [current.kind]: true }))}
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-gray-800 to-gray-950 text-white"
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-red-600 shadow-lg">
              {current.kind === "video" ? (
                <Play className="ml-1 h-7 w-7 fill-current" aria-hidden />
              ) : (
                <Rotate3d className="h-8 w-8" aria-hidden />
              )}
            </span>
            <span className="text-base font-semibold">
              {current.kind === "video" ? t("mediaPlayVideo") : t("mediaStartTour")}
            </span>
            <span className="text-xs text-white/70">{embed.provider}</span>
          </button>
        )}
      </div>

      {embed.type !== "link" && (
        <a
          href={current.url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-gray-950 hover:underline"
        >
          <Maximize2 className="h-4 w-4" aria-hidden />
          {t("mediaOpenFull")}
        </a>
      )}
    </section>
  );
}
