/* eslint-disable @next/next/no-img-element */
"use client";

import { Link } from "@/src/i18n/routing";
import {
  convertPrice,
  isSupportedCurrency,
  type Currency as UiCurrency,
} from "@/lib/currency";
import { formatArea, formatCurrency } from "@/lib/formatters";
import { localizeCountryName } from "@/lib/country-display";
import { Bath, DoorOpen, Play, Rotate3d, Square } from "lucide-react";
import { PromotionLevel } from "@prisma/client";
import type { Currency, ListingOffer, PropertyType } from "@prisma/client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

export type FeaturedProperty = {
  id: string;
  title: string;
  description: string;
  price: number | { toString(): string };
  currency: Currency;
  city: string;
  country: string;
  propertyType: PropertyType;
  offerType?: ListingOffer;
  bedrooms: number;
  bathrooms: number;
  areaSqm: number;
  images?: string[];
  /** Listing has a video / a 3D tour (shows a small badge on the photo) */
  videoUrl?: string | null;
  virtualTourUrl?: string | null;
  promotionLevel: PromotionLevel;
  featuredUntil: Date | string | null;
  /** Price before the latest drop (null when the price never went down) */
  previousPrice?: number | null;
  translations?: Array<{
    translatedTitle: string;
    translatedDescription: string;
  }>;
};

function getPromotionBadge(
  promotionLevel: PromotionLevel,
  featuredUntil: Date | string | null
) {
  const featuredUntilDate = featuredUntil ? new Date(featuredUntil) : null;
  const isPromotionActive =
    promotionLevel !== PromotionLevel.NONE &&
    featuredUntilDate &&
    !isNaN(featuredUntilDate.getTime()) &&
    featuredUntilDate > new Date();

  if (!isPromotionActive) return null;

  switch (promotionLevel) {
    case PromotionLevel.BRONZE:
      return {
        className: "bg-orange-100 text-orange-800 border border-orange-300",
        label: "BRONZE",
      };
    case PromotionLevel.SILVER:
      return {
        className: "bg-slate-200 text-slate-800 border border-slate-400",
        label: "SILVER",
      };
    case PromotionLevel.GOLD:
      return {
        className:
          "bg-yellow-400 text-yellow-900 shadow-md border border-yellow-500",
        label: "GOLD",
      };
    default:
      return null;
  }
}

export default function PropertyCard({
  property,
  locale,
}: {
  property: FeaturedProperty;
  locale: string;
  /** @deprecated Use internal useTranslations — kept optional for older call sites. */
  tProperties?: (key: string) => string;
}) {
  const t = useTranslations("Properties");
  const [targetCurrency, setTargetCurrency] = useState<UiCurrency>("EUR");
  const [units, setUnits] = useState<string>("metric");

  useEffect(() => {
    function getCookie(name: string): string | null {
      const value = `; ${document.cookie}`;
      const parts = value.split(`; ${name}=`);
      if (parts.length === 2) {
        return parts.pop()?.split(";").shift() || null;
      }
      return null;
    }

    const updateCurrency = () => {
      const cookieCurrency =
        getCookie("NEXT_CURRENCY_OVERRIDE") ?? getCookie("NEXT_CURRENCY");
      if (isSupportedCurrency(cookieCurrency)) {
        setTargetCurrency(cookieCurrency);
      }
      const u = getCookie("NEXT_UNITS_OVERRIDE") ?? getCookie("NEXT_UNITS");
      if (u) setUnits(u);
    };

    updateCurrency();
    const interval = setInterval(updateCurrency, 500);
    return () => clearInterval(interval);
  }, []);

  const featuredUntilDate = property.featuredUntil
    ? new Date(property.featuredUntil)
    : null;

  const isPromotionActive =
    !!featuredUntilDate &&
    !isNaN(featuredUntilDate.getTime()) &&
    featuredUntilDate > new Date();

  const statusLabel = isPromotionActive
    ? t("statusActive")
    : null;

  const promotionBadge = getPromotionBadge(
    property.promotionLevel,
    property.featuredUntil
  );

  const propertyImage =
    property.images && property.images.length > 0
      ? property.images[0]
      : "https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=800&h=600&fit=crop&q=80";

  const priceNumber =
    typeof property.price === "number"
      ? property.price
      : Number(property.price.toString());

  const formattedPrice = formatCurrency(
    priceNumber,
    property.currency,
    targetCurrency,
    locale === "sk" ? "sk-SK" : locale === "de" ? "de-DE" : locale
  );

  const previousPrice =
    property.previousPrice != null && property.previousPrice > priceNumber
      ? property.previousPrice
      : null;
  const formattedPreviousPrice =
    previousPrice != null
      ? formatCurrency(
          previousPrice,
          property.currency,
          targetCurrency,
          locale === "sk" ? "sk-SK" : locale === "de" ? "de-DE" : locale
        )
      : null;
  const dropPercent =
    previousPrice != null ? Math.round((1 - priceNumber / previousPrice) * 100) : 0;

  const displayCountry = localizeCountryName(property.country, locale);

  const displayTitle =
    property.translations && property.translations.length > 0
      ? property.translations[0].translatedTitle
      : property.title;

  return (
    <Link
      href={`/properties/${property.id}`}
      className="w-full bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow block"
    >
      <div className="relative w-full aspect-[4/3] bg-gray-100">
        <img
          loading="lazy"
          decoding="async"
          src={propertyImage}
          alt={property.title}
          className="w-full h-full object-cover"
        />

        {(property.videoUrl || property.virtualTourUrl) && (
          <div className="absolute bottom-3 left-3 z-10 flex gap-1.5">
            {property.videoUrl && (
              <span className="inline-flex items-center gap-1 rounded-full bg-gray-950/75 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                <Play className="h-3 w-3 fill-current" aria-hidden />
                {t("badgeVideo")}
              </span>
            )}
            {property.virtualTourUrl && (
              <span className="inline-flex items-center gap-1 rounded-full bg-gray-950/75 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                <Rotate3d className="h-3.5 w-3.5" aria-hidden />
                {t("badgeTour")}
              </span>
            )}
          </div>
        )}

        {promotionBadge && (
          <div className="absolute top-3 left-3 z-10">
            <div
              className={`px-3 py-1 text-xs font-bold uppercase rounded ${promotionBadge.className}`}
            >
              {promotionBadge.label}
            </div>
          </div>
        )}

        {formattedPreviousPrice && dropPercent >= 1 && (
          <div className="absolute top-3 right-3 z-10 rounded bg-green-600 px-2.5 py-1 text-xs font-bold text-white shadow">
            {t("priceReducedBadge", { percent: dropPercent })}
          </div>
        )}
      </div>

      <div className="p-5">
        {/* Price first, then the listing's name (the most important text),
            then where it is and its size. */}
        <div className="flex items-baseline justify-between gap-3">
          <div className="text-2xl font-bold leading-tight text-gray-900">
            {formattedPrice}
            {property.offerType === "RENT" ? (
              <span className="text-base font-medium text-gray-500"> {t("perMonth")}</span>
            ) : null}
          </div>
          <span className="shrink-0 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-700">
            {property.offerType === "RENT" ? t("forRent") : t("forSale")}
          </span>
        </div>
        {formattedPreviousPrice && dropPercent >= 1 && (
          <div className="text-sm text-gray-400 line-through">{formattedPreviousPrice}</div>
        )}
        {statusLabel && (
          <div className="mt-1 text-sm font-bold text-green-600">{statusLabel}</div>
        )}

        <div className="mt-2 line-clamp-1 text-base font-semibold text-gray-900">
          {displayTitle}
        </div>

        <div className="mt-1 text-sm text-gray-600">
          {property.city}, {displayCountry}
        </div>

        {/* Zero means "not given" (e.g. commercial space): never show "0". */}
        {(property.bedrooms > 0 || property.bathrooms > 0 || property.areaSqm > 0) && (
          <div className="mt-3 flex items-center gap-4 border-t border-gray-100 pt-3 text-sm text-gray-600">
            {property.bedrooms > 0 && (
              <span className="inline-flex items-center gap-2" title={t("bedrooms")}>
                <DoorOpen className="w-4 h-4 text-gray-500" />
                <span className="font-medium text-gray-800">{property.bedrooms}</span>
              </span>
            )}
            {property.bathrooms > 0 && (
              <span className="inline-flex items-center gap-2" title={t("bathrooms")}>
                <Bath className="w-4 h-4 text-gray-500" />
                <span className="font-medium text-gray-800">{property.bathrooms}</span>
              </span>
            )}
            {property.areaSqm > 0 && (
              <span className="inline-flex items-center gap-2" title={t("area")}>
                <Square className="w-4 h-4 text-gray-500" />
                <span className="font-medium text-gray-800">
                  {formatArea(property.areaSqm, units, locale)}
                </span>
              </span>
            )}
          </div>
        )}

      </div>
    </Link>
  );
}

