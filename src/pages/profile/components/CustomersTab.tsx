import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAdminView } from "@/contexts/AdminViewContext";

interface ClientRow {
  link_id: string;
  client_id: string;
  status: "pending" | "linked" | "declined";
  requested_at: string;
  responded_at: string | null;
  display_name: string | null;
  email: string | null;
  system_count: number;
  systems: { id: string; name: string; setup_type: string; setup_color: string; voltage: string }[];
}

export default function CustomersTab({ installerId }: { installerId: string }) {
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "pending" | "linked">("all");
  const [responding, setResponding] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { setViewedUser } = useAdminView();
  const navigate = useNavigate();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: links } = await supabase
        .from("installer_clients")
        .select("id, client_id, status, requested_at, responded_at")
        .eq("installer_id", installerId)
        .order("requested_at", { ascending: false });

      if (!links || links.length === 0) { setClients([]); setLoading(false); return; }

      const clientIds = links.map((l) => l.client_id as string);

      const [profilesRes, setupsRes] = await Promise.all([
        supabase.from("profiles").select("id, display_name, email").in("id", clientIds),
        supabase.from("saved_systems")
          .select("id, name, setup_type, setup_color, voltage, user_id")
          .in("user_id", clientIds)
          .is("deleted_at", null)
          .order("saved_at", { ascending: false }),
      ]);

      const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id as string, p]));
      const setupsByUser = new Map<string, typeof setupsRes.data>(); 
      (setupsRes.data ?? []).forEach((s) => {
        const uid = s.user_id as string;
        if (!setupsByUser.has(uid)) setupsByUser.set(uid, []);
        setupsByUser.get(uid)!.push(s);
      });

      setClients(
        links.map((l) => {
          const prof = profileMap.get(l.client_id as string);
          const userSetups = setupsByUser.get(l.client_id as string) ?? [];
          return {
            link_id: l.id as string,
            client_id: l.client_id as string,
            status: l.status as "pending" | "linked" | "declined",
            requested_at: l.requested_at as string,
            responded_at: (l.responded_at ?? null) as string | null,
            display_name: (prof?.display_name ?? null) as string | null,
            email: (prof?.email ?? null) as string | null,
            system_count: userSetups.length,
            systems: userSetups.slice(0, 4).map((s) => ({
              id: s.id as string,
              name: s.name as string,
              setup_type: s.setup_type as string,
              setup_color: (s.setup_color ?? "var(--color-warning)") as string,
              voltage: s.voltage as string,
            })),
          };
        })
      );
    } catch {
      setClients([]);
    } finally {
      setLoading(false);
    }
  }, [installerId]);

  useEffect(() => { load(); }, [load]);

  const respond = async (linkId: string, clientId: string, clientEmail: string | null, clientName: string | null, accept: boolean) => {
    setResponding(linkId);
    const { error } = await supabase
      .from("installer_clients")
      .update({ status: accept ? "linked" : "declined", responded_at: new Date().toISOString() })
      .eq("id", linkId);
    setResponding(null);
    if (!error) {
      setClients((prev) =>
        prev.map((c) => c.link_id === linkId ? { ...c, status: accept ? "linked" : "declined" } : c)
      );
      if (accept) setExpandedId(clientId);
    }
    void clientEmail; void clientName;
  };

  const handleOpenSystem = (client: ClientRow, systemId?: string) => {
    setViewedUser({ id: client.client_id, email: client.email ?? "", display_name: client.display_name, role: "free" });
    navigate(systemId ? `/rigs?systemId=${systemId}` : "/rigs");
  };

  const handleRemove = async (linkId: string) => {
    await supabase.from("installer_clients").delete().eq("id", linkId);
    setClients((prev) => prev.filter((c) => c.link_id !== linkId));
  };

  const formatRelative = (iso: string) => {
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(diff / 3600000);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(diff / 86400000);
    if (days < 7) return `${days}d ago`;
    return new Date(iso).toLocaleDateString("en-AU", { month: "short", day: "numeric" });
  };

  const pending = clients.filter((c) => c.status === "pending");
  const linked = clients.filter((c) => c.status === "linked");
  const declined = clients.filter((c) => c.status === "declined");

  const filtered = filter === "pending" ? pending : filter === "linked" ? linked : clients.filter((c) => c.status !== "declined");

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: "#1c2b1e" }}>My Clients</h2>
          <p className="text-xs mt-0.5" style={{ color: "#6b7c6e" }}>
            Customers who have requested you as their installer
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 text-xs rounded-xl px-3 py-2" style={{ color: "#6b7c6e", background: "#f8f6f1", border: "1px solid #e0dbd0" }}>
            <i className="ri-links-line text-sm" style={{ color: "var(--color-learn)" }} />
            <span className="font-bold" style={{ color: "var(--color-learn)" }}>{linked.length}</span>
            <span>linked</span>
          </div>
          {pending.length > 0 && (
            <div className="flex items-center gap-1.5 text-xs rounded-xl px-3 py-2" style={{ background: "rgba(232,160,32,0.1)", border: "1px solid rgba(232,160,32,0.2)", color: "#e8a020" }}>
              <i className="ri-time-line text-sm" />
              <span className="font-bold">{pending.length}</span>
              <span>pending</span>
            </div>
          )}
        </div>
      </div>

      {/* Pending requests — always shown at top if any */}
      {pending.length > 0 && (
        <div className="mb-6">
          <p className="text-[10px] font-black uppercase tracking-widest mb-3 flex items-center gap-2" style={{ color: "#e8a020" }}>
            <i className="ri-notification-3-line" />
            New Client Requests ({pending.length})
          </p>
          <div className="flex flex-col gap-3">
            {pending.map((client) => {
              const name = client.display_name ?? client.email?.split("@")[0] ?? "Anonymous";
              return (
                <div key={client.link_id} className="rounded-2xl p-4" style={{ background: "rgba(232,160,32,0.04)", border: "1px solid rgba(232,160,32,0.15)" }}>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0" style={{ background: "rgba(232,160,32,0.15)", color: "#e8a020" }}>
                      {name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold truncate" style={{ color: "#1c2b1e" }}>{name}</p>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        {client.email && <p className="text-[10px] truncate" style={{ color: "#6b7c6e" }}>{client.email}</p>}
                        <span className="text-[9px]" style={{ color: "#d0cbc0" }}>·</span>
                        <p className="text-[10px]" style={{ color: "#e8a020" }}>{formatRelative(client.requested_at)}</p>
                        <span className="text-[9px]" style={{ color: "#d0cbc0" }}>·</span>
                        <p className="text-[10px]" style={{ color: "#6b7c6e" }}>{client.system_count} system{client.system_count !== 1 ? "s" : ""}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        onClick={() => respond(client.link_id, client.client_id, client.email, client.display_name, false)}
                        disabled={responding === client.link_id}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
                        style={{ background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
                      >
                        <i className="ri-close-line text-xs" />
                        Decline
                      </button>
                      <button
                        onClick={() => respond(client.link_id, client.client_id, client.email, client.display_name, true)}
                        disabled={responding === client.link_id}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
                        style={{ background: "var(--color-learn)" }}
                      >
                        {responding === client.link_id ? (
                          <div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                          <i className="ri-check-line text-xs" />
                        )}
                        Accept
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter tabs */}
      {(linked.length > 0 || declined.length > 0) && (
        <div className="flex gap-1 mb-4 rounded-xl p-1 w-fit" style={{ background: "#f8f6f1", border: "1px solid #e0dbd0" }}>
          {([["all", "All Clients"], ["linked", "Linked"], ["pending", "Pending"]] as const).map(([val, label]) => (
            <button
              key={val}
              onClick={() => setFilter(val)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${filter === val ? "text-white" : ""}`}
              style={filter === val ? { background: "var(--color-learn)" } : { color: "#6b7c6e" }}
            >
              {label}
              {val === "pending" && pending.length > 0 && (
                <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "rgba(232,160,32,0.2)", color: "#e8a020" }}>{pending.length}</span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Client list */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "#e0dbd0", borderTopColor: "var(--color-learn)" }} />
        </div>
      ) : filtered.length === 0 && pending.length === 0 ? (
        <div className="text-center py-16 rounded-2xl" style={{ background: "#f8f6f1", border: "1px dashed #e0dbd0" }}>
          <i className="ri-briefcase-4-line text-4xl mb-3" style={{ color: "#d0cbc0" }} />
          <p className="text-sm font-medium" style={{ color: "#6b7c6e" }}>No clients yet</p>
          <p className="text-xs mt-1 max-w-xs mx-auto" style={{ color: "#9aab9d" }}>
            When customers search for and request you as their installer, they&apos;ll appear here for your approval.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((client) => {
            const name = client.display_name ?? client.email?.split("@")[0] ?? "Anonymous";
            const isExpanded = expandedId === client.client_id;
            const isLinked = client.status === "linked";

            return (
              <div
                key={client.link_id}
                className="rounded-2xl border transition-all"
                style={{ borderColor: isLinked ? "#e0dbd0" : "#f0ece4", background: isLinked ? "#fff" : "#faf9f6" }}
              >
                {/* Client row */}
                <div
                  className="flex items-center gap-3 p-4 cursor-pointer"
                  onClick={() => isLinked && setExpandedId(isExpanded ? null : client.client_id)}
                >
                  <div className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0" style={{ background: isLinked ? "rgba(249,115,22,0.1)" : "#f0ece4", color: isLinked ? "var(--color-warning)" : "#9aab9d" }}>
                    {name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className={`text-sm font-bold truncate ${isLinked ? "" : ""}`} style={{ color: isLinked ? "#1c2b1e" : "#9aab9d" }}>{name}</p>
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap" style={isLinked ? { background: "rgba(34,197,94,0.08)", borderColor: "rgba(34,197,94,0.2)", color: "#16a34a" } : { background: "#f0ece4", borderColor: "#e0dbd0", color: "#9aab9d" }}>
                        {isLinked ? "Linked" : "Declined"}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      {client.email && <p className="text-[10px] truncate" style={{ color: "#9aab9d" }}>{client.email}</p>}
                      <span className="text-[9px]" style={{ color: "#d0cbc0" }}>·</span>
                      <p className="text-[10px]" style={{ color: "#9aab9d" }}>{client.system_count} system{client.system_count !== 1 ? "s" : ""}</p>
                      <span className="text-[9px]" style={{ color: "#d0cbc0" }}>·</span>
                      <p className="text-[10px]" style={{ color: "#9aab9d" }}>Requested {formatRelative(client.requested_at)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {isLinked && (
                      <button
                        onClick={(e) => { e.stopPropagation(); handleOpenSystem(client); }}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                        style={{ background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.2)", color: "var(--color-warning)" }}
                      >
                        <i className="ri-eye-line text-xs" />
                        View
                      </button>
                    )}
                    {isLinked && (
                      <button
                        onClick={(e) => { e.stopPropagation(); setExpandedId(isExpanded ? null : client.client_id); }}
                        className="w-7 h-7 flex items-center justify-center transition-colors cursor-pointer"
                        style={{ color: "#9aab9d" }}
                      >
                        <i className={`${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-base`} />
                      </button>
                    )}
                    <button
                      onClick={(e) => { e.stopPropagation(); handleRemove(client.link_id); }}
                      className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer"
                      style={{ color: "#d0cbc0" }}
                      title="Remove client"
                    >
                      <i className="ri-delete-bin-line text-xs" />
                    </button>
                  </div>
                </div>

                {/* Expanded systems */}
                {isExpanded && isLinked && client.systems.length > 0 && (
                  <div className="px-4 pb-4 border-t pt-3" style={{ borderColor: "#f0ece4" }}>
                    <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "#9aab9d" }}>Their Systems</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {client.systems.map((sys) => (
                        <button
                          key={sys.id}
                          onClick={() => handleOpenSystem(client, sys.id)}
                          className="flex items-center gap-2.5 p-2.5 rounded-xl border transition-all cursor-pointer text-left"
                          style={{ borderColor: "#e0dbd0", background: "#faf9f6" }}
                        >
                          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${sys.setup_color}20` }}>
                            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: sys.setup_color }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold truncate" style={{ color: "#1c2b1e" }}>{sys.name}</p>
                            <p className="text-[9px] capitalize" style={{ color: "#9aab9d" }}>{sys.setup_type} · {sys.voltage}</p>
                          </div>
                          <i className="ri-arrow-right-line text-xs flex-shrink-0" style={{ color: "#d0cbc0" }} />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-6 flex items-start gap-2 text-xs rounded-xl p-3" style={{ background: "#f8f6f1", border: "1px solid #e0dbd0", color: "#9aab9d" }}>
        <i className="ri-information-line mt-0.5 flex-shrink-0" />
        <p>
          Opening a client&apos;s system loads their data with an admin banner visible only to you. Your own data is unaffected.
        </p>
      </div>
    </div>
  );
}
