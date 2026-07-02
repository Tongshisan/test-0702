import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface Milestone {
  icon: string;
  label: string;
  sub: string;
  color: string;
  done: boolean;
  date?: string;
}

interface Props {
  memberSince: string;
  rigCount: number;
  tripsPlanned: number;
  communityAnswers: number;
  journalEntries: number;
}

export default function JourneyTimeline({
  memberSince,
  rigCount,
  tripsPlanned,
  communityAnswers,
  journalEntries,
}: Props) {
  const { user } = useAuth();
  const [firstRigDate, setFirstRigDate] = useState<string | null>(null);
  const [firstTripDate, setFirstTripDate] = useState<string | null>(null);
  const [firstAnswerDate, setFirstAnswerDate] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    Promise.all([
      supabase.from("saved_rigs").select("created_at").eq("user_id", user.id).order("created_at", { ascending: true }).limit(1).maybeSingle(),
      supabase.from("trips").select("created_at").eq("user_id", user.id).order("created_at", { ascending: true }).limit(1).maybeSingle(),
      supabase.from("community_answers").select("created_at").eq("user_id", user.id).order("created_at", { ascending: true }).limit(1).maybeSingle(),
    ]).then(([rig, trip, answer]) => {
      if (rig.data) setFirstRigDate((rig.data as { created_at: string }).created_at);
      if (trip.data) setFirstTripDate((trip.data as { created_at: string }).created_at);
      if (answer.data) setFirstAnswerDate((answer.data as { created_at: string }).created_at);
    });
  }, [user]);

  const fmt = (iso: string) =>
    new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });

  const milestones: Milestone[] = [
    {
      icon: "ri-compass-3-line",
      label: "Joined",
      sub: memberSince,
      color: "#6b7c6e",
      done: true,
      date: memberSince,
    },
    {
      icon: "ri-tools-line",
      label: rigCount > 0 ? `${rigCount} Rig${rigCount !== 1 ? "s" : ""} Built` : "First Rig",
      sub: firstRigDate ? fmt(firstRigDate) : "Not yet",
      color: "#22c55e",
      done: rigCount > 0,
      date: firstRigDate ?? undefined,
    },
    {
      icon: "ri-route-line",
      label: tripsPlanned > 0 ? `${tripsPlanned} Trip${tripsPlanned !== 1 ? "s" : ""} Planned` : "First Trip",
      sub: firstTripDate ? fmt(firstTripDate) : "Not yet",
      color: "#f97316",
      done: tripsPlanned > 0,
      date: firstTripDate ?? undefined,
    },
    {
      icon: "ri-chat-3-line",
      label: communityAnswers > 0 ? `${communityAnswers} Answer${communityAnswers !== 1 ? "s" : ""} Given` : "First Answer",
      sub: firstAnswerDate ? fmt(firstAnswerDate) : "Not yet",
      color: "#38bdf8",
      done: communityAnswers > 0,
      date: firstAnswerDate ?? undefined,
    },
    {
      icon: "ri-book-open-line",
      label: journalEntries > 0 ? `${journalEntries} Journal Entries` : "First Journal Entry",
      sub: journalEntries > 0 ? "Build documented" : "Not yet",
      color: "#e8a020",
      done: journalEntries > 0,
    },
  ];

  const doneCount = milestones.filter((m) => m.done).length;

  return (
    <div
      className="rounded-2xl border p-5"
      style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <i className="ri-map-pin-time-line text-sm" style={{ color: "var(--color-learn)" }} />
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
            Your Journey
          </p>
        </div>
        <span
          className="text-[10px] font-bold px-2.5 py-1 rounded-full"
          style={{
            background: "color-mix(in srgb, var(--color-learn) 10%, transparent)",
            color: "var(--color-learn)",
          }}
        >
          {doneCount}/{milestones.length} milestones
        </span>
      </div>

      {/* Timeline */}
      <div className="relative">
        {/* Connecting line */}
        <div
          className="absolute top-5 left-5 right-5 h-0.5 hidden sm:block"
          style={{ background: "var(--color-border)" }}
        />
        {/* Progress line */}
        <div
          className="absolute top-5 left-5 h-0.5 hidden sm:block transition-all duration-700"
          style={{
            background: "linear-gradient(to right, #22c55e, #f97316, #38bdf8, #e8a020)",
            width: `${((doneCount - 1) / (milestones.length - 1)) * (100 - 10)}%`,
          }}
        />

        <div className="flex flex-col sm:flex-row items-start sm:items-start gap-4 sm:gap-0 sm:justify-between relative z-10">
          {milestones.map((m, i) => (
            <div
              key={m.label}
              className="flex sm:flex-col items-center sm:items-center gap-3 sm:gap-2 flex-1 sm:px-1"
            >
              {/* Icon node */}
              <div
                className="w-10 h-10 flex items-center justify-center rounded-full flex-shrink-0 transition-all duration-500"
                style={
                  m.done
                    ? {
                        background: `color-mix(in srgb, ${m.color} 9%, transparent)`,
                        border: `2px solid ${m.color}`,
                        boxShadow: `0 0 0 3px color-mix(in srgb, ${m.color} 9%, transparent)`,
                      }
                    : {
                        background: "var(--color-surface)",
                        border: "2px dashed var(--color-border)",
                      }
                }
              >
                <i
                  className={`${m.icon} text-sm`}
                  style={{ color: m.done ? m.color : "var(--color-ink-faint)" }}
                />
              </div>

              {/* Label */}
              <div className="sm:text-center min-w-0">
                <p
                  className="text-[11px] font-bold leading-tight"
                  style={{ color: m.done ? "var(--color-ink)" : "var(--color-ink-faint)" }}
                >
                  {m.label}
                </p>
                <p
                  className="text-[9px] mt-0.5 leading-tight"
                  style={{ color: m.done ? "var(--color-ink-faint)" : "var(--color-border)" }}
                >
                  {m.sub}
                </p>
              </div>

              {/* Mobile connector */}
              {i < milestones.length - 1 && (
                <div
                  className="sm:hidden w-0.5 h-4 flex-shrink-0 ml-4"
                  style={{ background: m.done ? m.color : "var(--color-border)" }}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
