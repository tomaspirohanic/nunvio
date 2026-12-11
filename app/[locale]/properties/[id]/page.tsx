// ============================================
// PUBLIC PROPERTY DETAIL PAGE
// ============================================
// Public page - no authentication required
// Displays detailed information about a single property
// Uses PropertyTranslation for EN language display
// ============================================

import { cache } from "react";
import { prisma } from "@/lib/db";
import { PromotionLevel } from "@prisma/client";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import PropertyPrice from "@/components/properties/PropertyPrice";
import PropertyDetailMapClient from "@/components/properties/PropertyDetailMapClient";
import PropertyGallery from "@/components/properties/PropertyGallery";
import ListingViewBeacon from "@/components/properties/ListingViewBeacon";
import ListingMediaSection, { ListingMediaJump } from "@/components/properties/ListingMediaSection";
import ContactBox from "@/components/properties/ContactBox";
import AreaValue from "@/components/common/AreaValue";
import {
  normalizeLocale,
  pickListingText,
  translationWhereForLocale,
} from "@/lib/listing-text";
import { resolvePropertyImageUrls } from "@/lib/property-gallery";
import ListingMarketInfo from "@/components/properties/ListingMarketInfo";
import MortgageCalculator from "@/components/properties/MortgageCalculator";
import NearbyPlaces from "@/components/properties/NearbyPlaces";
import { countryConfig } from "@/lib/country-config";
import { localizeCountryName } from "@/lib/country-display";
import { Bath, DoorOpen, Home, Ruler } from "lucide-react";

// ISR: detail pages are rendered once and served from the CDN; refreshed at
// most every 10 min, or immediately when the listing changes
// (revalidateListings). No pages are pre-built at deploy time.
export const revalidate = 600;
export function generateStaticParams() {
  return [];
}

// React cache(): generateMetadata + page share ONE DB query per request.
const getPropertyForPublicDetail = cache(async function getPropertyForPublicDetail(
  id: unknown,
  localeTag: string
) {
  try {
    if (typeof id !== "string" || id.trim().length === 0) {
      return null;
    }

    const property = await prisma.property.findFirst({
      where: {
        id: id.trim(),
        status: "PUBLISHED",
      },
      select: {
        id: true,
        title: true,
        description: true,
        price: true,
        currency: true,
        city: true,
        country: true,
        countryCode: true,
        address: true,
        latitude: true,
        longitude: true,
        showOnMap: true,
        bedrooms: true,
        bathrooms: true,
        areaSqm: true,
        propertyType: true,
        offerType: true,
        contactPhone: true,
        images: true,
        videoUrl: true,
        virtualTourUrl: true,
        propertyImages: {
          orderBy: { order: "asc" },
          select: { url: true, order: true },
        },
        promotionLevel: true,
        featuredUntil: true,
        createdAt: true,
        previousPrice: true,
        priceChanges: {
          orderBy: { changedAt: "asc" },
          select: { oldPrice: true, newPrice: true, currency: true, changedAt: true },
          take: 50,
        },
        owner: {
          select: {
            name: true,
            phone: true,
            email: true,
          },
        },
        agency: {
          select: {
            id: true,
            name: true,
            city: true,
            country: true,
            phone: true,
            email: true,
            logoUrl: true,
            website: true,
          },
        },
        translations: {
          where: translationWhereForLocale(localeTag),
          take: 1,
        },
      },
    });

    if (!property) return null;

    return {
      ...property,
      price: Number(property.price),
      previousPrice: property.previousPrice != null ? Number(property.previousPrice) : null,
      priceChanges: property.priceChanges.map((c) => ({
        oldPrice: Number(c.oldPrice),
        newPrice: Number(c.newPrice),
        currency: c.currency,
        changedAt: c.changedAt,
      })),
      bedrooms:
        typeof property.bedrooms === "number" && !isNaN(property.bedrooms)
          ? property.bedrooms
          : 0,
      bathrooms:
        typeof property.bathrooms === "number" && !isNaN(property.bathrooms)
          ? property.bathrooms
          : 0,
      areaSqm:
        typeof property.areaSqm === "number" && !isNaN(property.areaSqm)
          ? property.areaSqm
          : 0,
    };
  } catch (error) {
    console.error("getPropertyForPublicDetail failed:", error);
    return null;
  }
});

// Generate metadata for SEO
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string; locale: string }>;
}): Promise<Metadata> {
  const { id, locale } = await params;
  const localeTag = normalizeLocale(locale);
  const property = await getPropertyForPublicDetail(id, localeTag);

  if (!property) {
    return {
      title: `${(await getTranslations({ locale, namespace: "NotFound" }))("propertyTitle")}`,
    };
  }

  // Use stored translation if available, otherwise fall back to original
  const { title, description } = pickListingText(
    property,
    property.translations[0]
  );
  const country = localizeCountryName(property.country, locale);
  const location = property.address
    ? `${property.address}, ${country}`
    : `${property.city}, ${country}`;

  // Simple price formatting for metadata (no conversion needed)
  const priceFormatted = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: property.currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(property.price);

  return {
    // The root layout's title template adds " | Nunvio".
    title: `${title} - ${location}`,
    description: `${description.substring(0, 160)}... Location: ${location}. Price: ${priceFormatted}.`,
  };
}

export default async function PropertyDetailPage({
  params,
}: {
  params: Promise<{ id: string; locale: string }>;
}) {
  const { id, locale } = await params;
  setRequestLocale(locale);
  const localeTag = normalizeLocale(locale);
  const property = await getPropertyForPublicDetail(id, localeTag);

  if (!property) {
    notFound();
  }

  const t = await getTranslations({ locale, namespace: "PropertyDetail" });
  const tTypes = await getTranslations({ locale, namespace: "PropertyTypes" });
  const typeLabel = tTypes(property.propertyType);

  // Stored translation for this locale, else the original text.
  // Never machine-translate during render (cost + latency); see
  // lib/listing-translation.server.ts for the background job.
  const { title: displayTitle, description: displayDescription } =
    pickListingText(property, property.translations?.[0]);

  const featuredUntilDate = property.featuredUntil
    ? new Date(property.featuredUntil)
    : null;
  const isPromotionActive =
    property.promotionLevel !== PromotionLevel.NONE &&
    featuredUntilDate &&
    !isNaN(featuredUntilDate.getTime()) &&
    featuredUntilDate > new Date();

  const promotionBadge =
    isPromotionActive && property.promotionLevel !== PromotionLevel.NONE
      ? property.promotionLevel === PromotionLevel.GOLD
        ? {
            className:
              "bg-yellow-400 text-yellow-950 border border-yellow-500 shadow-sm",
            label: "GOLD",
          }
        : property.promotionLevel === PromotionLevel.SILVER
          ? {
              className:
                "bg-slate-200 text-slate-900 border border-slate-300 shadow-sm",
              label: "SILVER",
            }
          : {
              className:
                "bg-orange-100 text-orange-900 border border-orange-200 shadow-sm",
              label: "BRONZE",
            }
      : null;

  const countryLabel = property.country
    ? localizeCountryName(property.country, locale)
    : "";
  const addressLine = property.address
    ? `${property.address}${countryLabel ? `, ${countryLabel}` : ""}`
    : `${property.city}, ${countryLabel}`;
  const contactBoxProperty = {
    id: property.id,
    title: displayTitle,
    price: property.price,
    currency: property.currency,
    contactPhone: property.contactPhone,
  };

  const contactAgency = property.agency
    ? {
        id: property.agency.id,
        name: property.agency.name,
        city: property.agency.city,
        country: property.agency.country,
        phone: property.agency.phone,
        email: property.agency.email,
        logoUrl: property.agency.logoUrl,
        website: property.agency.website,
      }
    : null;

  const contactOwner = property.owner
    ? {
        name: property.owner.name,
        phone: property.owner.phone,
        email: property.owner.email,
      }
    : null;

  const galleryImages = resolvePropertyImageUrls(property);

  return (
    <div className="bg-white">
      <div className="max-w-7xl mx-auto px-4 mt-6">
        <ListingViewBeacon id={property.id} />
        <PropertyGallery images={galleryImages} />
        {(property.videoUrl || property.virtualTourUrl) && (
          <ListingMediaJump hasVideo={Boolean(property.videoUrl)} hasTour={Boolean(property.virtualTourUrl)} />
        )}

        {/* Header */}
        <div className="mt-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-3xl font-bold text-gray-950 tracking-tight">
                {displayTitle}
              </h1>
              <div className="mt-2 flex items-center gap-2 text-gray-500">
                <svg
                  className="w-5 h-5 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
                <span className="truncate">{addressLine}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="inline-flex items-center rounded-full border border-gray-200 bg-white px-3 py-1 text-sm font-medium text-gray-700 shadow-sm">
                {property.offerType === "RENT" ? t("forRent") : t("forSale")}
              </span>
              <span className="inline-flex items-center rounded-full border border-gray-200 bg-white px-3 py-1 text-sm font-medium text-gray-700 shadow-sm">
                {typeLabel}
              </span>
              {promotionBadge && (
                <span
                  className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ${promotionBadge.className}`}
                >
                  {promotionBadge.label}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Two-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-12 mt-8 pb-16">
          {/* Left column */}
          <div className="lg:col-span-2">
            {/* Key features (0 = not given, e.g. commercial space: hidden) */}
            <div className="grid grid-cols-2 gap-6 rounded-2xl border border-gray-200 bg-white p-6 sm:flex sm:flex-wrap sm:gap-10">
              {[
                { show: property.bedrooms > 0, Icon: DoorOpen, label: t("beds"), value: property.bedrooms },
                { show: property.bathrooms > 0, Icon: Bath, label: t("baths"), value: property.bathrooms },
                {
                  show: property.areaSqm > 0,
                  Icon: Ruler,
                  label: t("area"),
                  value: <AreaValue areaSqm={property.areaSqm} />,
                },
                { show: true, Icon: Home, label: t("type"), value: typeLabel },
              ]
                .filter((f) => f.show)
                .map(({ Icon, label, value }) => (
                  <div key={label} className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-gray-50">
                      <Icon className="h-5 w-5 text-gray-600" aria-hidden />
                    </div>
                    <div>
                      <div className="text-sm text-gray-500">{label}</div>
                      <div className="text-lg font-semibold text-gray-950">{value}</div>
                    </div>
                  </div>
                ))}
            </div>

            <ListingMarketInfo
              locale={locale}
              currentPrice={property.price}
              currency={property.currency}
              offerType={property.offerType}
              listedSince={property.createdAt}
              priceChanges={property.priceChanges}
            />


            {/* Description */}
            <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-6">
              <h2 className="text-xl font-semibold text-gray-950">
                {t("descriptionTitle")}
              </h2>
              <p className="text-gray-700 leading-relaxed mt-6 whitespace-pre-wrap">
                {displayDescription}
              </p>
            </div>

            {(property.videoUrl || property.virtualTourUrl) && (
              <ListingMediaSection
                videoUrl={property.videoUrl}
                virtualTourUrl={property.virtualTourUrl}
                title={displayTitle}
              />
            )}

            {/* Map */}
            <div className="mt-6 rounded-2xl border border-gray-200 bg-white p-6">
              <h2 className="text-xl font-semibold text-gray-950">{t("locationTitle")}</h2>
              <div className="mt-4 relative z-0">
                {property.latitude && property.longitude ? (
                  <PropertyDetailMapClient
                    latitude={property.latitude}
                    longitude={property.longitude}
                    price={property.price}
                    currency={property.currency}
                    showOnMap={property.showOnMap ?? true}
                  />
                ) : (
                  <div className="w-full h-[360px] rounded-2xl border border-gray-200 bg-gray-100 flex items-center justify-center">
                    <div className="text-center px-6">
                      <div className="text-gray-700 font-semibold">
                        {t("mapUnavailableTitle")}
                      </div>
                      <div className="text-gray-500 mt-1">
                        {t("mapUnavailableDesc")}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
            {property.showOnMap !== false && property.latitude && property.longitude ? (
              <NearbyPlaces propertyId={property.id} />
            ) : null}

            {property.offerType === "SALE" && property.price > 0 && (
              <MortgageCalculator
                price={property.price}
                currency={property.currency}
                defaults={countryConfig(property.countryCode).mortgage}
              />
            )}
          </div>

          {/* Right column */}
          <div className="lg:col-span-1">
            <ContactBox
              property={contactBoxProperty}
              agency={contactAgency}
              owner={contactOwner}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
