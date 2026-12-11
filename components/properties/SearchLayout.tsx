"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import SaveSearchButton from "@/components/alerts/SaveSearchButton";
import LocationSuggestionRow, {
  setLocationParams,
  suggestUrl,
  suggestionValue,
  type LocationSuggestion,
  type PickedPlace,
} from "@/components/search/LocationSuggestionRow";
import {
  Building2,
  Home,
  LandPlot,
  Columns2,
  List,
  Map as MapIcon,
  SlidersHorizontal,
  X,
} from "lucide-react";
import PropertyCard from "@/components/properties/PropertyCard";
import dynamic from "next/dynamic";

// Leaflet needs the browser: load the map only on the client.
const MapSearch = dynamic(() => import("@/components/properties/MapSearch"), { ssr: false });

type Property = Parameters<typeof PropertyCard>[0]["property"];

type InitialParams = Partial<{
  location: string;
  /** Label of a place searched by its map area (?place=…&bbox=…) */
  place: string;
  placeBbox: [number, number, number, number];
  offer: "buy" | "rent";
  types: string[];
  minPrice: string;
  maxPrice: string;
  minArea: string;
  maxArea: string;
  keyword: string;
  isNewBuild: boolean;
  reduced: boolean;
  page: string;
}>;

type ViewMode = "list" | "split" | "map";
const MIN_LIST_PCT = 30;
const MAX_LIST_PCT = 75;

export default function SearchLayout({
  properties,
  initialParams,
  locale,
  pagination,
}: {
  properties: Property[];
  initialParams: InitialParams;
  locale: string;
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    /** true when there are more matches than were counted (MAX_COUNTED_RESULTS) */
    totalIsCapped?: boolean;
    pageCount: number;
  };
}) {
  const router = useRouter();
  const tProperties = useTranslations("Properties");
  const tSearch = useTranslations("Search");
  const tCommon = useTranslations("Common");
  const tPropertyTypes = useTranslations("PropertyTypes");

  const regionNames = useMemo(() => {
    try {
      // Example: "SK" -> "Eslovaquia" when locale="es"
      return new Intl.DisplayNames([locale], { type: "region" });
    } catch {
      return null;
    }
  }, [locale]);

  /**
   * Desktop view: list only, list + map side by side, or map only. Kept in
   * the address (?view=list|map, shared links open the same way) and
   * remembered for the next visit.
   */
  const [viewMode, setViewModeState] = useState<ViewMode>("split");
  /** List width in % of the screen in the split view (draggable divider). */
  const [listPct, setListPct] = useState(50);
  const splitRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const fromUrl = sp.get("view");
    // "Search on the map" from the home page: phones open on the map too.
    if (sp.has("near") && !window.matchMedia("(min-width: 1024px)").matches) setMobileMap(true);
    let saved: string | null = null;
    let savedPct: string | null = null;
    try {
      saved = localStorage.getItem("nv:view");
      savedPct = localStorage.getItem("nv:listPct");
    } catch {}
    const v = fromUrl ?? saved;
    if (v === "list" || v === "map" || v === "split") setViewModeState(v);
    const pct = Number(savedPct);
    if (pct >= MIN_LIST_PCT && pct <= MAX_LIST_PCT) setListPct(pct);
  }, []);

  const setViewMode = (v: ViewMode) => {
    setViewModeState(v);
    try {
      localStorage.setItem("nv:view", v);
    } catch {}
    const url = new URL(window.location.href);
    if (v === "split") url.searchParams.delete("view");
    else url.searchParams.set("view", v);
    window.history.replaceState(window.history.state, "", url.toString());
  };

  const startDividerDrag = (e: React.PointerEvent) => {
    e.preventDefault();
    const box = splitRef.current?.getBoundingClientRect();
    if (!box) return;
    let last = listPct;
    const onMove = (ev: PointerEvent) => {
      const pct = ((ev.clientX - box.left) / box.width) * 100;
      last = Math.round(Math.min(MAX_LIST_PCT, Math.max(MIN_LIST_PCT, pct)));
      setListPct(last);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      document.body.style.userSelect = "";
      try {
        localStorage.setItem("nv:listPct", String(last));
      } catch {}
    };
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };
  /** Phones show either the list or a full-screen map (toggle button at the bottom). */
  const [mobileMap, setMobileMap] = useState(false);

  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<"offer" | "what" | null>(
    null
  );
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  // Text of the last picked suggestion: don't search again for it.
  const pickedRef = useRef<PickedPlace | null>(
    initialParams.place && initialParams.placeBbox
      ? { value: initialParams.place, bbox: initialParams.placeBbox }
      : // the place already searched: no suggestions until it's changed
        initialParams.location
        ? { value: initialParams.location }
        : null
  );
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const whereInputRef = useRef<HTMLInputElement>(null);

  const [location, setLocation] = useState(initialParams.location ?? initialParams.place ?? "");
  const [offer, setOffer] = useState<"" | "buy" | "rent">(
    initialParams.offer ?? ""
  );
  const [types, setTypes] = useState<string[]>(initialParams.types ?? []);
  const [minPrice, setMinPrice] = useState(initialParams.minPrice ?? "");
  const [maxPrice, setMaxPrice] = useState(initialParams.maxPrice ?? "");
  const [minArea, setMinArea] = useState(initialParams.minArea ?? "");
  const [maxArea, setMaxArea] = useState(initialParams.maxArea ?? "");
  const [keyword, setKeyword] = useState(initialParams.keyword ?? "");
  const [isNewBuild, setIsNewBuild] = useState(!!initialParams.isNewBuild);
  const [reduced, setReduced] = useState(!!initialParams.reduced);

  const [draftMinPrice, setDraftMinPrice] = useState(minPrice);
  const [draftMaxPrice, setDraftMaxPrice] = useState(maxPrice);
  const [draftMinArea, setDraftMinArea] = useState(minArea);
  const [draftMaxArea, setDraftMaxArea] = useState(maxArea);
  const [draftKeyword, setDraftKeyword] = useState(keyword);
  const [draftIsNewBuild, setDraftIsNewBuild] = useState(isNewBuild);
  const [draftReduced, setDraftReduced] = useState(reduced);
  const [draftTypes, setDraftTypes] = useState<string[]>(types);
  const [draftLocation, setDraftLocation] = useState(location);
  const [draftOffer, setDraftOffer] = useState<"" | "buy" | "rent">(offer);

  // Lock body scroll; list pane scrolls internally.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    const query = location.trim();
    if (query.length < 2 || query === pickedRef.current?.value) {
      setSuggestions([]);
      setIsSearching(false);
      setShowDropdown(false);
      return;
    }

    const timeoutId = setTimeout(async () => {
      try {
        setIsSearching(true);
        // Own endpoint: all towns/districts/regions (lib/places) + listing counts.
        const response = await fetch(
          suggestUrl(query, locale)
        );

        if (!response.ok) {
          throw new Error(`Location suggest failed: ${response.status}`);
        }

        const data = await response.json();
        const results = Array.isArray(data) ? data.slice(0, 8) : [];
        setSuggestions(results);
        // Only while the person is typing in the box.
        setShowDropdown(document.activeElement === whereInputRef.current);
      } catch (error) {
        console.error("City autocomplete error:", error);
        setSuggestions([]);
        setShowDropdown(false);
      } finally {
        setIsSearching(false);
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [location, regionNames, locale]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
        setActiveDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const offerValueLabel = offer ? tSearch(offer) : tSearch("offerPlaceholder");

  const PROPERTY_TYPE_TREE = useMemo(
    () => [
      {
        key: "flats",
        label: tSearch("typeCategoryFlats"),
        description: tSearch("typeCategoryFlatsDesc"),
        Icon: Building2,
        items: [
          { value: "flat_studio", label: tSearch("typeFlatStudio") },
          { value: "flat_1", label: tSearch("typeFlat1") },
          { value: "flat_2", label: tSearch("typeFlat2") },
          { value: "flat_3", label: tSearch("typeFlat3") },
          { value: "flat_4", label: tSearch("typeFlat4") },
          { value: "flat_5p", label: tSearch("typeFlat5p") },
        ],
      },
      {
        key: "houses",
        label: tSearch("typeCategoryHouses"),
        description: tSearch("typeCategoryHousesDesc"),
        Icon: Home,
        items: [
          { value: "house_family", label: tSearch("typeHouseFamily") },
          { value: "house_villa", label: tSearch("typeHouseVilla") },
          { value: "house_cottage", label: tSearch("typeHouseCottage") },
        ],
      },
      {
        key: "land",
        label: tSearch("typeCategoryLand"),
        description: tSearch("typeCategoryLandDesc"),
        Icon: LandPlot,
        items: [
          { value: "land_family", label: tSearch("typeLandFamily") },
          { value: "land_commercial", label: tSearch("typeLandCommercial") },
          { value: "land_garden", label: tSearch("typeLandGarden") },
        ],
      },
    ],
    [tSearch]
  );

  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [typesDraftOpen, setTypesDraftOpen] = useState(false);

  const typesLabel = useMemo(() => {
    if (types.length === 0) return tSearch("whatPlaceholder");

    const selected: Array<{ label: string; category: string }> = [];
    for (const cat of PROPERTY_TYPE_TREE) {
      for (const it of cat.items) {
        if (types.includes(it.value)) {
          selected.push({ label: it.label, category: cat.label });
        }
      }
    }

    if (selected.length === 0) return tSearch("whatPlaceholder");

    // If exactly one selected, show context (Category: Label)
    if (selected.length === 1) {
      return `${selected[0].category}: ${selected[0].label}`;
    }

    // If multiple, keep it clean and compact
    return `${tSearch("selected")} (${selected.length})`;
  }, [PROPERTY_TYPE_TREE, tSearch, types]);

  const selectedTypeChips = useMemo(() => {
    const chips: Array<{ key: string; label: string }> = [];
    for (const cat of PROPERTY_TYPE_TREE) {
      for (const it of cat.items) {
        if (types.includes(it.value)) {
          chips.push({ key: it.value, label: it.label });
        }
      }
    }
    return chips;
  }, [PROPERTY_TYPE_TREE, types]);

  const offerOptions: Array<{
    value: "buy" | "rent";
    label: string;
    subtext: string;
  }> = [
    { value: "buy", label: tSearch("buy"), subtext: tSearch("buySubtext") },
    { value: "rent", label: tSearch("rent"), subtext: tSearch("rentSubtext") },
  ];

  const whatOptions: Array<{
    value: string;
    label: string;
    subtext: string;
  }> = [
    {
      value: "house",
      label: tPropertyTypes("HOUSE"),
      subtext: tSearch("houseSubtext"),
    },
    {
      value: "apartment",
      label: tPropertyTypes("APARTMENT"),
      subtext: tSearch("apartmentSubtext"),
    },
    {
      value: "commercial",
      label: tPropertyTypes("COMMERCIAL"),
      subtext: tSearch("commercialSubtext"),
    },
    {
      value: "land",
      label: tPropertyTypes("LAND"),
      subtext: tSearch("landSubtext"),
    },
  ];

  const handleSelectSuggestion = (suggestion: LocationSuggestion) => {
    const selectedCity = suggestionValue(suggestion);
    pickedRef.current = { value: selectedCity, bbox: suggestion.bbox ?? null };
    setLocation(selectedCity);
    setSuggestions([]);
    setShowDropdown(false);
  };

  const isSelected = (value: string, list: string[]) => list.includes(value);
  const toggleValue = (value: string, list: string[], set: (v: string[]) => void) => {
    set(
      list.includes(value) ? list.filter((x) => x !== value) : [...list, value]
    );
  };

  const setCategoryAll = (catKey: string, checked: boolean, list: string[], set: (v: string[]) => void) => {
    const cat = PROPERTY_TYPE_TREE.find((c) => c.key === catKey);
    if (!cat) return;
    const values = cat.items.map((i) => i.value);
    if (checked) {
      set(Array.from(new Set([...list, ...values])));
    } else {
      set(list.filter((v) => !values.includes(v)));
    }
  };

  const isCategoryAllChecked = (catKey: string, list: string[]) => {
    const cat = PROPERTY_TYPE_TREE.find((c) => c.key === catKey);
    if (!cat) return false;
    return cat.items.every((i) => list.includes(i.value));
  };

  /**
   * With no place typed in, keep searching the area shown on the map
   * (moved map or drawn area), so changing e.g. the price doesn't jump
   * the map elsewhere.
   */
  const keepMapArea = (params: URLSearchParams) => {
    if (params.get("location") || params.get("place")) return;
    const cur = new URLSearchParams(window.location.search);
    for (const k of ["bbox", "area"]) {
      const v = cur.get(k);
      if (v) params.set(k, v);
    }
  };

  // Moving the map searches its area: the typed place no longer applies.
  useEffect(() => {
    const onMapArea = () => {
      setLocation("");
      setDraftLocation("");
    };
    window.addEventListener("nv:map-area", onMapArea);
    return () => window.removeEventListener("nv:map-area", onMapArea);
  }, []);

  const onSearch = () => {
    const params = new URLSearchParams();
    setLocationParams(params, location, pickedRef.current);
    if (offer) params.set("offer", offer);
    if (types.length > 0) params.set("types", types.join(","));
    if (minPrice) params.set("minPrice", minPrice);
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (minArea) params.set("minArea", minArea);
    if (maxArea) params.set("maxArea", maxArea);
    if (keyword.trim()) params.set("keyword", keyword.trim());
    if (isNewBuild) params.set("isNewBuild", "true");
    if (reduced) params.set("reduced", "true");
    keepMapArea(params);
    if (viewMode !== "split") params.set("view", viewMode);
    router.push(`/${locale}/properties?${params.toString()}`);
  };

  const showMap = viewMode !== "list";
  const showList = viewMode !== "map";

  return (
    <div className="bg-white">
      {/* Top filter bar */}
      <div className="w-full bg-white border-b border-gray-200 p-4 z-10 sticky top-0">
        <div
          ref={barRef}
          className="max-w-7xl 2xl:max-w-[1600px] mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between w-full gap-3 lg:gap-4"
        >
          {/* Inputs group */}
          <div className="w-full lg:flex-1 min-w-0">
            <div className="w-full bg-white rounded-2xl lg:rounded-full border border-gray-200 shadow-sm px-2 py-1 lg:px-3 lg:py-3">
              <div className="flex flex-col lg:flex-row gap-3 lg:gap-4 items-stretch lg:items-center">
                {/* Where */}
                <div
                  className="relative flex items-center px-3 py-2 gap-2 w-full lg:w-auto lg:flex-[2] lg:min-w-[140px] xl:min-w-[180px] cursor-pointer hover:bg-gray-50 rounded-lg min-h-12"
                  onClick={() => {
                    whereInputRef.current?.focus();
                    setActiveDropdown(null);
                  }}
                >
                  <svg
                    className="w-4 h-4 text-red-600 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 11c1.657 0 3-1.343 3-3s-1.343-3-3-3-3 1.343-3 3 1.343 3 3 3z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19.5 10.5c0 6-7.5 11-7.5 11s-7.5-5-7.5-11a7.5 7.5 0 1115 0z"
                    />
                  </svg>
                  <span className="font-bold text-sm text-gray-900 whitespace-nowrap">
                    {tSearch("whereLabel")}
                  </span>
                  <input
                    ref={whereInputRef}
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    onFocus={() => setShowDropdown(suggestions.length > 0)}
                    placeholder={tSearch("wherePlaceholder")}
                    className="bg-transparent outline-none border-0 w-full text-sm text-gray-600 placeholder-gray-400 placeholder:text-sm"
                  />

                  {showDropdown && (suggestions.length > 0 || isSearching) && (
                    <div className="absolute left-0 right-0 top-full mt-2 z-50 bg-white shadow-xl rounded-xl max-h-72 overflow-y-auto border border-gray-200 p-2">
                      <div className="text-sm font-bold text-gray-500 mb-2 px-2">
                        {tSearch("locationHeader")}
                      </div>
                      <ul>
                        {isSearching && suggestions.length === 0 ? (
                          <li className="px-4 py-3 text-sm text-gray-500">
                            {tSearch("loadingSuggestions")}
                          </li>
                        ) : (
                          suggestions.map((suggestion) => (
                            <LocationSuggestionRow
                              key={suggestion.place_id}
                              suggestion={suggestion}
                              onSelect={handleSelectSuggestion}
                            />
                          ))
                        )}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="hidden lg:block h-8 border-l border-gray-300" />

                {/* Offer */}
                <div
                  className="relative hidden lg:flex items-center px-3 py-2 gap-2 w-full lg:w-auto lg:flex-[1] lg:min-w-0 xl:flex-none xl:w-[210px] cursor-pointer hover:bg-gray-50 rounded-lg min-h-12 border-b border-gray-100 lg:border-b-0"
                  onClick={() => {
                    setActiveDropdown((prev) => (prev === "offer" ? null : "offer"));
                    setShowDropdown(false);
                    setTypesDraftOpen(false);
                  }}
                >
                  <svg
                    className="w-4 h-4 text-red-600 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M20 12V8a2 2 0 00-2-2h-4l-2-2H8a2 2 0 00-2 2v2m14 4v6a2 2 0 01-2 2H6a2 2 0 01-2-2v-6m16 0H4m16 0l-2.5 4.5a2 2 0 01-1.74 1H8.24a2 2 0 01-1.74-1L4 12"
                    />
                  </svg>
                  <span className="font-bold text-sm text-gray-900 whitespace-nowrap shrink-0">
                    {tSearch("offerLabel")}
                  </span>
                  <span className="w-full text-sm text-gray-600 truncate">
                    {offerValueLabel}
                  </span>

                  {activeDropdown === "offer" && (
                    <div className="absolute left-0 top-full z-50 bg-white rounded-xl shadow-2xl w-72 p-2 mt-2 border border-gray-200">
                      {offerOptions.map((option) => {
                        const isSelected = offer === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            className="w-full flex items-center justify-between p-3 hover:bg-gray-50 rounded-lg cursor-pointer text-left"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOffer(option.value);
                              setActiveDropdown(null);
                            }}
                          >
                            <div className="flex items-start gap-3">
                              <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
                                <svg
                                  className="w-4 h-4 text-gray-500"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  aria-hidden="true"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                                  />
                                </svg>
                              </div>
                              <div className="flex flex-col">
                                <span className="font-semibold text-gray-900 text-sm">
                                  {option.label}
                                </span>
                                <span className="text-xs text-gray-500">
                                  {option.subtext}
                                </span>
                              </div>
                            </div>
                            <div
                              className={`w-4 h-4 rounded-full border ${
                                isSelected
                                  ? "border-red-600 bg-red-600"
                                  : "border-gray-300 bg-white"
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="hidden lg:block h-8 border-l border-gray-300" />

                {/* What */}
                <div
                  className="relative hidden lg:flex items-center px-3 py-2 gap-2 w-full lg:w-auto lg:flex-[1.5] lg:min-w-0 xl:flex-none xl:w-[310px] cursor-pointer hover:bg-gray-50 rounded-lg min-h-12 border-b border-gray-100 lg:border-b-0"
                  onClick={() => {
                    setActiveDropdown(null);
                    setShowDropdown(false);
                    setTypesDraftOpen((v) => !v);
                  }}
                >
                  <svg
                    className="w-4 h-4 text-red-600 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M3 10l9-7 9 7v10a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1V10z"
                    />
                  </svg>
                  <span className="font-bold text-sm text-gray-900 whitespace-nowrap shrink-0">
                    {tSearch("whatLabel")}
                  </span>
                  <div className="w-full min-w-0 flex items-center gap-2">
                    {selectedTypeChips.length > 0 ? (
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          {selectedTypeChips.slice(0, 1).map((chip) => (
                            <span
                              key={chip.key}
                              className="inline-flex items-center gap-2 bg-gray-900 text-white rounded-md px-3 py-1 text-xs font-semibold"
                            >
                              {chip.label}
                              <button
                                type="button"
                                className="text-white/90 hover:text-white"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setTypes((prev) => prev.filter((x) => x !== chip.key));
                                }}
                                aria-label={tCommon("remove")}
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                        <span className="text-sm text-gray-500 truncate">
                          {tSearch("add")}…
                        </span>
                      </div>
                    ) : (
                      <span className="w-full text-sm text-gray-600 truncate">
                        {typesLabel}
                      </span>
                    )}
                  </div>

                  {typesDraftOpen && (
                    <div className="absolute left-0 top-full z-50 bg-white rounded-xl shadow-2xl w-96 p-2 mt-2 border border-gray-200">
                      <div className="max-h-80 overflow-y-auto">
                        {PROPERTY_TYPE_TREE.map((cat) => {
                          const isExpanded = expandedCategory === cat.key;
                          return (
                            <div
                              key={cat.key}
                              className="rounded-lg border border-gray-100 mb-2 overflow-hidden"
                            >
                              <button
                                type="button"
                                className="w-full flex items-center justify-between p-3 hover:bg-gray-50 text-left"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setExpandedCategory((prev) =>
                                    prev === cat.key ? null : cat.key
                                  );
                                }}
                              >
                                <div className="font-semibold text-gray-900 text-sm">
                                  {cat.label}
                                </div>
                                <div className="text-xs text-gray-500">
                                  {cat.items.filter((i) => types.includes(i.value)).length}
                                  /
                                  {cat.items.length}
                                </div>
                              </button>

                              {isExpanded && (
                                <div className="px-3 pb-3">
                                  <label className="flex items-center gap-2 py-2 text-sm text-gray-800 cursor-pointer w-full whitespace-nowrap">
                                    <input
                                      type="checkbox"
                                      checked={isCategoryAllChecked(cat.key, types)}
                                      onChange={(e) =>
                                        setCategoryAll(
                                          cat.key,
                                          e.target.checked,
                                          types,
                                          setTypes
                                        )
                                      }
                                      className="h-4 w-4 rounded border-gray-300 text-red-600 focus:ring-red-500/30"
                                    />
                                    <span className="font-semibold">
                                      {tSearch("all")}
                                    </span>
                                  </label>
                                  <div className="h-px bg-gray-100 my-1" />
                                  <div className="grid grid-cols-2 gap-3 mt-2">
                                    {cat.items.map((it) => (
                                      <label
                                        key={it.value}
                                        className="flex items-center gap-2 text-sm text-gray-800 cursor-pointer w-full whitespace-nowrap"
                                      >
                                        <input
                                          type="checkbox"
                                          checked={isSelected(it.value, types)}
                                          onChange={() =>
                                            toggleValue(it.value, types, setTypes)
                                          }
                                          className="h-4 w-4 rounded border-gray-300 text-red-600 focus:ring-red-500/30"
                                        />
                                        <span className="truncate">{it.label}</span>
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="sticky bottom-0 bg-white pt-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTypesDraftOpen(false);
                          }}
                          className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-lg transition-colors"
                        >
                          {tSearch("confirmSelection")}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

              </div>
            </div>
          </div>

          {/* Actions + map toggle: one row on phones, separate on desktop */}
          <div className="flex items-center gap-2 lg:contents">
          {/* Actions group */}
          <div className="flex flex-1 lg:flex-none items-center gap-2 shrink-0">
                  <button
              type="button"
              onClick={() => {
                setDraftLocation(location);
                setDraftOffer(offer);
                setDraftTypes(types);
                setDraftMinPrice(minPrice);
                setDraftMaxPrice(maxPrice);
                setDraftMinArea(minArea);
                setDraftMaxArea(maxArea);
                setDraftKeyword(keyword);
                setDraftIsNewBuild(isNewBuild);
                setDraftReduced(reduced);
                setIsFilterModalOpen(true);
              }}
              className="h-11 px-4 rounded-xl border border-gray-200 text-gray-900 bg-white shadow-sm hover:bg-gray-50 transition-colors inline-flex items-center justify-center gap-2 flex-1 lg:flex-none"
            >
              <SlidersHorizontal className="w-4 h-4" />
                    <span>{tSearch("filter")}</span>
            </button>

            <button
              type="button"
              onClick={onSearch}
              className="h-11 px-4 lg:px-6 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold shadow-sm transition-colors inline-flex items-center justify-center gap-2 flex-1 lg:flex-none"
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-4.35-4.35m1.85-5.15a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              {tSearch("search")}
            </button>
          </div>

          {/* Right: list / list + map / map */}
          <div className="ml-auto shrink-0 hidden lg:block">
            <div
              role="group"
              aria-label={tSearch("viewLabel")}
              className="inline-flex rounded-xl border border-gray-200 bg-white p-1 shadow-sm"
            >
              {(
                [
                  ["list", List, tSearch("viewList")],
                  ["split", Columns2, tSearch("viewSplit")],
                  ["map", MapIcon, tSearch("viewMap")],
                ] as const
              ).map(([v, Icon, label]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setViewMode(v)}
                  aria-pressed={viewMode === v}
                  title={label}
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                    viewMode === v ? "bg-gray-900 text-white" : "text-gray-700 hover:bg-gray-100"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  <span className="hidden min-[1800px]:inline">{label}</span>
                </button>
              ))}
            </div>
          </div>
          </div>
        </div>
      </div>

      {/* Advanced filters modal */}
      {isFilterModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="max-w-5xl w-full bg-white rounded-2xl overflow-hidden flex flex-col max-h-[90vh] shadow-2xl border border-gray-200">
            <div className="px-6 py-5 border-b border-gray-200 flex items-center justify-between">
              <div className="text-lg font-bold text-gray-950">
                {tSearch("megaTitle")}
              </div>
              <button
                type="button"
                onClick={() => setIsFilterModalOpen(false)}
                className="w-10 h-10 rounded-full hover:bg-gray-100 inline-flex items-center justify-center text-gray-700"
                aria-label={tCommon("close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex flex-col gap-6">
              {/* Row 1: core inputs */}
              <div className="rounded-2xl border border-gray-200 bg-white p-4">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                  <div className="relative">
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      {tSearch("whereLabel")}
                    </label>
                    <input
                      value={draftLocation}
                      onChange={(e) => setDraftLocation(e.target.value)}
                      placeholder={tSearch("wherePlaceholder")}
                      className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      {tSearch("offerLabel")}
                    </label>
                    <select
                      value={draftOffer}
                      onChange={(e) =>
                        setDraftOffer(e.target.value as "" | "buy" | "rent")
                      }
                      className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-300"
                    >
                      <option value="">{tSearch("offerPlaceholder")}</option>
                      <option value="buy">{tSearch("buy")}</option>
                      <option value="rent">{tSearch("rent")}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      {tSearch("whatLabel")}
                    </label>
                    <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
                      {/* Trigger-like field with chips */}
                      <div className="px-4 py-3 text-sm text-gray-900 border-b border-gray-200">
                        <div className="flex items-center gap-2 min-w-0">
                          {draftTypes.length === 0 ? (
                            <span className="text-gray-500">
                              {tSearch("whatPlaceholder")}
                            </span>
                          ) : (
                            <>
                              <span className="inline-flex items-center gap-2 bg-gray-900 text-white rounded-md px-3 py-1 text-xs font-semibold">
                                {tSearch("typeCategoryFlats")}
                                <button
                                  type="button"
                                  className="text-white/90 hover:text-white"
                                  onClick={() => setDraftTypes([])}
                                >
                                  ×
                                </button>
                              </span>
                              <span className="text-sm text-gray-500 truncate">
                                {tSearch("add")}…
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Category list / expanded */}
                      <div className="max-h-[320px] overflow-y-auto">
                        {PROPERTY_TYPE_TREE.map((cat) => {
                          const catChecked = isCategoryAllChecked(cat.key, draftTypes);
                          const expanded = expandedCategory === `modal-${cat.key}`;
                          const Icon = cat.Icon;
                          return (
                            <div key={cat.key} className="border-b border-gray-100 last:border-b-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedCategory((prev) =>
                                    prev === `modal-${cat.key}` ? null : `modal-${cat.key}`
                                  )
                                }
                                className="w-full px-4 py-4 flex items-center gap-4 hover:bg-gray-50 text-left"
                              >
                                <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
                                  <Icon className="w-5 h-5 text-gray-600" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="font-semibold text-gray-900">
                                    {cat.label}
                                  </div>
                                  <div className="text-sm text-gray-500 truncate">
                                    {cat.description}
                                  </div>
                                </div>
                                <label
                                  className="flex items-center gap-2 cursor-pointer"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <input
                                    type="checkbox"
                                    checked={catChecked}
                                    onChange={(e) =>
                                      setCategoryAll(
                                        cat.key,
                                        e.target.checked,
                                        draftTypes,
                                        setDraftTypes
                                      )
                                    }
                                    className="h-5 w-5 rounded border-gray-300 text-red-600 focus:ring-red-500/30"
                                  />
                                </label>
                              </button>

                              {expanded && (
                                <div className="px-4 pb-4">
                                  <div className="flex items-center justify-between mb-3">
                                    <div className="font-semibold">{cat.label}</div>
                                    <label className="flex items-center gap-2 cursor-pointer whitespace-nowrap text-sm text-gray-700">
                                      <span>{tSearch("all")}</span>
                                      <input
                                        type="checkbox"
                                        checked={catChecked}
                                        onChange={(e) =>
                                          setCategoryAll(
                                            cat.key,
                                            e.target.checked,
                                            draftTypes,
                                            setDraftTypes
                                          )
                                        }
                                        className="h-5 w-5 rounded border-gray-300 text-red-600 focus:ring-red-500/30"
                                      />
                                    </label>
                                  </div>
                                  <div className="space-y-3">
                                    {cat.items.map((it) => (
                                      <label
                                        key={it.value}
                                        className="flex items-center justify-between gap-4 cursor-pointer w-full"
                                      >
                                        <span className="text-sm text-gray-800">
                                          {it.label}
                                        </span>
                                        <input
                                          type="checkbox"
                                          checked={isSelected(it.value, draftTypes)}
                                          onChange={() =>
                                            toggleValue(it.value, draftTypes, setDraftTypes)
                                          }
                                          className="h-5 w-5 rounded border-gray-300 text-red-600 focus:ring-red-500/30"
                                        />
                                      </label>
                                    ))}
                                  </div>
                                  <div className="mt-4">
                                    <button
                                      type="button"
                                      className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-3 rounded-lg transition-colors"
                                      onClick={() => setExpandedCategory(null)}
                                    >
                                      {tSearch("confirmSelection")}
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 2: special features */}
              <div className="rounded-2xl border border-gray-200 bg-white p-4">
                <div className="flex flex-col sm:flex-row gap-4">
                  <label className="flex items-center gap-2 cursor-pointer w-full whitespace-nowrap text-sm font-medium text-gray-900">
                    <input
                      type="checkbox"
                      checked={draftIsNewBuild}
                      onChange={(e) => setDraftIsNewBuild(e.target.checked)}
                      className="h-4 w-4 rounded border-gray-300 text-red-600 focus:ring-red-500/30"
                    />
                    {tSearch("onlyNew")}
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer w-full whitespace-nowrap text-sm font-medium text-gray-900">
                    <input
                      type="checkbox"
                      checked={draftReduced}
                      onChange={(e) => setDraftReduced(e.target.checked)}
                      className="h-4 w-4 rounded border-gray-300 text-red-600 focus:ring-red-500/30"
                    />
                    {tSearch("onlyReduced")}
                  </label>
                </div>
              </div>

              {/* Row 3: price */}
              <div className="rounded-2xl border border-gray-200 bg-white p-4">
                <div className="text-sm font-semibold text-gray-900 mb-3">
                  {tSearch("price")}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      {tSearch("priceFrom")} (€)
                    </label>
                    <input
                      value={draftMinPrice}
                      onChange={(e) => setDraftMinPrice(e.target.value)}
                      placeholder="0"
                      inputMode="numeric"
                      className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      {tSearch("priceTo")} (€)
                    </label>
                    <input
                      value={draftMaxPrice}
                      onChange={(e) => setDraftMaxPrice(e.target.value)}
                      placeholder="∞"
                      inputMode="numeric"
                      className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-300"
                    />
                  </div>
                </div>
              </div>

              {/* Row 4: area */}
              <div className="rounded-2xl border border-gray-200 bg-white p-4">
                <div className="text-sm font-semibold text-gray-900 mb-3">
                  {tSearch("area")}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      {tSearch("areaFrom")} (m²)
                    </label>
                    <input
                      value={draftMinArea}
                      onChange={(e) => setDraftMinArea(e.target.value)}
                      placeholder="0"
                      inputMode="numeric"
                      className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-300"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      {tSearch("areaTo")} (m²)
                    </label>
                    <input
                      value={draftMaxArea}
                      onChange={(e) => setDraftMaxArea(e.target.value)}
                      placeholder="∞"
                      inputMode="numeric"
                      className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-300"
                    />
                  </div>
                </div>
              </div>

              {/* Row 5: keyword */}
              <div className="rounded-2xl border border-gray-200 bg-white p-4">
                <div className="text-sm font-semibold text-gray-900 mb-3">
                  {tSearch("keyword")}
                </div>
                <input
                  value={draftKeyword}
                  onChange={(e) => setDraftKeyword(e.target.value)}
                  placeholder={tSearch("keywordPlaceholder")}
                  className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-300"
                />
              </div>
            </div>

            <div className="border-t p-4 flex justify-between items-center bg-gray-50">
              <button
                type="button"
                onClick={() => {
                  setDraftLocation("");
                  setDraftOffer("");
                  setDraftTypes([]);
                  setDraftMinPrice("");
                  setDraftMaxPrice("");
                  setDraftMinArea("");
                  setDraftMaxArea("");
                  setDraftKeyword("");
                  setDraftIsNewBuild(false);
                  setDraftReduced(false);
                }}
                className="text-sm text-gray-500 underline hover:text-gray-700"
              >
                {tSearch("clear")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLocation(draftLocation.trim());
                  setOffer(draftOffer);
                  setTypes(draftTypes);
                  setMinPrice(draftMinPrice.trim());
                  setMaxPrice(draftMaxPrice.trim());
                  setMinArea(draftMinArea.trim());
                  setMaxArea(draftMaxArea.trim());
                  setKeyword(draftKeyword.trim());
                  setIsNewBuild(draftIsNewBuild);
                  setReduced(draftReduced);
                  setIsFilterModalOpen(false);
                  // Apply immediately, matching reference UX.
                  const params = new URLSearchParams();
                  setLocationParams(params, draftLocation, pickedRef.current);
                  if (draftOffer) params.set("offer", draftOffer);
                  if (draftTypes.length > 0) params.set("types", draftTypes.join(","));
                  if (draftMinPrice.trim()) params.set("minPrice", draftMinPrice.trim());
                  if (draftMaxPrice.trim()) params.set("maxPrice", draftMaxPrice.trim());
                  if (draftMinArea.trim()) params.set("minArea", draftMinArea.trim());
                  if (draftMaxArea.trim()) params.set("maxArea", draftMaxArea.trim());
                  if (draftKeyword.trim()) params.set("keyword", draftKeyword.trim());
                  if (draftIsNewBuild) params.set("isNewBuild", "true");
                  if (draftReduced) params.set("reduced", "true");
                  keepMapArea(params);
                  router.push(`/${locale}/properties?${params.toString()}`);
                }}
                className="rounded-xl bg-red-600 hover:bg-red-700 text-white px-6 py-3 text-sm font-bold transition-colors"
              >
                {tSearch("showResults")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Split-screen area */}
      <div
        ref={splitRef}
        style={{ ["--list-w" as string]: `${listPct}%` }}
        className="relative h-[calc(100vh-140px)] lg:h-[calc(100vh-172px)] overflow-hidden flex flex-col lg:flex-row"
      >
        {/* LEFT: List */}
        <div
          className={`${mobileMap ? "hidden " : ""}${
            showList ? "lg:block" : "lg:hidden"
          } w-full h-full overflow-y-auto p-4 md:p-6 ${
            showMap ? "lg:w-[var(--list-w)] lg:shrink-0" : ""
          }`}
        >
          <div className={showMap ? "" : "mx-auto max-w-7xl"}>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-950 tracking-tight">
                {tProperties("resultsTitle")}
              </h1>
              <div className="mt-2 text-sm text-gray-500">
                {pagination?.totalIsCapped
                  ? tProperties("resultsCountCapped", { count: pagination.total })
                  : tProperties("resultsCount", {
                      count: pagination?.total ?? properties.length,
                    })}
              </div>
            </div>
            <SaveSearchButton />
          </div>

          {/* Card columns follow the list's width: 1 on phones, 2 in the
              split view, 3–4 when the list has the whole screen. */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-[repeat(auto-fill,minmax(300px,1fr))]">
            {properties.map((property) => (
              <div
                key={property.id}
                // Highlights this listing's pin on the map while hovered.
                onMouseEnter={() =>
                  window.dispatchEvent(new CustomEvent("nv:hover-listing", { detail: property.id }))
                }
                onMouseLeave={() =>
                  window.dispatchEvent(new CustomEvent("nv:hover-listing", { detail: null }))
                }
              >
                <PropertyCard property={property} locale={locale} tProperties={tProperties} />
              </div>
            ))}
          </div>

          {pagination && pagination.pageCount > 1 && (
            <div className="mt-8 flex items-center justify-between gap-4">
              <button
                type="button"
                disabled={pagination.page <= 1}
                onClick={() => {
                  const params = new URLSearchParams(window.location.search);
                  params.set("page", String(Math.max(1, pagination.page - 1)));
                  router.push(`/${locale}/properties?${params.toString()}`);
                }}
                className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-800 disabled:opacity-40"
              >
                ←
              </button>
              <div className="text-sm text-gray-600">
                {pagination.page} / {pagination.pageCount}
              </div>
              <button
                type="button"
                disabled={pagination.page >= pagination.pageCount}
                onClick={() => {
                  const params = new URLSearchParams(window.location.search);
                  params.set(
                    "page",
                    String(Math.min(pagination.pageCount, pagination.page + 1))
                  );
                  router.push(`/${locale}/properties?${params.toString()}`);
                }}
                className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-800 disabled:opacity-40"
              >
                →
              </button>
            </div>
          )}
          </div>
        </div>

        {/* Draggable divider between list and map (split view only) */}
        {viewMode === "split" && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={tSearch("viewResize")}
            aria-valuenow={listPct}
            aria-valuemin={MIN_LIST_PCT}
            aria-valuemax={MAX_LIST_PCT}
            tabIndex={0}
            onPointerDown={startDividerDrag}
            onKeyDown={(e) => {
              const step = e.key === "ArrowLeft" ? -5 : e.key === "ArrowRight" ? 5 : 0;
              if (!step) return;
              e.preventDefault();
              const next = Math.min(MAX_LIST_PCT, Math.max(MIN_LIST_PCT, listPct + step));
              setListPct(next);
              try {
                localStorage.setItem("nv:listPct", String(next));
              } catch {}
            }}
            className="group relative z-10 hidden w-0 cursor-col-resize lg:block"
          >
            <div className="absolute inset-y-0 -left-1.5 w-3" />
            <div className="absolute inset-y-0 left-0 w-px bg-gray-200 group-hover:bg-gray-400" />
            <div className="absolute top-1/2 -left-2 flex h-10 w-4 -translate-y-1/2 items-center justify-center rounded-full border border-gray-300 bg-white shadow-sm group-hover:border-gray-500">
              <div className="h-5 w-0.5 rounded bg-gray-400" />
            </div>
          </div>
        )}

        {/* RIGHT: Map */}
        {(showMap || mobileMap) && (
          <div
            className={`${
              mobileMap
                ? "fixed inset-x-0 top-16 bottom-0 z-[650] pb-16 lg:static lg:z-0 lg:pb-0"
                : "hidden relative z-0"
            } ${showMap ? "lg:block" : "lg:hidden"} w-full lg:flex-1 lg:min-w-0 lg:h-full overflow-hidden bg-white flex flex-col lg:block`}
          >
            {/* Phones: the search stays at hand above the map. A tap goes
                back to the search bar to change the place or the filters. */}
            {mobileMap && (
              <div className="lg:hidden flex gap-2 px-3 py-2 border-b border-gray-200 bg-white">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMap(false);
                    window.scrollTo({ top: 0 });
                  }}
                  className="flex-1 min-w-0 inline-flex items-center gap-2 rounded-full border border-gray-200 px-4 py-2.5 text-sm shadow-sm text-left"
                >
                  <svg className="w-4 h-4 text-red-600 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                    <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
                    <circle cx="12" cy="9.5" r="2.5" />
                  </svg>
                  <span className="font-semibold text-gray-900 shrink-0">{tSearch("whereLabel")}</span>
                  <span className={`truncate ${location ? "text-gray-900" : "text-gray-400"}`}>
                    {location || tSearch("wherePlaceholder")}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMap(false);
                    window.scrollTo({ top: 0 });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-900 shadow-sm"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  {tSearch("filter")}
                </button>
              </div>
            )}
            <div className="flex-1 min-h-0 w-full lg:h-full">
              <MapSearch
                key={mobileMap ? "mobile" : "desktop"}
                fallback={properties as unknown as Array<{ latitude: number | null; longitude: number | null }>}
              />
            </div>
            {/* Map-only view: one tap back to the listings in this area */}
            {viewMode === "map" && (
              <button
                type="button"
                onClick={() => setViewMode("split")}
                className="absolute bottom-6 left-1/2 z-[600] hidden -translate-x-1/2 items-center gap-2 rounded-full bg-gray-900 px-5 py-3 text-sm font-semibold text-white shadow-lg hover:bg-gray-800 lg:inline-flex"
              >
                <List className="h-4 w-4" aria-hidden />
                {tSearch("viewListCount", { count: pagination?.total ?? properties.length })}
              </button>
            )}
          </div>
        )}

        {/* Phones: switch between list and map */}
        <button
          type="button"
          data-testid="mobile-map-toggle"
          onClick={() => setMobileMap((v) => !v)}
          className="lg:hidden fixed bottom-4 left-1/2 z-[700] -translate-x-1/2 inline-flex items-center gap-2 rounded-full bg-gray-900 px-5 py-3 text-sm font-semibold text-white shadow-lg"
        >
          {mobileMap ? <List className="w-4 h-4" /> : <MapIcon className="w-4 h-4" />}
          {mobileMap ? tSearch("listShow") : tSearch("mapShow")}
        </button>
      </div>
    </div>
  );
}

