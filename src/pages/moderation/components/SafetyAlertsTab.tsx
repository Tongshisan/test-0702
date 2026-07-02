import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface SafetyAlert {
  id: string;
  user_id: string;
  alert_type: string;
  severity: string;
  description: string;
  evidence: Record<string, unknown>;
  created_at: string;
  profile?: {
    display_name: string | null;
    avatar_url: string | null;
  };
  ai_suggestion?: {
    risk_score: number;
    confidence: number;
    recommendation: string;
    suggested_action: string;
    explanation: string;
    factors: string[];
    mod_decision: string | null;
    mod_notes: string | null;
  };
}

export default function SafetyAlertsTab() {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<SafetyAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "critical" | "warning" | "pending">("all");
  const [selectedAlert, setSelectedAlert] = useState<string | null>(null);
  const [modNotes, setModNotes] = useState("");

  useEffect(() => {
    if (!user) return;
    loadAlerts();
  }, [user]);

  const loadAlerts = async () => {
    setLoading(true);

    // Fetch pattern detection alerts from the last 30 days
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString();
    const { data: patterns } = await supabase
      .from("connection_audit_log")
      .select("id, user_id, action, target_user_id, metadata, created_at, profiles:user_id(display_name, avatar_url)")
      .eq("action", "report")
      .gte("created_at", thirtyDaysAgo)
      .order("created_at", { ascending: false })
      .limit(100);

    // Fetch AI suggestions for these alerts
    const alertIds = patterns?.map((p) => p.id) || [];
    const { data: suggestions } = alertIds.length > 0
      ? await supabase
          .from("safety_alert_suggestions")
          .select("*")
          .in("alert_id", alertIds)
          .order("created_at", { ascending: false })
      : { data: [] };

    // Also fetch held messages as alerts
    const { data: held } = await supabase
      .from("held_messages")
      .select("id, sender_id, flag_reason, content_preview, created_at, profiles:sender_id(display_name, avatar_url)")
      .eq("status", "held")
      .order("created_at", { ascending: false })
      .limit(50);

    // Also fetch login anomalies
    const { data: anomalies } = await supabase
      .from("login_anomalies")
      .select("id, user_id, anomaly_type, severity, details, created_at, profiles:user_id(display_name, avatar_url)")
      .is("resolved_at", null)
      .order("created_at", { ascending: false })
      .limit(50);

    const mappedAlerts: SafetyAlert[] = [];

    // Map pattern alerts
    patterns?.forEach((p) => {
      const suggestion = suggestions?.find((s) => s.alert_id === p.id);
      mappedAlerts.push({
        id: p.id,
        user_id: p.user_id,
        alert_type: (p.metadata as Record<string, unknown>)?.alert_type as string || "pattern_detected",
        severity: (p.metadata as Record<string, unknown>)?.severity as string || "medium",
        description: (p.metadata as Record<string, unknown>)?.description as string || "Pattern detected",
        evidence: (p.metadata as Record<string, unknown>)?.evidence as Record<string, unknown> || {},
        created_at: p.created_at,
        profile: p.profiles as { display_name: string | null; avatar_url: string | null } | undefined,
        ai_suggestion: suggestion ? {
          risk_score: suggestion.risk_score,
          confidence: suggestion.confidence,
          recommendation: suggestion.recommendation,
          suggested_action: suggestion.suggested_action,
          explanation: suggestion.explanation,
          factors: suggestion.factors || [],
          mod_decision: suggestion.mod_decision,
          mod_notes: suggestion.mod_notes,
        } : undefined,
      });
    });

    // Map held messages as alerts
    held?.forEach((h) => {
      mappedAlerts.push({
        id: `held-${h.id}`,
        user_id: h.sender_id,
        alert_type: "held_message",
        severity: "warning",
        description: `Message flagged: ${h.flag_reason}`,
        evidence: { content_preview: h.content_preview, flag_reason: h.flag_reason },
        created_at: h.created_at,
        profile: h.profiles as { display_name: string | null; avatar_url: string | null } | undefined,
      });
    });

    // Map login anomalies
    anomalies?.forEach((a) => {
      mappedAlerts.push({
        id: `anomaly-${a.id}`,
        user_id: a.user_id,
        alert_type: `login_${a.anomaly_type}`,
        severity: a.severity,
        description: `Login anomaly: ${a.anomaly_type}`,
        evidence: a.details as Record<string, unknown> || {},
        created_at: a.created_at,
        profile: a.profiles as { display_name: string | null; avatar_url: string | null } | undefined,
      });
    });

    // Sort by created_at desc
    mappedAlerts.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    setAlerts(mappedAlerts);
    setLoading(false);
  };

  const getAISuggestion = async (alert: SafetyAlert) => {
    if (alert.ai_suggestion) return;

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    await fetch(
      `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/ai-suggest-mod-action`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alert_id: alert.id,
          alert_type: alert.alert_type,
          user_id: alert.user_id,
          evidence: alert.evidence,
        }),
      }
    );

    await loadAlerts();
  };

  const handleModDecision = async (alertId: string, decision: "accepted" | "rejected" | "modified", action?: string) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    await supabase.from("safety_alert_suggestions").update({
      mod_decision: decision,
      mod_notes: modNotes || null,
      mod_user_id: session.user.id,
      decided_at: new Date().toISOString(),
      ...(action && { suggested_action: action }),
    }).eq("alert_id", alertId);

    // If accepted, execute the action
    if (decision === "accepted" && action) {
      const alert = alerts.find((a) => a.id === alertId);
      if (alert) {
        await executeModAction(alert.user_id, action);
      }
    }

    setModNotes("");
    await loadAlerts();
  };

  const executeModAction = async (targetUserId: string, action: string) => {
    switch (action) {
      case "ban":
        await supabase.from("profiles").update({ role: "banned" }).eq("id", targetUserId);
        break;
      case "suspend_24h":
        await supabase.from("profiles").update({ suspended_until: new Date(Date.now() + 24 * 3600000).toISOString() }).eq("id", targetUserId);
        break;
      case "mute_7d":
        await supabase.from("profiles").update({ muted_until: new Date(Date.now() + 7 * 86400000).toISOString() }).eq("id", targetUserId);
        break;
      case "warn":
        // Log warning
        await supabase.from("community_warning_actions").insert({
          target_user_id: targetUserId,
          action_type: "warn",
          reason: "AI-suggested warning based on pattern detection",
          moderator_user_id: user?.id,
        });
        break;
    }
  };

  const filtered = filter === "all"
    ? alerts
    : filter === "pending"
    ? alerts.filter((a) => !a.ai_suggestion?.mod_decision)
    : alerts.filter((a) => a.severity === filter);

  const getSeverityStyle = (severity: string) => {
    switch (severity) {
      case "critical": return { bg: "rgba(220,38,38,0.08)", color: "#dc2626", border: "rgba(220,38,38,0.2)" };
      case "warning": return { bg: "rgba(232,160,32,0.08)", color: "#e8a020", border: "rgba(232,160,32,0.2)" };
      case "medium": return { bg: "rgba(56,189,248,0.08)", color: "#38bdf8", border: "rgba(56,189,248,0.2)" };
      default: return { bg: "rgba(107,124,110,0.08)", color: "#6b7c6e", border: "rgba(107,124,110,0.2)" };
    }
  };

  const getRiskColor = (score: number) => {
    if (score >= 80) return "#dc2626";
    if (score >= 60) return "#e8a020";
    if (score >= 40) return "#38bdf8";
    return "#6b7c6e";
  };

  const getActionLabel = (action: string) => {
    switch (action) {
      case "ban": return "Ban Account";
      case "suspend_24h": return "Suspend 24h";
      case "mute_7d": return "Mute 7 Days";
      case "warn": return "Send Warning";
      case "dismiss": return "Dismiss";
      default: return action;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "#e0dbd0", borderTopColor: "var(--color-learn)" }} />
      </div>
    );
  }

  return (
    <div>
      {/* Filter tabs */}
      <div className="flex gap-1 mb-4 flex-wrap">
        {(["all", "critical", "warning", "pending"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap capitalize"
            style={filter === f ? { background: "var(--color-learn)", color: "#fff" } : { background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
          >
            {f}
            {f !== "all" && (
              <span className="ml-1.5 text-[9px]">
                ({alerts.filter((a) => f === "pending" ? !a.ai_suggestion?.mod_decision : a.severity === f).length})
              </span>
            )}
          </button>
        ))}
        <button
          onClick={loadAlerts}
          className="ml-auto px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
          style={{ background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
        >
          <i className="ri-refresh-line text-xs" /> Refresh
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-12">
          <i className="ri-shield-check-line text-3xl mb-3" style={{ color: "#d0cbc0" }} />
          <p className="text-sm font-medium" style={{ color: "#6b7c6e" }}>No safety alerts</p>
          <p className="text-xs mt-1" style={{ color: "#9aab9d" }}>Pattern detection is running. Alerts will appear here.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((alert) => {
            const severity = getSeverityStyle(alert.severity);
            const isExpanded = selectedAlert === alert.id;
            const hasSuggestion = !!alert.ai_suggestion;
            const isPending = !alert.ai_suggestion?.mod_decision;

            return (
              <div
                key={alert.id}
                className="rounded-2xl border p-4 transition-all"
                style={{ borderColor: isPending ? severity.border : "#e0dbd0", background: isExpanded ? "#faf9f6" : "#fff" }}
              >
                <div
                  className="flex items-start gap-3 cursor-pointer"
                  onClick={() => {
                    setSelectedAlert(isExpanded ? null : alert.id);
                    if (!hasSuggestion && !alert.id.startsWith("held-") && !alert.id.startsWith("anomaly-")) {
                      getAISuggestion(alert);
                    }
                  }}
                >
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: severity.bg }}>
                    <i className="ri-alert-line text-sm" style={{ color: severity.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold" style={{ color: "#1c2b1e" }}>
                        {alert.alert_type.replace(/_/g, " ")}
                      </span>
                      <span
                        className="text-[9px] font-black px-1.5 py-0.5 rounded-full"
                        style={{ background: severity.bg, color: severity.color, border: `1px solid ${severity.border}` }}
                      >
                        {alert.severity}
                      </span>
                      {isPending && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "#fef3c7", color: "#92400e" }}>
                          <i className="ri-time-line text-[8px] mr-0.5" /> Pending Review
                        </span>
                      )}
                      {alert.ai_suggestion?.mod_decision === "accepted" && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "#dcfce7", color: "#166534" }}>
                          <i className="ri-check-line text-[8px] mr-0.5" /> Actioned
                        </span>
                      )}
                    </div>
                    <p className="text-xs mt-1" style={{ color: "#6b7c6e" }}>{alert.description}</p>
                    <div className="flex items-center gap-2 mt-2 flex-wrap">
                      <span className="text-[10px]" style={{ color: "#9aab9d" }}>
                        {alert.profile?.display_name ?? "Unknown"}
                      </span>
                      <span className="text-[9px]" style={{ color: "#d0cbc0" }}>·</span>
                      <span className="text-[10px]" style={{ color: "#9aab9d" }}>
                        {new Date(alert.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                  </div>
                  <i className={`${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} style={{ color: "#9aab9d" }} />
                </div>

                {/* AI Suggestion Panel */}
                {isExpanded && hasSuggestion && (
                  <div className="mt-4 pt-4" style={{ borderTop: "1px solid #f0ece4" }}>
                    <div className="rounded-xl p-4 mb-3" style={{ background: "#f8f6f1", border: "1px solid #e0dbd0" }}>
                      <div className="flex items-center gap-2 mb-3">
                        <i className="ri-robot-2-line text-sm" style={{ color: "var(--color-learn)" }} />
                        <span className="text-xs font-bold" style={{ color: "#1c2b1e" }}>AI Recommendation</span>
                        <span
                          className="text-[9px] font-black px-1.5 py-0.5 rounded-full ml-auto"
                          style={{
                            background: `${getRiskColor(alert.ai_suggestion!.risk_score)}15`,
                            color: getRiskColor(alert.ai_suggestion!.risk_score),
                          }}
                        >
                          {alert.ai_suggestion!.confidence}% confidence
                        </span>
                      </div>

                      {/* Risk score bar */}
                      <div className="mb-3">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[10px] font-bold" style={{ color: "#6b7c6e" }}>Risk Score</span>
                          <span className="text-[10px] font-black" style={{ color: getRiskColor(alert.ai_suggestion!.risk_score) }}>
                            {alert.ai_suggestion!.risk_score}/100
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-gray-200 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${alert.ai_suggestion!.risk_score}%`,
                              background: getRiskColor(alert.ai_suggestion!.risk_score),
                            }}
                          />
                        </div>
                      </div>

                      <p className="text-xs mb-2" style={{ color: "#6b7c6e" }}>{alert.ai_suggestion!.explanation}</p>

                      {alert.ai_suggestion!.factors.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {alert.ai_suggestion!.factors.map((factor, i) => (
                            <span key={i} className="text-[9px] px-2 py-0.5 rounded-full" style={{ background: "#e0dbd0", color: "#6b7c6e" }}>
                              {factor}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Mod Actions */}
                    {isPending ? (
                      <div className="space-y-3">
                        <div className="flex gap-2 flex-wrap">
                          <button
                            onClick={() => handleModDecision(alert.id, "accepted", alert.ai_suggestion!.suggested_action)}
                            className="px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                            style={{ background: getRiskColor(alert.ai_suggestion!.risk_score) }}
                          >
                            <i className="ri-check-line mr-1" />
                            Accept: {getActionLabel(alert.ai_suggestion!.suggested_action)}
                          </button>
                          <button
                            onClick={() => handleModDecision(alert.id, "rejected")}
                            className="px-4 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                            style={{ background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
                          >
                            <i className="ri-close-line mr-1" />
                            Reject
                          </button>
                        </div>
                        <div className="flex gap-2 flex-wrap">
                          {["ban", "suspend_24h", "mute_7d", "warn", "dismiss"].map((action) => (
                            <button
                              key={action}
                              onClick={() => handleModDecision(alert.id, "modified", action)}
                              className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
                              style={{
                                background: alert.ai_suggestion!.suggested_action === action ? `${getRiskColor(alert.ai_suggestion!.risk_score)}15` : "#f8f6f1",
                                color: alert.ai_suggestion!.suggested_action === action ? getRiskColor(alert.ai_suggestion!.risk_score) : "#6b7c6e",
                                border: "1px solid #e0dbd0",
                              }}
                            >
                              {getActionLabel(action)}
                            </button>
                          ))}
                        </div>
                        <textarea
                          value={modNotes}
                          onChange={(e) => setModNotes(e.target.value)}
                          placeholder="Add notes about your decision (optional)..."
                          maxLength={500}
                          className="w-full rounded-lg border border-gray-200 px-3 py-2 text-xs focus:border-[var(--color-success)] focus:outline-none resize-none"
                          rows={2}
                        />
                      </div>
                    ) : (
                      <div className="rounded-lg p-3" style={{ background: alert.ai_suggestion!.mod_decision === "accepted" ? "#dcfce7" : "#f8f6f1" }}>
                        <p className="text-xs font-bold" style={{ color: alert.ai_suggestion!.mod_decision === "accepted" ? "#166534" : "#6b7c6e" }}>
                          Decision: {alert.ai_suggestion!.mod_decision}
                          {alert.ai_suggestion!.mod_notes && (
                            <span className="font-normal"> — {alert.ai_suggestion!.mod_notes}</span>
                          )}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Simple actions for non-AI alerts */}
                {isExpanded && !hasSuggestion && (
                  <div className="flex gap-2 mt-3 pt-3" style={{ borderTop: "1px solid #f0ece4" }}>
                    <button
                      onClick={() => handleModDecision(alert.id, "accepted", "warn")}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                      style={{ background: "#e8a020" }}
                    >
                      Warn
                    </button>
                    <button
                      onClick={() => handleModDecision(alert.id, "accepted", "mute_7d")}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                      style={{ background: "#f8f6f1", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
                    >
                      Mute 7d
                    </button>
                    <button
                      onClick={() => handleModDecision(alert.id, "dismiss")}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                      style={{ background: "#f8f6f1", color: "#9aab9d", border: "1px solid #e0dbd0" }}
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}