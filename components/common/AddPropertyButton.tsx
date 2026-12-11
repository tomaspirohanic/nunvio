"use client";

// ============================================
// ADD PROPERTY BUTTON COMPONENT
// ============================================
// Session-aware CTA button for adding properties
// - If authenticated → redirects to /dashboard/properties/new
// - If not authenticated → redirects to /login
// ============================================

import { useSession } from "next-auth/react";
import { usePathname, useRouter } from "@/src/i18n/routing";
import { useState } from "react";

interface AddPropertyButtonProps {
  variant?: "primary" | "secondary";
  size?: "sm" | "md" | "lg";
  className?: string;
  children?: React.ReactNode;
  /** Called on every click, e.g. so the mobile menu can close itself. */
  onClick?: () => void;
}

export default function AddPropertyButton({
  variant = "primary",
  size = "md",
  className = "",
  children,
  onClick,
}: AddPropertyButtonProps) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [isLoading, setIsLoading] = useState(false);

  // The header (and with it this button) stays mounted across page changes,
  // so the busy state must be cleared once the navigation has finished —
  // otherwise the button stayed stuck in its busy state forever.
  const [loadingPathname, setLoadingPathname] = useState(pathname);
  if (loadingPathname !== pathname) {
    setLoadingPathname(pathname);
    setIsLoading(false);
  }

  const handleClick = () => {
    onClick?.();
    // Authenticated → create property page, otherwise → login
    const target = session ? "/dashboard/properties/new" : "/login";
    if (pathname === target) return; // already there, nothing to wait for
    setIsLoading(true);
    router.push(target);
  };

  const baseClasses = "font-semibold rounded-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed";
  
  const variantClasses = {
    primary: "bg-red-600 text-white hover:bg-red-700 shadow-md hover:shadow-lg",
    secondary: "bg-white text-blue-600 border-2 border-blue-600 hover:bg-blue-50",
  };

  const sizeClasses = {
    sm: "px-4 py-2 text-sm",
    md: "px-6 py-3 text-base",
    lg: "px-8 py-4 text-lg",
  };

  const displayText = children || "Add Property";

  return (
    <button
      onClick={handleClick}
      disabled={isLoading || status === "loading"}
      aria-busy={isLoading}
      className={`${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
    >
      <span className="inline-flex items-center justify-center gap-2">
        {isLoading && (
          <span
            aria-hidden="true"
            className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        )}
        {displayText}
      </span>
    </button>
  );
}
