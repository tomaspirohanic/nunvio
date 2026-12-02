"use client";

import { Link } from "@/src/i18n/routing";
import { useTranslations } from "next-intl";

const FLAT_TYPES = "flat_studio,flat_1,flat_2,flat_3,flat_4,flat_5p";
const HOUSE_TYPES = "house_family,house_villa,house_cottage";
const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "info@nunvio.eu";

export default function Footer() {
  const t = useTranslations("Footer");
  const year = new Date().getFullYear();

  const columns: Array<{ title: string; links: Array<{ href: string; label: string; external?: boolean }> }> = [
    {
      title: t("colSearch"),
      links: [
        { href: `/properties?offer=buy&types=${FLAT_TYPES}`, label: t("flatsSale") },
        { href: `/properties?offer=buy&types=${HOUSE_TYPES}`, label: t("housesSale") },
        { href: "/properties?offer=rent", label: t("rent") },
        { href: "/prices", label: t("prices") },
      ],
    },
    {
      title: t("colAgencies"),
      links: [
        { href: "/partners", label: t("connect") },
        { href: "/dashboard/properties/new", label: t("addListing") },
        { href: "/register", label: t("register") },
        { href: "/login", label: t("login") },
      ],
    },
    {
      title: t("colCompany"),
      links: [
        { href: `mailto:${CONTACT_EMAIL}`, label: t("contact"), external: true },
        { href: "/legal/privacy", label: t("privacy") },
        { href: "/legal/terms", label: t("terms") },
      ],
    },
  ];

  return (
    <footer className="border-t border-gray-200 bg-gray-50">
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="text-xl font-bold tracking-tight text-gray-900">
              Nunvio
            </Link>
            <p className="mt-2 max-w-xs text-sm text-gray-500">{t("tagline")}</p>
          </div>

          {columns.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <div className="text-sm font-semibold text-gray-900">{col.title}</div>
              <ul className="mt-3 space-y-2 text-sm">
                {col.links.map((l) => (
                  <li key={l.label}>
                    {l.external ? (
                      <a href={l.href} className="text-gray-600 hover:text-gray-950 hover:underline">
                        {l.label}
                      </a>
                    ) : (
                      <Link href={l.href} className="text-gray-600 hover:text-gray-950 hover:underline">
                        {l.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <p className="mt-10 border-t border-gray-200 pt-6 text-xs text-gray-400">
          {t("copyright", { year })}
        </p>
      </div>
    </footer>
  );
}
