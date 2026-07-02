import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";

// ─── Types ────────────────────────────────────────────────────────────────────
interface InstallerProfile {
  id: string;
  display_name: string | null;
  business_name: string | null;
  business_location: string | null;
  business_bio: string | null;
  email: string | null;
}

export type ClientLinkStatus = "none" | "pending" | "linked" | "declined";

interface ClientLink {
  id: string;
  installer_id: string;
  status: ClientLinkStatus;
  requested_at: string;
  installer: InstallerProfile | null;
}

// ─── Installer Business Card (for pro/installer role users) ──────────────────
export function InstallerBusinessCard({ userId }: { userId: string }) {
  const { showToast } = useToast();
  const [businessName, setBusinessName] = useState("");
  const [businessLocation, setBusinessLocation] = useState("");
  const [businessBio, setBusinessBio] = useState("");
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    supabase
      .from("profiles")
      .select("business_name, business_location, business_bio")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          const d = data as { business_name: string | null; business_location: string | null; business_bio: string | null };
          setBusinessName(d.business_name ?? "");
          setBusinessLocation(d.business_location ?? "");
          setBusinessBio(d.business_bio ?? "");
        }
        setLoaded(true);
      });
  }, [userId]);

  const handleSave = async () => {
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        business_name: businessName.trim() || null,
        business_location: businessLocation.trim() || null,
        business_bio: businessBio.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", userId);
    setSaving(false);
    if (error) showToast("Failed to save", "error");
    else showToast("Business details saved", "success", "Customers can now find you by searching your business name or location.");
  };

  if (!loaded) return null;

  return (
    <div className="bg-[#111] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-2xl p-5">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-9 h-9 flex items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/15 flex-shrink-0">
          <i className="ri-briefcase-4-line text-[var(--color-warning)] text-base" />
        </div>
        <div>
          <p className="text-sm font-bold text-white">Your Installer Profile</p>
          <p className="text-[11px] text-white/35">Customers search for you by business name or location</p>
        </div>
        {businessName.trim() ? (
          <span className="ml-auto flex items-center gap-1 text-[9px] font-bold text-[var(--color-success)] bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] px-2 py-0.5 rounded-full whitespace-nowrap">
            <i className="ri-checkbox-circle-fill text-[9px]" />
            Listed
          </span>
        ) : (
          <span className="ml-auto flex items-center gap-1 text-[9px] font-bold text-white/25 bg-white/5 border border-white/10 px-2 py-0.5 rounded-full whitespace-nowrap">
            <i className="ri-eye-off-line text-[9px]" />
            Not listed
          </span>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[10px] font-bold text-white/40 uppercase tracking-wider mb-1.5">Business Name</label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. SolarPro Installations"
              maxLength={80}
              className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-[color-mix(in_srgb,var(--color-warning)_50%,transparent)] transition-colors"
            />
          </div>
          <div>
            <label className="block text-[10px] font-bold text-white/40 uppercase tracking-wider mb-1.5">Location / Service Area</label>
            <input
              type="text"
              value={businessLocation}
              onChange={(e) => setBusinessLocation(e.target.value)}
              placeholder="e.g. Brisbane, QLD"
              maxLength={120}
              className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-[color-mix(in_srgb,var(--color-warning)_50%,transparent)] transition-colors"
            />
          </div>
        </div>

        <div>
          <label className="block text-[10px] font-bold text-white/40 uppercase tracking-wider mb-1.5">
            Bio / Services <span className="text-white/20 normal-case font-normal">(optional)</span>
          </label>
          <textarea
            value={businessBio}
            onChange={(e) => setBusinessBio(e.target.value.slice(0, 300))}
            placeholder="Describe your services, specialties, and experience — e.g. 'Specialising in van and 4WD solar installs across SE QLD. Victron certified.'"
            rows={3}
            className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-[color-mix(in_srgb,var(--color-warning)_50%,transparent)] transition-colors resize-none"
          />
          <p className="text-[10px] text-white/20 mt-1">{businessBio.length}/300 characters</p>
        </div>

        <div className="flex justify-end pt-1">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] hover:bg-[var(--color-warning)] text-white transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? (
              <><div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />Saving...</>
            ) : (
              <><i className="ri-save-line text-xs" />Save Details</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── My Installer Search (for regular users) ──────────────────────────────────
export function MyInstallerCard({ userId }: { userId: string }) {
  const { showToast } = useToast();
  const [link, setLink] = useState<ClientLink | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<InstallerProfile[]>([]);
  const [searching, setSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadLink = useCallback(async () => {
    const { data } = await supabase
      .from("installer_clients")
      .select("id, installer_id, status, requested_at")
      .eq("client_id", userId)
      .order("requested_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data) {
      const row = data as { id: string; installer_id: string; status: ClientLinkStatus; requested_at: string };
      const { data: inst } = await supabase
        .from("profiles")
        .select("id, display_name, business_name, business_location, business_bio, email")
        .eq("id", row.installer_id)
        .maybeSingle();
      setLink({ ...row, installer: (inst as InstallerProfile) ?? null });
    } else {
      setLink(null);
    }
    setLoaded(true);
  }, [userId]);

  useEffect(() => { loadLink(); }, [loadLink]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const doSearch = useCallback(async (q: string) => {
    if (!q.trim()) { setResults([]); setShowResults(false); return; }
    setSearching(true);
    const { data } = await supabase
      .from("profiles")
      .select("id, display_name, business_name, business_location, business_bio, email")
      .in("role", ["installer", "pro"])
      .not("business_name", "is", null)
      .or(`business_name.ilike.%${q}%,business_location.ilike.%${q}%,display_name.ilike.%${q}%`)
      .limit(8);
    setResults((data as InstallerProfile[]) ?? []);
    setShowResults(true);
    setSearching(false);
  }, []);

  const handleQueryChange = (val: string) => {
    setQuery(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(val), 300);
  };

  const handleRequest = async (installer: InstallerProfile) => {
    setSaving(true);
    setShowResults(false);
    setQuery("");
    // Upsert — if previously declined, re-request
    const { error } = await supabase
      .from("installer_clients")
      .upsert(
        { installer_id: installer.id, client_id: userId, status: "pending", requested_at: new Date().toISOString(), responded_at: null },
        { onConflict: "installer_id,client_id" }
      );
    setSaving(false);
    if (error) {
      showToast("Failed to send request", "error");
    } else {
      showToast("Request sent!", "success", `${installer.business_name ?? installer.display_name} will be notified to accept your request.`);
      loadLink();
    }
  };

  const handleWithdraw = async () => {
    if (!link) return;
    setSaving(true);
    await supabase.from("installer_clients").delete().eq("id", link.id);
    setSaving(false);
    setLink(null);
    showToast("Request withdrawn", "success");
  };

  if (!loaded) return null;

  const STATUS_CONFIG = {
    pending: { label: "Request Pending", icon: "ri-time-line", color: "text-[var(--color-warning)]", bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]", desc: "Waiting for your installer to accept" },
    linked:  { label: "Linked", icon: "ri-checkbox-circle-fill", color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]", desc: "Your installer can view your systems" },
    declined:{ label: "Declined", icon: "ri-close-circle-line", color: "text-[var(--color-danger)]", bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]", desc: "Your request was declined — try another installer" },
    none:    { label: "", icon: "", color: "", bg: "", border: "", desc: "" },
  };

  return (
    <div className="bg-[#111] border border-white/8 rounded-2xl p-5">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-9 h-9 flex items-center justify-center rounded-xl bg-[#f97316]/12 flex-shrink-0">
          <i className="ri-user-star-line text-[#f97316] text-base" />
        </div>
        <div>
          <p className="text-sm font-bold text-white">My Installer</p>
          <p className="text-[11px] text-white/35">Link your installer so they can access and assist with your build</p>
        </div>
      </div>

      {/* Current link status */}
      {link && link.status !== "none" && link.installer && (() => {
        const cfg = STATUS_CONFIG[link.status];
        return (
          <div className={`flex items-start gap-3 p-3.5 rounded-xl border mb-4 ${cfg.bg} ${cfg.border}`}>
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#f97316]/30 to-[#f97316]/10 flex items-center justify-center text-sm font-bold text-[#f97316] flex-shrink-0">
              {(link.installer.business_name ?? link.installer.display_name ?? "?").charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-bold text-white truncate">
                  {link.installer.business_name ?? link.installer.display_name ?? "Installer"}
                </p>
                <span className={`flex items-center gap-1 text-[9px] font-bold px-2 py-0.5 rounded-full border ${cfg.bg} ${cfg.border} ${cfg.color} whitespace-nowrap`}>
                  <i className={`${cfg.icon} text-[9px]`} />
                  {cfg.label}
                </span>
              </div>
              {link.installer.business_location && (
                <p className="text-[11px] text-white/40 flex items-center gap-1 mt-0.5">
                  <i className="ri-map-pin-line text-[10px]" />
                  {link.installer.business_location}
                </p>
              )}
              {link.installer.business_bio && (
                <p className="text-[10px] text-white/30 mt-1.5 leading-relaxed">{link.installer.business_bio}</p>
              )}
              <p className={`text-[10px] mt-1.5 ${cfg.color}`}>{cfg.desc}</p>
            </div>
            <button
              onClick={handleWithdraw}
              disabled={saving}
              className="w-7 h-7 flex items-center justify-center rounded-lg text-white/25 hover:text-[var(--color-danger)] hover:bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0/10 transition-all cursor-pointer flex-shrink-0"
              title={link.status === "pending" ? "Withdraw request" : "Remove installer"}
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>
        );
      })()}

      {/* No link or declined — show search */}
      {(!link || link.status === "declined" || link.status === "none") && (
        <div ref={searchRef} className="relative">
          <label className="block text-[10px] font-bold text-white/40 uppercase tracking-wider mb-1.5">
            {link?.status === "declined" ? "Find Another Installer" : "Search Installers"}
          </label>
          <div className="relative">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-white/30 text-sm" />
            {searching && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 border border-[#f97316]/30 border-t-[#f97316] rounded-full animate-spin" />
            )}
            <input
              type="text"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              onFocus={() => query.trim() && setShowResults(true)}
              placeholder="Search by business name, city, or region..."
              className="w-full bg-white/[0.04] border border-white/10 rounded-xl pl-9 pr-4 py-2.5 text-sm text-white placeholder:text-white/20 focus:outline-none focus:border-[#f97316]/50 transition-colors"
            />
          </div>

          {showResults && (
            <div className="absolute top-full left-0 right-0 mt-1.5 bg-[#1a1a1a] border border-white/12 rounded-xl overflow-hidden z-30 max-h-72 overflow-y-auto">
              {results.length === 0 ? (
                <div className="px-4 py-5 text-center">
                  <i className="ri-user-search-line text-white/20 text-2xl mb-2" />
                  <p className="text-xs text-white/35">No installers found for &quot;{query}&quot;</p>
                  <p className="text-[10px] text-white/20 mt-1">Installers need to add their business details to appear here</p>
                </div>
              ) : (
                results.map((inst) => (
                  <button
                    key={inst.id}
                    onClick={() => handleRequest(inst)}
                    className="w-full flex items-start gap-3 px-4 py-3.5 hover:bg-white/5 transition-colors cursor-pointer text-left border-b border-white/5 last:border-0"
                  >
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#f97316]/30 to-[#f97316]/10 flex items-center justify-center text-xs font-bold text-[#f97316] flex-shrink-0 mt-0.5">
                      {(inst.business_name ?? inst.display_name ?? "?").charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-white truncate">
                          {inst.business_name ?? inst.display_name ?? "Installer"}
                        </p>
                        <span className="text-[9px] font-bold text-[var(--color-warning)] bg-[color-mix(in_srgb,var(--color-warning)_12%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] px-1.5 py-0.5 rounded-full whitespace-nowrap">
                          Installer
                        </span>
                      </div>
                      {inst.business_location && (
                        <p className="text-[10px] text-white/40 flex items-center gap-1 mt-0.5">
                          <i className="ri-map-pin-line text-[9px]" />
                          {inst.business_location}
                        </p>
                      )}
                      {inst.business_bio && (
                        <p className="text-[10px] text-white/30 mt-1 leading-relaxed line-clamp-2">{inst.business_bio}</p>
                      )}
                    </div>
                    <span className="text-[9px] text-[#f97316] font-bold whitespace-nowrap flex-shrink-0 mt-1">
                      Request →
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Pending — can't search again until resolved */}
      {link?.status === "pending" && (
        <p className="text-[10px] text-white/25 mt-3 flex items-center gap-1.5">
          <i className="ri-information-line" />
          You can withdraw this request and search for a different installer if needed.
        </p>
      )}

      <p className="text-[10px] text-white/20 mt-3 flex items-start gap-1.5">
        <i className="ri-shield-check-line mt-0.5 flex-shrink-0" />
        Only verified Installer-tier members appear in search. Your installer must accept before they can view your systems.
      </p>
    </div>
  );
}
