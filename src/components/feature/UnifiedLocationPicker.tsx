/**
 * UnifiedLocationPicker — World-class global location search (v3)
 *
 * Architecture:
 *   • Google Places — primary search engine via Supabase Edge Function
 *   • GPS reverse geocode — via reverse-geocode Edge Function
 *
 * Features:
 *   • Global search — no country scoping
 *   • Country badge/flag on every result
 *   • Recent searches persisted to IndexedDB
 *   • Keyboard navigation (arrow keys + Enter + Escape)
 *   • Highlight matching text in results
 *   • GPS "Use current location"
 *   • Works in 4 modes: compact, full, inline, overlay
 */

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";

// ── Types ───────────────────────────────────────────────────────────────────

export interface LocationResult {
  name: string;
  lat: number;
  lon: number;
  country?: string;
  state?: string;
  postcode?: string;
  placeType?: string;
  placeId?: string;
}

interface PlaceSuggestion {
  placeId: string;
  name: string;
  address: string;
  fullText: string;
  lat?: number;
  lon?: number;
  country?: string;
  state?: string;
  postcode?: string;
  placeType?: string;
  types?: string[];
}

interface Props {
  mode: "compact" | "full" | "inline" | "overlay";
  value?: LocationResult | null;
  onSelect: (result: LocationResult) => void;
  onClear?: () => void;
  countryCode?: string;
  placeholder?: string;
  accentColor?: string;
  showTypeLabels?: boolean;
  showGPS?: boolean;
  autoFocus?: boolean;
  className?: string;
  hideScopeToggle?: boolean;
  hideCountryFlags?: boolean;
}

// ── Country flag map ────────────────────────────────────────────────────────

const COUNTRY_FLAGS: Record<string, string> = {
  au: "🇦🇺", nz: "🇳🇿", gb: "🇬🇧", us: "🇺🇸", ca: "🇨🇦", za: "🇿🇦",
  de: "🇩🇪", fr: "🇫🇷", it: "🇮🇹", es: "🇪🇸", no: "🇳🇴", se: "🇸🇪",
  pt: "🇵🇹", gr: "🇬🇷", in: "🇮🇳", th: "🇹🇭", id: "🇮🇩", mx: "🇲🇽",
  br: "🇧🇷", cl: "🇨🇱", ke: "🇰🇪", jp: "🇯🇵", kr: "🇰🇷", cn: "🇨🇳",
  ie: "🇮🇪", nl: "🇳🇱", be: "🇧🇪", ch: "🇨🇭", at: "🇦🇹", pl: "🇵🇱",
  cz: "🇨🇿", hu: "🇭🇺", ro: "🇷🇴", fi: "🇫🇮", dk: "🇩🇰", ru: "🇷🇺",
  tr: "🇹🇷", ua: "🇺🇦", ae: "🇦🇪", sa: "🇸🇦", il: "🇮🇱", eg: "🇪🇬",
  ma: "🇲🇦", tn: "🇹🇳", dz: "🇩🇿", ph: "🇵🇭", my: "🇲🇾", vn: "🇻🇳",
  sg: "🇸🇬", pk: "🇵🇰", bd: "🇧🇩", np: "🇳🇵", lk: "🇱🇰", ng: "🇳🇬",
  gh: "🇬🇭", sn: "🇸🇳", ci: "🇨🇮", cm: "🇨🇲", ao: "🇦🇴", na: "🇳🇦",
  bw: "🇧🇼", zw: "🇿🇼", mz: "🇲🇿", zm: "🇿🇲", tz: "🇹🇿", et: "🇪🇹",
  ug: "🇺🇬", rw: "🇷🇼", co: "🇨🇴", pe: "🇵🇪", ar: "🇦🇷", ve: "🇻🇪",
  ec: "🇪🇨", bo: "🇧🇴", py: "🇵🇾", uy: "🇺🇾", fj: "🇫🇯", pg: "🇵🇬",
};

function getCountryFlag(countryCode?: string): string {
  if (!countryCode) return "🌍";
  return COUNTRY_FLAGS[countryCode.toLowerCase()] ?? "🌍";
}

// ── Type label maps ─────────────────────────────────────────────────────────

const PLACE_TYPE_LABELS: Record<string, string> = {
  city: "City",
  town: "Town",
  village: "Village",
  suburb: "Suburb",
  hamlet: "Hamlet",
  locality: "Locality",
  county: "County",
  state: "State",
  region: "Region",
  national_park: "National Park",
  park: "Park",
  nature_reserve: "Reserve",
  administrative: "Region",
  boundary: "Region",
  place: "Place",
  island: "Island",
  peninsula: "Peninsula",
  bay: "Bay",
  beach: "Beach",
};

// ── Types that produce inaccurate GPS coords for solar calcs ──────────────
const REJECTED_PLACE_TYPES = new Set(["country", "continent"]);

// ── Recent searches — backed by IndexedDB via locationStore ──────────────────
import {
  getRecentLocations,
  saveRecentLocation,
  clearRecentLocations,
  type StoredRecentLocation,
} from "@/lib/locationStore";

type RecentSearch = StoredRecentLocation;

// ── Shared cache ─────────────────────────────────────────────────────────────

const searchCache = new Map<string, { data: PlaceSuggestion[]; ts: number }>();
const CACHE_TTL_MS = 60_000;

// ── Helpers ─────────────────────────────────────────────────────────────────

function getPlaceTypeLabel(item: PlaceSuggestion): string {
  if (item.placeType) return item.placeType;
  if (item.types?.length) {
    for (const t of item.types) {
      if (PLACE_TYPE_LABELS[t]) return PLACE_TYPE_LABELS[t];
    }
  }
  return "";
}

function getIconForType(typeLabel: string): string {
  if (typeLabel === "National Park" || typeLabel === "Reserve" || typeLabel === "Park") return "ri-tree-line";
  if (typeLabel === "City" || typeLabel === "Town") return "ri-building-2-line";
  if (typeLabel === "Suburb") return "ri-home-2-line";
  if (typeLabel === "Village" || typeLabel === "Hamlet") return "ri-home-line";
  if (typeLabel === "State" || typeLabel === "Region") return "ri-map-2-line";
  if (typeLabel === "Island" || typeLabel === "Peninsula") return "ri-ship-line";
  if (typeLabel === "Beach" || typeLabel === "Bay") return "ri-water-flash-line";
  return "ri-map-pin-line";
}

/** Highlight matching text segments */
function HighlightMatch({ text, query }: { text: string; query: string }) {
  if (!query.trim()) return <>{text}</>;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === query.toLowerCase() ? (
          <span key={i} className="font-extrabold" style={{ color: "var(--color-ink)" }}>
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

// ── Component ───────────────────────────────────────────────────────────────

export default function UnifiedLocationPicker({
  mode,
  value,
  onSelect,
  onClear,
  countryCode,
  placeholder = "Search city, suburb, postcode...",
  accentColor = "#f97316",
  showTypeLabels = true,
  showGPS = true,
  autoFocus = false,
  className = "",
  hideScopeToggle = false,
  hideCountryFlags = false,
}: Props) {
  const isCompact = mode === "compact";
  const isOverlay = mode === "overlay";

  const [query, setQuery] = useState(value?.name ?? "");
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [selectingPlaceId, setSelectingPlaceId] = useState<string | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchScope, setSearchScope] = useState<"global" | "country">(
    hideScopeToggle ? "global" : countryCode ? "country" : "global"
  );
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentSearches, setRecentSearches] = useState<RecentSearch[]>([]);
  const [showRecent, setShowRecent] = useState(false);
  const [noResults, setNoResults] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Load recent searches on mount (async IndexedDB)
  useEffect(() => {
    getRecentLocations().then(setRecentSearches).catch(() => {});
  }, []);

  // Sync query when value changes externally
  useEffect(() => {
    if (value?.name && value.name !== query) {
      setQuery(value.name);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value?.name]);

  // Auto-focus
  useEffect(() => {
    if (autoFocus) {
      const t = setTimeout(() => inputRef.current?.focus(), 80);
      return () => clearTimeout(t);
    }
  }, [autoFocus]);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
        setShowRecent(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Scroll active item into view
  useEffect(() => {
    if (activeIndex >= 0 && listRef.current) {
      const items = listRef.current.querySelectorAll("[data-suggestion-item]");
      const active = items[activeIndex] as HTMLElement | undefined;
      if (active) {
        active.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    }
  }, [activeIndex]);

  const allItems = useMemo(() => {
    const recents = showRecent && !query.trim() ? recentSearches : [];
    const results = showSuggestions && suggestions.length > 0 ? suggestions : [];
    return { recents, results };
  }, [showRecent, query, recentSearches, showSuggestions, suggestions]);

  const totalItems = allItems.recents.length + allItems.results.length;

  // ── Main fetch: Google Places only ──
  const fetchSuggestions = useCallback(
    async (q: string, scope: "global" | "country") => {
      if (q.trim().length < 2) {
        setSuggestions([]);
        setShowSuggestions(false);
        setNoResults(false);
        return;
      }

      const effectiveCountry = scope === "country" ? countryCode : null;
      const cacheKey = `${effectiveCountry ?? "all"}_${q.trim().toLowerCase()}`;
      const cached = searchCache.get(cacheKey);
      if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
        setSuggestions(cached.data);
        setShowSuggestions(true);
        setNoResults(cached.data.length === 0);
        return;
      }

      setSearchLoading(true);
      setNoResults(false);
      setSearchError(null);

      try {
        const { data, error } = await supabase.functions.invoke("search-places", {
          body: {
            type: "autocomplete",
            query: q.trim(),
            countryCode: scope === "country" ? countryCode : null,
            sessionToken: crypto?.randomUUID?.() ?? `${Date.now()}`,
          },
        });

        if (error) {
          console.error("Google Places invoke error:", error);
          setSearchError("Search service unavailable. Please try again in a moment.");
          setSuggestions([]);
          setShowSuggestions(false);
          setSearchLoading(false);
          return;
        }

        if (data?.error) {
          console.error("Google Places API error:", data.error, data.detail);
          const detail = typeof data.detail === "string" && data.detail.length > 0
            ? data.detail
            : (typeof data.error === "string" ? data.error : "Search service error");
          setSearchError(detail);
          setSuggestions([]);
          setShowSuggestions(false);
          setSearchLoading(false);
          return;
        }

        if (!data?.suggestions || !Array.isArray(data.suggestions)) {
          setSuggestions([]);
          setShowSuggestions(true);
          setNoResults(true);
          setSearchLoading(false);
          return;
        }

        const results = (data.suggestions as Record<string, unknown>[]).map(
          (s: Record<string, unknown>) => ({
            placeId: (s.placeId as string) ?? "",
            name: (s.name as string) ?? "",
            address: (s.address as string) ?? "",
            fullText: (s.fullText as string) ?? "",
            types: (s.types as string[]) ?? [],
            placeType: "",
          })
        );

        searchCache.set(cacheKey, { data: results, ts: Date.now() });
        setSuggestions(results);
        setShowSuggestions(true);
        setNoResults(results.length === 0);
      } catch (err) {
        console.error("Search exception:", err);
        setSearchError("Search service unavailable. Please try again in a moment.");
        setSuggestions([]);
        setShowSuggestions(false);
      }

      setSearchLoading(false);
    },
    [countryCode]
  );

  const handleInputChange = (val: string) => {
    setQuery(val);
    setSearchError(null);
    setActiveIndex(-1);
    if (!val) {
      setSuggestions([]);
      setShowSuggestions(false);
      setNoResults(false);
      setShowRecent(true);
      return;
    }
    setShowRecent(false);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(val, searchScope), 300);
  };

  const handleSelect = async (item: PlaceSuggestion | RecentSearch) => {
    // Recent search or pre-fetched place with coordinates — use directly
    if (typeof item.lat === "number" && typeof item.lon === "number") {
      const result: LocationResult = {
        name: item.name,
        lat: item.lat,
        lon: item.lon,
        country: item.country,
        state: item.state ?? undefined,
        postcode: item.postcode ?? undefined,
        placeType: item.placeType ?? undefined,
        placeId: (item as PlaceSuggestion).placeId,
      };
      setQuery(item.name);
      setShowSuggestions(false);
      setShowRecent(false);
      setSuggestions([]);
      setActiveIndex(-1);
      onSelect(result);
      saveRecentLocation(result).then(() => getRecentLocations().then(setRecentSearches)).catch(() => {});
      return;
    }

    // Need to fetch details — use Google if we have a placeId, otherwise Nominatim
    const suggestion = item as PlaceSuggestion;
    if (suggestion.placeId) {
      const isGoogleId = !suggestion.placeId.includes("-");
      setSelectingPlaceId(suggestion.placeId);
      setQuery(suggestion.name);
      setShowSuggestions(false);
      setShowRecent(false);
      setSuggestions([]);
      setActiveIndex(-1);

      if (isGoogleId) {
        try {
          const { data, error } = await supabase.functions.invoke("search-places", {
            body: {
              type: "details",
              placeId: suggestion.placeId,
              sessionToken: "",
            },
          });

          if (error || !data?.result || data?.error) {
            const detail = data?.detail || error?.message || "No place details returned";
            throw new Error(detail);
          }

          const r = data.result;
          const result: LocationResult = {
            name: r.name ?? suggestion.name,
            lat: r.lat,
            lon: r.lon,
            country: r.countryCode ?? r.country,
            state: r.state,
            postcode: r.postcode,
            placeType: r.types?.length ? PLACE_TYPE_LABELS[r.types[0]] ?? "" : suggestion.placeType,
            placeId: suggestion.placeId,
          };

          onSelect(result);
          saveRecentLocation(result).then(() => getRecentLocations().then(setRecentSearches)).catch(() => {});
        } catch (err: any) {
          const apiErr = err?.message || "Could not fetch place details. Try searching again.";
          setSearchError(apiErr);
          if (suggestion.lat && suggestion.lon) {
            const result: LocationResult = {
              name: suggestion.name,
              lat: suggestion.lat,
              lon: suggestion.lon,
              country: suggestion.country,
              state: suggestion.state,
              postcode: suggestion.postcode,
              placeType: suggestion.placeType,
              placeId: suggestion.placeId,
            };
            onSelect(result);
            saveRecentLocation(result).then(() => getRecentLocations().then(setRecentSearches)).catch(() => {});
          }
        } finally {
          setSelectingPlaceId(null);
        }
        return;
      }

      // Nominatim result — already has coordinates
      const result: LocationResult = {
        name: suggestion.name,
        lat: suggestion.lat!,
        lon: suggestion.lon!,
        country: suggestion.country,
        state: suggestion.state,
        postcode: suggestion.postcode,
        placeType: suggestion.placeType,
        placeId: suggestion.placeId,
      };
      onSelect(result);
      setSelectingPlaceId(null);
      saveRecentLocation(result).then(() => getRecentLocations().then(setRecentSearches)).catch(() => {});
    }
  };

  const handleClear = () => {
    setQuery("");
    setSuggestions([]);
    setShowSuggestions(false);
    setShowRecent(true);
    setSearchError(null);
    setNoResults(false);
    setActiveIndex(-1);
    setSelectingPlaceId(null);
    onClear?.();
    inputRef.current?.focus();
  };

  const handleGPS = () => {
    if (!navigator.geolocation) {
      setSearchError("Geolocation not supported. Search manually instead.");
      return;
    }
    setGpsLoading(true);
    setSearchError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        // Try Google reverse geocode first, fall back to raw coordinates
        try {
          const { data, error } = await supabase.functions.invoke("reverse-geocode", {
            body: { lat: latitude, lon: longitude },
          });

          if (!error && data?.result) {
            const r = data.result;
            const name = [r.placeName, r.state, r.country].filter(Boolean).join(", ");
            const placeType = r.city ? "City" : r.placeName ? "Suburb" : undefined;

            setQuery(name);
            const result: LocationResult = { name, lat: latitude, lon: longitude, country: r.countryCode, state: r.state, postcode: r.postcode, placeType };
            onSelect(result);
            saveRecentLocation(result).then(() => getRecentLocations().then(setRecentSearches)).catch(() => {});
            setGpsLoading(false);
            return;
          }
          throw error ?? new Error("No result");
        } catch {
          // Absolute fallback — just use coordinates
          const name = `${latitude.toFixed(4)}°, ${longitude.toFixed(4)}°`;
          setQuery(name);
          const result: LocationResult = { name, lat: latitude, lon: longitude };
          onSelect(result);
          saveRecentLocation(result).then(() => getRecentLocations().then(setRecentSearches)).catch(() => {});
        }
        setGpsLoading(false);
      },
      (err) => {
        setGpsLoading(false);
        const isDenied = err?.code === 1 || err?.message?.toLowerCase().includes("permission") || err?.message?.toLowerCase().includes("denied");
        setSearchError(
          isDenied ? "Location access denied. Search manually instead." : "Could not get your location. Try searching.",
        );
      },
      { timeout: 10000, enableHighAccuracy: false },
    );
  };

  // ── Keyboard navigation ───────────────────────────────────────────────────
  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!showSuggestions && !showRecent) {
        if (recentSearches.length > 0 && !query.trim()) {
          setShowRecent(true);
        } else if (suggestions.length > 0) {
          setShowSuggestions(true);
        }
      }
      setActiveIndex((prev) => {
        const next = prev + 1;
        return next >= totalItems ? 0 : next;
      });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => {
        const next = prev - 1;
        return next < 0 ? totalItems - 1 : next;
      });
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeIndex >= 0) {
        const recents = showRecent && !query.trim() ? recentSearches : [];
        const results = showSuggestions && suggestions.length > 0 ? suggestions : [];
        const all = [...recents, ...results];
        const item = all[activeIndex];
        if (item) {
          if (typeof item.lat === "number" && typeof item.lon === "number") {
            handleSelect(item as RecentSearch);
          } else {
            handleSelect(item as PlaceSuggestion);
          }
        }
      } else if (suggestions.length > 0) {
        handleSelect(suggestions[0]);
      }
    } else if (e.key === "Escape") {
      setShowSuggestions(false);
      setShowRecent(false);
      setActiveIndex(-1);
      inputRef.current?.blur();
    }
  };

  const toggleScope = () => {
    const newScope = searchScope === "global" ? "country" : "global";
    setSearchScope(newScope);
    if (query.trim().length >= 2) {
      fetchSuggestions(query, newScope);
    }
  };

  const scopeLabel =
    searchScope === "country" && countryCode
      ? `${getCountryFlag(countryCode)} ${countryCode.toUpperCase()}`
      : "🌍 Global";

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div ref={wrapperRef} className={`flex flex-col gap-2 ${className}`}>
      {/* Search input with scope badge */}
      <div className="relative">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center pointer-events-none">
          {searchLoading || selectingPlaceId ? (
            <i className="ri-loader-4-line animate-spin text-xs" style={{ color: "var(--color-ink-faint)" }} />
          ) : (
            <i
              className="ri-search-line text-xs"
              style={{ color: value ? accentColor : "var(--color-ink-muted)" }}
            />
          )}
        </div>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => handleInputChange(e.target.value)}
          onFocus={() => {
            if (!query.trim() && recentSearches.length > 0) {
              setShowRecent(true);
            } else if (suggestions.length > 0) {
              setShowSuggestions(true);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full rounded-xl pl-9 pr-24 py-3 text-sm font-medium transition-all focus:outline-none"
          style={{
            background: "var(--color-surface-alt)",
            color: "var(--color-ink)",
            border: `1.5px solid ${value ? `${accentColor}50` : "var(--color-surface-border)"}`,
          }}
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          {/* Selecting indicator */}
          {selectingPlaceId && (
            <div className="w-7 h-7 flex items-center justify-center">
              <i className="ri-loader-4-line animate-spin text-xs" style={{ color: "var(--color-ink-faint)" }} />
            </div>
          )}
          {/* Scope toggle */}
          {!selectingPlaceId && !hideScopeToggle && countryCode && (
            <button
              onClick={toggleScope}
              title={searchScope === "global" ? "Search globally" : `Search in ${countryCode.toUpperCase()}`}
              className="px-1.5 py-1 rounded-md cursor-pointer transition-all text-xs font-semibold whitespace-nowrap"
              style={{
                background: searchScope === "global" ? "var(--color-surface-alt)" : `${accentColor}15`,
                color: searchScope === "global" ? "var(--color-ink-muted)" : accentColor,
                border: `1px solid ${searchScope === "global" ? "var(--color-surface-border)" : `${accentColor}30`}`,
              }}
            >
              {scopeLabel}
            </button>
          )}
          {showGPS && !selectingPlaceId && (
            <button
              onClick={handleGPS}
              disabled={gpsLoading}
              title="Use my GPS location"
              className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-all disabled:opacity-40"
              style={{ background: "var(--color-surface-alt)", color: "var(--color-ink-muted)" }}
            >
              {gpsLoading ? (
                <i className="ri-loader-4-line animate-spin text-xs" />
              ) : (
                <i className="ri-crosshair-2-line text-xs" />
              )}
            </button>
          )}
          {query && !selectingPlaceId && (
            <button
              onClick={handleClear}
              className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-all"
              style={{ background: "var(--color-surface-alt)", color: "var(--color-ink-faint)" }}
            >
              <i className="ri-close-line text-xs" />
            </button>
          )}
        </div>

        {/* Dropdown: Recent searches + Suggestions */}
        {(showRecent || showSuggestions) && (
          <div
            ref={listRef}
            className="absolute top-full left-0 right-0 mt-1.5 rounded-xl overflow-hidden z-50 max-h-80 overflow-y-auto"
            style={{
              background: "var(--color-card)",
              border: "1px solid var(--color-surface-border)",
              boxShadow: "0 8px 32px rgba(0,0,0,0.08)",
            }}
          >
            {/* Recent searches header */}
            {showRecent && !query.trim() && recentSearches.length > 0 && (
              <div className="px-3 py-2 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                  Recent searches
                </span>
                <button
                  onClick={() => {
                    clearRecentLocations().catch(() => {});
                    setRecentSearches([]);
                  }}
                  className="text-[10px] cursor-pointer"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  Clear
                </button>
              </div>
            )}

            {/* Recent search items */}
            {showRecent &&
              !query.trim() &&
              recentSearches.map((item, idx) => {
                const isActive = activeIndex === idx;
                return (
                  <button
                    key={`recent-${item.name}-${idx}`}
                    data-suggestion-item
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelect(item);
                    }}
                    className="w-full text-left px-4 py-3 flex items-start gap-3 cursor-pointer transition-all"
                    style={{
                      borderBottom:
                        idx < recentSearches.length - 1 || suggestions.length > 0
                          ? "1px solid var(--color-surface-border)"
                          : "none",
                      background: isActive ? "var(--color-surface-alt)" : "transparent",
                    }}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseLeave={() => setActiveIndex(-1)}
                  >
                    <div
                      className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
                      style={{ background: "var(--color-surface-alt)" }}
                    >
                      <i className="ri-history-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold leading-snug" style={{ color: "var(--color-ink)", fontSize: "14px" }}>
                        {item.name}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        {item.state && (
                          <span className="text-xs font-medium" style={{ color: "var(--color-ink-muted)" }}>
                            {item.state}
                          </span>
                        )}
                        {item.country && (
                          <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
                            {hideCountryFlags ? item.country : `${getCountryFlag(item.country)} ${item.country}`}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}

            {/* Results section header */}
            {showSuggestions && suggestions.length > 0 && query.trim() && (
              <div className="px-3 py-2 flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                  Results
                </span>
                <span
                  className="text-[10px] px-1.5 py-0.5 rounded-full"
                  style={{ background: "var(--color-surface-alt)", color: "var(--color-ink-faint)" }}
                >
                  {suggestions.length}
                </span>
                <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                  via Google
                </span>
              </div>
            )}

            {/* No results state */}
            {noResults && query.trim().length >= 2 && (
              <div className="px-4 py-5 text-center">
                <div
                  className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-2"
                  style={{ background: "var(--color-surface-alt)" }}
                >
                  <i className="ri-map-pin-5-line text-lg" style={{ color: "var(--color-ink-faint)" }} />
                </div>
                <p className="text-sm font-semibold mb-1" style={{ color: "var(--color-ink)" }}>
                  No locations found
                </p>
                <p className="text-xs mb-3" style={{ color: "var(--color-ink-muted)" }}>
                  {searchScope === "country" && countryCode
                    ? `No matches for "${query}" in ${countryCode.toUpperCase()}. Try global search.`
                    : `No matches for "${query}". Try a different name or use GPS.`}
                </p>
                {searchScope === "country" && countryCode && (
                  <button
                    onClick={() => {
                      setSearchScope("global");
                      fetchSuggestions(query, "global");
                    }}
                    className="text-xs font-semibold px-3 py-1.5 rounded-lg cursor-pointer"
                    style={{ background: `${accentColor}15`, color: accentColor }}
                  >
                    Search globally
                  </button>
                )}
              </div>
            )}

            {/* Suggestion items */}
            {showSuggestions &&
              suggestions.map((item, idx) => {
                const offset = showRecent && !query.trim() ? recentSearches.length : 0;
                const isActive = activeIndex === idx + offset;
                const typeLabel = getPlaceTypeLabel(item);
                const iconClass = getIconForType(typeLabel);

                return (
                  <button
                    key={`${item.placeId}-${idx}`}
                    data-suggestion-item
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelect(item);
                    }}
                    className="w-full text-left px-4 py-3 flex items-start gap-3 cursor-pointer transition-all"
                    style={{
                      borderBottom:
                        idx < suggestions.length - 1 ? "1px solid var(--color-surface-border)" : "none",
                      background: isActive ? "var(--color-surface-alt)" : "transparent",
                    }}
                    onMouseEnter={() => setActiveIndex(idx + offset)}
                    onMouseLeave={() => setActiveIndex(-1)}
                  >
                    {/* Icon */}
                    <div
                      className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
                      style={{ background: `${accentColor}12` }}
                    >
                      <i className={`${iconClass} text-sm`} style={{ color: accentColor }} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <p className="font-bold leading-snug" style={{ color: "var(--color-ink)", fontSize: "14px" }}>
                        <HighlightMatch text={item.name} query={query} />
                      </p>

                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        {item.address && (
                          <span className="text-xs font-medium" style={{ color: "var(--color-ink-muted)" }}>
                            <HighlightMatch text={item.address} query={query} />
                          </span>
                        )}
                      </div>

                      {showTypeLabels && typeLabel && (
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span
                            className="inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded"
                            style={{ background: `${accentColor}10`, color: accentColor }}
                          >
                            {typeLabel}
                          </span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
          </div>
        )}
      </div>

      {/* GPS button (full width, below input) */}
      {showGPS && (mode === "full" || mode === "overlay") && (
        <button
          onClick={handleGPS}
          disabled={gpsLoading}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer disabled:opacity-60"
          style={{
            background: "var(--color-surface-alt)",
            borderColor: "var(--color-surface-border)",
            color: "var(--color-ink-muted)",
          }}
        >
          {gpsLoading ? (
            <>
              <i className="ri-loader-4-line animate-spin text-sm" />
              Getting your location...
            </>
          ) : (
            <>
              <i className="ri-map-pin-2-line text-sm" />
              Detect my location automatically
            </>
          )}
        </button>
      )}
      {showGPS && (mode === "full" || mode === "overlay") && (
        <p className="text-[9px] text-center" style={{ color: "var(--color-ink-faint)", marginTop: -4 }}>
          Uses your device GPS — most accurate
        </p>
      )}

      {/* Error */}
      {searchError && (
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl border text-xs"
          style={{
            background: "#fef2f2",
            borderColor: "#fecaca",
            color: "#dc2626",
          }}
        >
          <i className="ri-error-warning-line text-xs flex-shrink-0" />
          {searchError}
        </div>
      )}

      {/* Selected chip (inline mode only) */}
      {mode === "inline" && value && value.lat !== 0 && value.lon !== 0 && (
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-lg"
          style={{ background: `${accentColor}08`, border: `1px solid ${accentColor}20` }}
        >
          <i className="ri-map-pin-fill text-xs flex-shrink-0" style={{ color: accentColor }} />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
              {value.name}
            </p>
            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
              {value.lat.toFixed(2)}°, {value.lon.toFixed(2)}°
            </p>
          </div>
          <i className="ri-checkbox-circle-fill text-sm flex-shrink-0" style={{ color: accentColor }} />
        </div>
      )}
    </div>
  );
}

export { getPlaceTypeLabel, getIconForType };