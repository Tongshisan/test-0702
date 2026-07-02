import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/lib/supabase";
import { computeReputation } from "@/pages/community/components/ReputationBadge";
import BlockButton from "@/components/feature/BlockButton";
import MessageRequestModal from "@/components/feature/MessageRequestModal";
import ReportUserModal from "@/components/feature/ReportUserModal";
import FollowButton from "@/components/feature/FollowButton";
import VerificationBadge from "@/components/feature/VerificationBadge";
import { useMessageRequests } from "@/hooks/useMessageRequests";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";

interface BuildSpec {
  systemName: string;
  systemType: string;
  voltage: number;
  color: string;
  icon: string;
  battery?: string;
  solar?: string;
  mppt?: string;
  inverter?: string;
  location?: string;
}

interface UserStats {
  display_name: string;
  question_count: number;
  answer_count: number;
  best_answer_count: number;
  upvotes_received: number;
  top_tags: string[];
  member_since: string;
  warning_count: number;
  is_suspended: boolean;
  roles: string[];
  buildSpec?: BuildSpec | null;
  showBuildSpec?: boolean;
}

interface Props {
  displayName: string;
  userId?: string | null;
  children: React.ReactNode;
  disabled?: boolean;
}

const POPUP_WIDTH = 264;
const POPUP_MARGIN = 8;

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const days = Math.floor(diff / 86400000);
  if (days < 30) return `${days}d ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
}

export default function UserMiniProfile({ displayName, userId, children, disabled }: Props) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { canMessageUser } = useMessageRequests(user?.id);
  const [open, setOpen] = useState(false);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [popupStyle, setPopupStyle] = useState<React.CSSProperties>({});
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [canMessage, setCanMessage] = useState(false);
  const triggerRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Calculate smart popup position
  const calcPosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const popupHeight = 380;

    let left = rect.left;
    if (left + POPUP_WIDTH > vw - POPUP_MARGIN) {
      left = vw - POPUP_WIDTH - POPUP_MARGIN;
    }
    if (left < POPUP_MARGIN) left = POPUP_MARGIN;

    const spaceAbove = rect.top;
    const spaceBelow = vh - rect.bottom;

    let top: number;
    let transformOrigin: string;

    if (spaceAbove >= popupHeight + POPUP_MARGIN || spaceAbove >= spaceBelow) {
      top = rect.top - POPUP_MARGIN;
      transformOrigin = "bottom left";
      setPopupStyle({
        position: "fixed",
        left,
        bottom: vh - top,
        top: "auto",
        width: POPUP_WIDTH,
        zIndex: 9999,
        transformOrigin,
      });
    } else {
      top = rect.bottom + POPUP_MARGIN;
      transformOrigin = "top left";
      setPopupStyle({
        position: "fixed",
        left,
        top,
        bottom: "auto",
        width: POPUP_WIDTH,
        zIndex: 9999,
        transformOrigin,
      });
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popupRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const update = () => calcPosition();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [open, calcPosition]);

  const fetchStats = useCallback(async () => {
    if (stats || loading) return;
    setLoading(true);

    if (userId) {
      const [profRes, questionsRes, answersRes, bestRes, buildRes] = await Promise.all([
        supabase.from("profiles").select("display_name, created_at, warning_count, is_suspended, roles, show_rig_in_profile, upvotes_received_total").eq("id", userId).maybeSingle(),
        supabase.from("community_questions").select("id, tags").eq("user_id", userId).eq("status", "approved"),
        supabase.from("community_answers").select("id").eq("user_id", userId),
        supabase.from("community_answers").select("id").eq("user_id", userId).eq("is_best_answer", true),
        supabase.from("community_rigs").select("system_snapshot, location_snapshot, system_type, voltage").eq("user_id", userId).eq("is_anonymous", false).order("published_at", { ascending: false }).limit(1),
      ]);

      const prof = profRes.data as { display_name?: string; created_at?: string; warning_count?: number; is_suspended?: boolean; roles?: string[]; show_rig_in_profile?: boolean; upvotes_received_total?: number } | null;
      const questions = (questionsRes.data ?? []) as { id: string; tags: string[] }[];
      const answers = (answersRes.data ?? []) as { id: string }[];
      const bestAnswers = (bestRes.data ?? []) as { id: string }[];
      const latestBuild = (buildRes.data ?? [])[0] as { system_snapshot: Record<string, unknown>; location_snapshot: Record<string, unknown> | null; system_type: string; voltage: number } | undefined;

      const tagCounts: Record<string, number> = {};
      questions.forEach((q) => q.tags?.forEach((t) => { tagCounts[t] = (tagCounts[t] ?? 0) + 1; }));
      const topTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
      const totalUpvotes = prof?.upvotes_received_total ?? 0;

      const showBuild = prof?.show_rig_in_profile !== false;
      let buildSpec: BuildSpec | null = null;
      if (showBuild && latestBuild) {
        const snap = latestBuild.system_snapshot as Record<string, unknown>;
        const loc = latestBuild.location_snapshot as Record<string, unknown> | null;
        const ec = (snap?.existingComponents ?? {}) as Record<string, Record<string, unknown>>;
        const typeColors: Record<string, string> = { van: "var(--color-warning)", cabin: "#10b981", rv: "#f59e0b", marine: "#06b6d4", ute: "#a3e635", shed: "#e879f9" };
        const typeIcons: Record<string, string> = { van: "ri-car-line", cabin: "ri-home-3-line", rv: "ri-caravan-line", marine: "ri-ship-line", ute: "ri-truck-line", shed: "ri-tools-line" };
        buildSpec = {
          systemName: (snap?.name as string) ?? "My System",
          systemType: latestBuild.system_type,
          voltage: latestBuild.voltage,
          color: typeColors[latestBuild.system_type] ?? "var(--color-warning)",
          icon: typeIcons[latestBuild.system_type] ?? "ri-car-line",
          battery: ec?.battery ? `${(ec.battery.ah as number) * (ec.battery.qty as number)}Ah ${String(ec.battery.chemistry ?? "").toUpperCase()}` : undefined,
          solar: ec?.panels ? `${(ec.panels.qty as number) * (ec.panels.watts as number)}W solar` : undefined,
          mppt: ec?.mppt ? `${ec.mppt.brand as string} ${ec.mppt.maxChargeA as number}A MPPT` : undefined,
          inverter: ec?.inverter ? `${ec.inverter.watts as number}W inverter` : undefined,
          location: (loc?.locationName as string)?.split(",")[0] ?? undefined,
        };
      }

      setStats({
        display_name: prof?.display_name ?? displayName,
        question_count: questions.length,
        answer_count: answers.length,
        best_answer_count: bestAnswers.length,
        upvotes_received: totalUpvotes,
        top_tags: topTags,
        member_since: prof?.created_at ?? new Date().toISOString(),
        warning_count: prof?.warning_count ?? 0,
        is_suspended: prof?.is_suspended ?? false,
        roles: prof?.roles ?? ["member"],
        buildSpec,
        showBuildSpec: showBuild,
      });

      if (user && userId) {
        const canMsg = await canMessageUser(userId);
        setCanMessage(canMsg);
      }
    } else {
      const mockMap: Record<string, Partial<UserStats>> = {
        "OffGridOliver": { question_count: 12, answer_count: 47, best_answer_count: 8, upvotes_received: 134, top_tags: ["Battery", "DC-DC", "Wiring"] },
        "SolarSarah": { question_count: 6, answer_count: 31, best_answer_count: 5, upvotes_received: 89, top_tags: ["Solar Panels", "MPPT", "Lithium"] },
        "VanLifeMike": { question_count: 18, answer_count: 9, best_answer_count: 1, upvotes_received: 42, top_tags: ["Van", "Battery", "DC-DC"] },
        "CabinBuilder": { question_count: 8, answer_count: 22, best_answer_count: 4, upvotes_received: 67, top_tags: ["Cabin", "AGM", "Sizing"] },
        "MarineMax": { question_count: 5, answer_count: 14, best_answer_count: 2, upvotes_received: 38, top_tags: ["Marine", "Inverter", "Wiring"] },
      };
      const mock = mockMap[displayName] ?? { question_count: 2, answer_count: 5, best_answer_count: 0, upvotes_received: 8, top_tags: ["General"] };
      setStats({
        display_name: displayName,
        question_count: mock.question_count ?? 2,
        answer_count: mock.answer_count ?? 5,
        best_answer_count: mock.best_answer_count ?? 0,
        upvotes_received: mock.upvotes_received ?? 8,
        top_tags: mock.top_tags ?? ["General"],
        member_since: new Date(Date.now() - 86400000 * 180).toISOString(),
        warning_count: 0,
        is_suspended: false,
        roles: ["member"],
      });
    }
    setLoading(false);
  }, [stats, loading, userId, displayName, user, canMessageUser]);

  const openPopup = useCallback(() => {
    if (disabled) return;
    calcPosition();
    fetchStats();
    setOpen(true);
  }, [disabled, calcPosition, fetchStats]);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    if (open) { setOpen(false); return; }
    openPopup();
  };

  const handleMouseEnter = () => {
    if (disabled) return;
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    timeoutRef.current = setTimeout(() => openPopup(), 350);
  };

  const handleMouseLeave = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    closeTimeoutRef.current = setTimeout(() => setOpen(false), 200);
  };

  const handlePopupMouseEnter = () => {
    if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
  };

  const handlePopupMouseLeave = () => {
    closeTimeoutRef.current = setTimeout(() => setOpen(false), 200);
  };

  const handleMessageClick = () => {
    if (!userId) return;
    if (canMessage) {
      navigate(`/messages?user=${userId}`);
    } else {
      setShowRequestModal(true);
    }
  };

  const rep = stats ? computeReputation({
    questionCount: stats.question_count,
    answerCount: stats.answer_count,
    upvotesReceived: stats.upvotes_received,
    bestAnswerCount: stats.best_answer_count,
    isSuspended: stats.is_suspended,
    warningCount: stats.warning_count,
  }) : null;

  const topBadge = rep?.badges[rep.badges.length - 1] ?? null;
  const isModerator = stats?.roles?.includes("moderator");
  const isValidator = stats?.roles?.includes("validator");
  const isTrustedBuilder = stats?.roles?.includes("trusted_builder");
  const isTopContributor = rep && rep.score >= 500;

  const popup = open ? (
    <div
      ref={popupRef}
      className="border rounded-2xl overflow-hidden"
      style={{ ...popupStyle, background: "var(--color-surface)", borderColor: "var(--color-surface-border)", boxShadow: "0 8px 32px color-mix(in srgb, #0000.12)" }}
      onMouseEnter={handlePopupMouseEnter}
      onMouseLeave={handlePopupMouseLeave}
    >
      {/* Header */}
      <div className="px-4 py-3 border-b flex items-center gap-3" style={{ borderColor: "#e8e2d8" }}>
        <div className="w-10 h-10 rounded-full border flex items-center justify-center text-sm font-black flex-shrink-0" style={{ background: "rgba(249,115,22,0.12)", borderColor: "rgba(249,115,22,0.25)", color: "var(--color-warning)" }}>
          {(stats?.display_name ?? displayName).slice(0, 2).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold text-ink truncate">{stats?.display_name ?? displayName}</p>
          <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
            {isModerator && (
              <span className="flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] whitespace-nowrap">
                <i className="ri-shield-user-line text-[9px]" />MOD
              </span>
            )}
            {isValidator && (
              <span className="flex items-center gap-0.5 text-[9px] font-black px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] whitespace-nowrap">
                <i className="ri-shield-check-line text-[9px]" />VALIDATOR
              </span>
            )}
            {stats && (
              <span className="text-[10px] text-ink-faint">Member {timeAgo(stats.member_since)}</span>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-6">
          <div className="w-4 h-4 border-2 border-[#d6cfc4] border-t-[var(--color-learn)] rounded-full animate-spin" />
        </div>
      ) : stats && rep ? (
        <div className="p-4 flex flex-col gap-3">
          {/* Rep score */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full border" style={{ background: "rgba(249,115,22,0.08)", borderColor: "rgba(249,115,22,0.2)" }}>
              <i className="ri-star-line text-[#f97316] text-xs" />
              <span className="text-xs font-black text-[#f97316]">{rep.score}</span>
              <span className="text-[10px] text-[#f97316]/60">reputation</span>
            </div>
            {topBadge && (
              <div
                className="flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap"
                style={{ borderColor: `${topBadge.color}30`, backgroundColor: `${topBadge.color}10`, color: topBadge.color }}
              >
                <i className={`${topBadge.icon} text-[10px]`} />
                {topBadge.label}
              </div>
            )}
          </div>

          {/* Verification badges */}
          <div className="flex flex-wrap gap-1">
            {isTrustedBuilder && (
              <VerificationBadge type="build" size="sm" />
            )}
            {isTopContributor && (
              <VerificationBadge type="contributor" size="sm" />
            )}
          </div>

          {/* Stats grid */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: "Questions", value: stats.question_count, icon: "ri-question-line", color: "var(--color-warning)" },
              { label: "Answers", value: stats.answer_count, icon: "ri-chat-3-line", color: "var(--color-learn)" },
              { label: "Best Ans.", value: stats.best_answer_count, icon: "ri-checkbox-circle-fill", color: "#0891b2" },
            ].map((s) => (
              <div key={s.label} className="rounded-xl p-2 text-center border" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
                <p className="text-sm font-black" style={{ color: s.color }}>{s.value}</p>
                <p className="text-[9px] text-ink-faint mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Top expertise tags */}
          {stats.top_tags.length > 0 && (
            <div>
              <p className="text-[9px] text-ink-faint uppercase tracking-widest mb-1.5">Mostly answers</p>
              <div className="flex flex-wrap gap-1">
                {stats.top_tags.map((tag) => (
                  <span key={tag} className="text-[10px] px-2 py-0.5 rounded-full border text-ink-muted whitespace-nowrap" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>{tag}</span>
                ))}
              </div>
            </div>
          )}

          {/* Badges */}
          {rep.badges.length > 0 && (
            <div>
              <p className="text-[9px] text-ink-faint uppercase tracking-widest mb-1.5">Badges</p>
              <div className="flex flex-col gap-1.5">
                {rep.badges.map((b) => (
                  <div key={b.id} className="flex items-center gap-2">
                    <div
                      className="flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold whitespace-nowrap flex-shrink-0"
                      style={{ borderColor: `${b.color}30`, backgroundColor: `${b.color}10`, color: b.color }}
                    >
                      <i className={`${b.icon} text-[10px]`} />
                      {b.label}
                    </div>
                    <p className="text-[10px] text-ink-faint leading-tight">{b.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Active build spec */}
          {stats.buildSpec && (
            <div className="border rounded-xl overflow-hidden" style={{ borderColor: "var(--color-surface-border)" }}>
              <div className="flex items-center gap-2 px-3 py-2 border-b" style={{ backgroundColor: `${stats.buildSpec.color}08`, borderColor: "var(--color-surface-border)" }}>
                <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0" style={{ backgroundColor: `${stats.buildSpec.color}20` }}>
                  <i className={`${stats.buildSpec.icon} text-[10px]`} style={{ color: stats.buildSpec.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-bold text-ink truncate">{stats.buildSpec.systemName}</p>
                  <p className="text-[9px] text-ink-muted">
                    {stats.buildSpec.voltage}V · {stats.buildSpec.systemType}
                    {stats.buildSpec.location ? ` · ${stats.buildSpec.location}` : ""}
                  </p>
                </div>
                <span className="text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ backgroundColor: `${stats.buildSpec.color}15`, color: stats.buildSpec.color }}>
                  Build
                </span>
              </div>
              <div className="px-3 py-2 flex flex-col gap-1" style={{ background: "#f8f6f1" }}>
                {stats.buildSpec.battery && (
                  <div className="flex items-center gap-1.5">
                    <i className="ri-battery-2-charge-line text-[#f97316] text-[10px] flex-shrink-0" />
                    <span className="text-[10px] text-ink-muted">{stats.buildSpec.battery}</span>
                  </div>
                )}
                {stats.buildSpec.solar && (
                  <div className="flex items-center gap-1.5">
                    <i className="ri-sun-line text-[var(--color-warning)] text-[10px] flex-shrink-0" />
                    <span className="text-[10px] text-ink-muted">{stats.buildSpec.solar}</span>
                  </div>
                )}
                {stats.buildSpec.mppt && (
                  <div className="flex items-center gap-1.5">
                    <i className="ri-cpu-line text-[#0891b2] text-[10px] flex-shrink-0" />
                    <span className="text-[10px] text-ink-muted">{stats.buildSpec.mppt}</span>
                  </div>
                )}
                {stats.buildSpec.inverter && (
                  <div className="flex items-center gap-1.5">
                    <i className="ri-flashlight-line text-[var(--color-accent)] text-[10px] flex-shrink-0" />
                    <span className="text-[10px] text-ink-muted">{stats.buildSpec.inverter}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Action buttons */}
          {userId && user && user.id !== userId && (
            <div className="flex flex-col gap-2 pt-2 border-t" style={{ borderColor: "#e8e2d8" }}>
              <div className="flex gap-2">
                <button
                  onClick={handleMessageClick}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: "var(--color-learn)" }}
                >
                  <i className="ri-message-3-line text-xs" />
                  {canMessage ? "Message" : "Request to Message"}
                </button>
                <FollowButton targetUserId={userId} size="sm" />
                <BlockButton targetUserId={userId} targetUserName={stats?.display_name ?? displayName} variant="icon" size="sm" />
              </div>
              <button
                onClick={() => setShowReportModal(true)}
                className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{ background: "rgba(220,38,38,0.06)", color: "#dc2626", border: "1px solid rgba(220,38,38,0.15)" }}
              >
                <i className="ri-flag-line text-xs" />
                Report User
              </button>
            </div>
          )}

          {/* Upvotes */}
          <div className="flex items-center gap-1.5 pt-1 border-t" style={{ borderColor: "#e8e2d8" }}>
            <i className="ri-arrow-up-circle-line text-ink-faint text-xs" />
            <span className="text-[10px] text-ink-faint">{stats.upvotes_received} upvotes received from the community</span>
          </div>
        </div>
      ) : null}
    </div>
  ) : null;

  return (
    <div className="relative inline-flex" ref={triggerRef}>
      <button
        onClick={handleClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className="cursor-pointer hover:opacity-80 transition-opacity"
      >
        {children}
      </button>
      {typeof document !== "undefined" && popup
        ? createPortal(popup, document.body)
        : null}
      {userId && (
        <MessageRequestModal
          receiverId={userId}
          receiverName={stats?.display_name ?? displayName}
          isOpen={showRequestModal}
          onClose={() => setShowRequestModal(false)}
          onSent={() => setCanMessage(true)}
        />
      )}
      {userId && (
        <ReportUserModal
          reportedUserId={userId}
          reportedUserName={stats?.display_name ?? displayName}
          isOpen={showReportModal}
          onClose={() => setShowReportModal(false)}
        />
      )}
    </div>
  );
}
