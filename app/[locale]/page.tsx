import Hero from "@/components/home/Hero";
import FeaturedProperties from "@/components/home/FeaturedProperties";
import { prisma } from "@/lib/db";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PromotionLevel } from "@prisma/client";
import { unstable_cache } from "next/cache";
import { LISTINGS_CACHE_TAG } from "@/lib/revalidate-listings";
import { headers } from "next/headers";
import MortgageCalculator from "@/components/properties/MortgageCalculator";
import { countryConfig } from "@/lib/country-config";
import { getCountryCodeFromHeaders } from "@/lib/geo-preferences";

// Rendered per request (cheap: the DB work is cached in getHomeData) so the
// build never needs a database connection. The data is cached for 5 minutes
// and dropped immediately when listings change (revalidateListings).
export const dynamic = "force-dynamic";

const CARD_SELECT = {
  id: true,
  title: true,
  description: true,
  price: true,
  currency: true,
  city: true,
  country: true,
  propertyType: true,
  offerType: true,
  images: true,
  videoUrl: true,
  virtualTourUrl: true,
  promotionLevel: true,
  featuredUntil: true,
  bedrooms: true,
  bathrooms: true,
  areaSqm: true,
  createdAt: true,
} as const;

/** How many cards each home carousel shows. */
const HOME_CARDS = 8;
/** Paid listings kept in the cache; each request shows a random selection. */
const PROMOTED_POOL = 48;

type CardRow = Awaited<ReturnType<typeof fetchCards>>[number];
function fetchCards(args: Parameters<typeof prisma.property.findMany>[0]) {
  return prisma.property.findMany({ ...args, select: CARD_SELECT });
}
// Plain JSON only (Decimal / Date are not cache-serializable as-is).
const toJson = (p: CardRow) => ({
  ...p,
  price: Number(p.price.toString()),
  createdAt: p.createdAt.toISOString(),
  featuredUntil: p.featuredUntil ? p.featuredUntil.toISOString() : null,
});

const getHomeData = unstable_cache(
  async () => {
    const propertyCount = await prisma.property.count({
      where: { status: "PUBLISHED" },
    });
    // 1) Newest: always the listings added most recently.
    const latest = await fetchCards({
      where: { status: "PUBLISHED" },
      orderBy: { createdAt: "desc" },
      take: HOME_CARDS,
    });
    // 2) Top section: paid (topované) listings, rotated per request.
    const promoted = await fetchCards({
      where: {
        status: "PUBLISHED",
        promotionLevel: { not: PromotionLevel.NONE },
        featuredUntil: { gt: new Date() },
      },
      orderBy: [{ promotionLevel: "desc" }, { featuredUntil: "desc" }],
      take: PROMOTED_POOL,
    });
    // 3) No paid listings yet: most popular (views + messages), without
    //    repeating the newest ones shown right below.
    const popular =
      promoted.length > 0
        ? []
        : await fetchCards({
            where: { status: "PUBLISHED", id: { notIn: latest.map((p) => p.id) } },
            orderBy: [{ popularity: "desc" }, { createdAt: "desc" }],
            take: HOME_CARDS,
          });
    return {
      propertyCount,
      latest: latest.map(toJson),
      promoted: promoted.map(toJson),
      popular: popular.map(toJson),
    };
  },
  ["home-data-v4"],
  { revalidate: 300, tags: [LISTINGS_CACHE_TAG] }
);

const LEVEL_RANK: Record<string, number> = { GOLD: 3, SILVER: 2, BRONZE: 1 };

/** Random order inside each level (Gold first), so every paid listing gets its turn. */
function rotatePromoted<T extends { promotionLevel: string }>(rows: T[], take: number): T[] {
  const shuffled = rows
    .map((r) => ({ r, k: Math.random() }))
    .sort((a, b) => (LEVEL_RANK[b.r.promotionLevel] ?? 0) - (LEVEL_RANK[a.r.promotionLevel] ?? 0) || a.k - b.k)
    .map((x) => x.r);
  return shuffled.slice(0, take);
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const tHome = await getTranslations("Home");
  const data = await getHomeData();
  const revive = <T extends { createdAt: string; featuredUntil: string | null }>(p: T) => ({
    ...p,
    createdAt: new Date(p.createdAt),
    featuredUntil: p.featuredUntil ? new Date(p.featuredUntil) : null,
  });
  const isPaid = data.promoted.length > 0;
  const top = (isPaid ? rotatePromoted(data.promoted, HOME_CARDS) : data.popular).map(revive);
  const latest = data.latest.map(revive);

  const country = getCountryCodeFromHeaders(await headers());
  const cfg = countryConfig(country);

  return (
    <div className="bg-white w-full min-h-screen">
      <Hero propertyCount={data.propertyCount} />
      {top.length > 0 && (
        <section className="w-full bg-white">
          <div className="max-w-7xl mx-auto px-4 pt-16">
            <FeaturedProperties
              title={tHome(isPaid ? "featuredTitle" : "popularTitle")}
              showAllLabel={tHome("showAll")}
              locale={locale}
              properties={top}
            />
          </div>
        </section>
      )}
      <section className="w-full bg-white">
        <div className="max-w-7xl mx-auto px-4 py-16">
          <FeaturedProperties
            title={tHome("latestTitle")}
            showAllLabel={tHome("showAll")}
            locale={locale}
            properties={latest}
          />
        </div>
      </section>
      <section className="w-full border-t border-gray-100 bg-gray-50">
        <div className="max-w-3xl mx-auto px-4 py-16">
          <MortgageCalculator
            price={cfg.currency === "CZK" ? 6000000 : 250000}
            currency={cfg.currency}
            defaults={cfg.mortgage}
            priceEditable
          />
        </div>
      </section>
    </div>
  );
}
