import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";

interface FaultCode {
  id: string;
  brand: string;
  code: string;
  title: string;
  severity: "critical" | "warning" | "info";
}

interface Props {
  brand?: string;
  keywords?: string[];
  limit?: number;
}

const SEVERITY_CONFIG: Record<string, { color: string; bg: string; label: string }> = {
  critical: { color: "var(--color-danger)", bg: "rgba(239,68,68,0.1)", label: "Critical" },
  warning:  { color: "#e8a020", bg: "rgba(232,160,32,0.1)", label: "Warning" },
  info:     { color: "#6b7c6e", bg: "rgba(107,124,110,0.1)", label: "Info" },
};

export default function InlineFaultCodes({ brand, keywords = [], limit = 3 }: Props) {
  const [codes, setCodes] = useState<FaultCode[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        let query = supabase
          .from("fault_codes")
          .select("id, brand, code, title, severity")
          .limit(limit * 2);

        if (brand) {
          query = query.eq("brand", brand);
        }
        if (keywords.length > 0) {
          const orClause = keywords.map((k) => `title.ilike.%${k}%`).join(",");
          query = query.or(orClause);
        }

        const { data } = await query;
        setCodes((data as FaultCode[])?.slice(0, limit) ?? []);
      } catch {
        setCodes([]);
      }
      setLoading(false);
    };
    load();
  }, [brand, keywords.join(","), limit]);

  if (loading) {
    return (
      <div className="rounded-xl border p-3" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
        <div className="flex items-center gap-2 mb-2">
          <div className="w-5 h-5 flex items-center justify-center rounded-md" style={{ background: "rgba(239,68,68,0.1)" }}>
            <i className="ri-error-warning-line text-[9px]" style={{ color: "var(--color-danger)" }} />
          </div>
          <p className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>Related Fault Codes</p>
        </div>
        <div className="h-8 rounded-lg animate-pulse" style={{ background: "#f0ece4" }} />
      </div>
    );
  }

  if (codes.length === 0) return null;

  return (
    <div className="rounded-xl border p-3" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 flex items-center justify-center rounded-md" style={{ background: "rgba(239,68,68,0.1)" }}>
            <i className="ri-error-warning-line text-[9px]" style={{ color: "var(--color-danger)" }} />
          </div>
          <p className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>Related Fault Codes</p>
        </div>
        <Link
          to="/support-hub?tab=faults"
          className="text-[9px] font-bold cursor-pointer whitespace-nowrap"
          style={{ color: "var(--color-build)" }}
        >
          View all <i className="ri-arrow-right-line text-[8px]" />
        </Link>
      </div>
      <div className="flex flex-col gap-1.5">
        {codes.map((fc) => {
          const sev = SEVERITY_CONFIG[fc.severity];
          return (
            <Link
              key={fc.id}
              to={`/support-hub?tab=faults&search=${encodeURIComponent(fc.code)}`}
              className="flex items-center gap-2 p-2 rounded-lg transition-all cursor-pointer group"
              style={{ background: "#fff", border: "1px solid #e8e3da" }}
            >
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md flex-shrink-0" style={{ background: sev.bg, color: sev.color }}>
                {fc.brand}
              </span>
              <span className="text-[10px] font-bold flex-shrink-0" style={{ color: sev.color }}>{fc.code}</span>
              <span className="text-[10px] truncate flex-1" style={{ color: "var(--color-ink-muted)" }}>{fc.title}</span>
              <i className="ri-arrow-right-s-line text-xs flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "#a0b0a4" }} />
            </Link>
          );
        })}
      </div>
    </div>
  );
}