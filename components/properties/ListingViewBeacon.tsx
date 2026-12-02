"use client";

// Counts one view per listing per browser session (for "most popular").
import { useEffect } from "react";

export default function ListingViewBeacon({ id }: { id: string }) {
  useEffect(() => {
    const key = `nv:viewed:${id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* storage blocked: still count */
    }
    const body = JSON.stringify({ id });
    if (!navigator.sendBeacon?.("/api/listing-view", new Blob([body], { type: "application/json" }))) {
      fetch("/api/listing-view", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
    }
  }, [id]);
  return null;
}
