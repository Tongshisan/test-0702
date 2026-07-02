import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface Trip {
  id: string;
  name: string;
  status: string;
  start_date: string | null;
}

interface Props {
  value: string | null;
  onChange: (tripId: string | null) => void;
}

export default function TripSelector({ value, onChange }: Props) {
  const { user } = useAuth();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    supabase
      .from("trips")
      .select("id, name, status, start_date")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data }) => {
        setTrips((data as Trip[]) ?? []);
        setLoading(false);
      });
  }, [user]);

  if (!user || (!loading && trips.length === 0)) return null;

  return (
    <div>
      <label className="text-[10px] font-black uppercase tracking-widest mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>
        Link to Trip
      </label>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        className="w-full px-3 py-2.5 rounded-xl text-sm focus:outline-none cursor-pointer"
        style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
      >
        <option value="">— No trip linked —</option>
        {trips.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
            {t.start_date ? ` · ${new Date(t.start_date).toLocaleDateString("en", { month: "short", day: "numeric" })}` : ""}
            {t.status === "completed" ? " (completed)" : ""}
          </option>
        ))}
      </select>
      <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
        Link this pin to an existing trip in your planner
      </p>
    </div>
  );
}