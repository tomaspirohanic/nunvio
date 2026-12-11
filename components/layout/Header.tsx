"use client";

import { Link, usePathname } from "@/src/i18n/routing";
import { signOut, useSession } from "next-auth/react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import AddPropertyButton from "../common/AddPropertyButton";
import LocalizationSwitcher from "../ui/LocalizationSwitcher";

export default function Header() {
  const { data: session, status } = useSession();
  const locale = useLocale();
  const pathname = usePathname();
  const t = useTranslations("Navigation");
  const tc = useTranslations("Common");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Close the mobile menu whenever the page changes, so it never stays open
  // over the next page (e.g. over the login form).
  const [menuPathname, setMenuPathname] = useState(pathname);
  if (menuPathname !== pathname) {
    setMenuPathname(pathname);
    setIsMobileMenuOpen(false);
  }

  return (
    <header className="border-b border-gray-200 bg-white sticky top-0 z-50 shadow-sm">
      <div className="mx-auto max-w-7xl px-4">
        {/* Desktop: logo + navigation left, actions right. (The old 3-column
            grid with a centred logo let the buttons overlap the logo on
            smaller laptops.) */}
        <div className="hidden md:flex items-center justify-between gap-6 h-16">
          <div className="flex min-w-0 items-center gap-6 lg:gap-8">
            <Link href="/" className="shrink-0 text-2xl font-bold tracking-tight text-gray-900">
              Nunvio
            </Link>
            <nav className="flex items-center gap-1">
              <Link
                href="/"
                className={`hidden lg:block rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-gray-50 hover:text-gray-950 ${
                  pathname === "/" ? "text-gray-950" : "text-gray-600"
                }`}
              >
                {t("home")}
              </Link>
              <Link
                href="/properties"
                className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-gray-50 hover:text-gray-950 ${
                  pathname.startsWith("/properties") ? "text-gray-950" : "text-gray-600"
                }`}
              >
                {t("properties")}
              </Link>
            </nav>
          </div>

          {/* Right: Actions */}
          <div className="flex shrink-0 items-center justify-end gap-2 lg:gap-4">
            {status === "loading" ? (
              <div className="w-28 h-10 bg-gray-100 rounded-lg animate-pulse shrink-0" />
            ) : session ? (
              <>
                <Link
                  href="/dashboard"
                  className="text-gray-700 hover:text-red-600 transition-colors px-3 py-2 hidden lg:block whitespace-nowrap shrink-0"
                >
                  {t("dashboard")}
                </Link>
                <AddPropertyButton variant="primary" size="sm" className="px-5 py-2.5 whitespace-nowrap shrink-0">
                  {t("addProperty")}
                </AddPropertyButton>
                <button
                  onClick={() => signOut({ callbackUrl: `/${locale}/` })}
                  className="text-gray-700 hover:text-red-600 transition-colors px-3 py-2 hidden lg:block whitespace-nowrap shrink-0"
                >
                  {t("logout")}
                </button>
              </>
            ) : (
              <>
                <AddPropertyButton variant="primary" size="sm" className="px-5 py-2.5 whitespace-nowrap shrink-0">
                  {t("addProperty")}
                </AddPropertyButton>
                <Link
                  href="/login"
                  className="px-3 py-2 text-sm font-medium text-gray-700 hover:text-red-600 transition-colors whitespace-nowrap shrink-0"
                >
                  {t("login")}
                </Link>
              </>
            )}
            <LocalizationSwitcher />
          </div>
        </div>

        {/* Mobile Layout: Hamburger Menu */}
        <div className="md:hidden flex justify-between items-center h-16">
          <Link href="/" className="text-xl font-bold text-gray-900 hover:text-red-600 transition-colors">
            Nunvio
          </Link>
          
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 text-gray-700 hover:text-red-600 transition-colors"
            aria-label={tc("toggleMenu")}
          >
            {isMobileMenuOpen ? (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>

        {/* Mobile Menu Dropdown */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-gray-200 py-4 space-y-2">
            <Link
              href="/"
              className="block px-4 py-2 text-gray-700 hover:text-red-600 hover:bg-gray-50 transition-colors"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              {t("home")}
            </Link>
            <Link
              href="/properties"
              className="block px-4 py-2 text-gray-700 hover:text-red-600 hover:bg-gray-50 transition-colors"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              {t("properties")}
            </Link>
            {status !== "loading" && session && (
              <>
                <Link
                  href="/dashboard"
                  className="block px-4 py-2 text-gray-700 hover:text-red-600 hover:bg-gray-50 transition-colors"
                  onClick={() => setIsMobileMenuOpen(false)}
                >
                  {t("dashboard")}
                </Link>
                <button
                  onClick={() => {
                    signOut({ callbackUrl: `/${locale}/` });
                    setIsMobileMenuOpen(false);
                  }}
                  className="block w-full text-left px-4 py-2 text-gray-700 hover:text-red-600 hover:bg-gray-50 transition-colors"
                >
                  {t("logout")}
                </button>
              </>
            )}
            {status !== "loading" && !session && (
              <Link
                href="/login"
                className="block px-4 py-2 text-gray-700 hover:text-red-600 hover:bg-gray-50 transition-colors"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                {t("login")}
              </Link>
            )}
            <div className="px-4 py-2">
              <AddPropertyButton
                variant="primary"
                size="sm"
                className="w-full"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                {t("addProperty")}
              </AddPropertyButton>
            </div>
            <div className="px-4 py-2">
              <LocalizationSwitcher />
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
