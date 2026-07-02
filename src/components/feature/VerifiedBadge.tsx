import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

interface VerifiedBadgeProps {
  page: string;
}

interface PageVerification {
  verified_at: string;
  page_label: string;
}

export default function VerifiedBadge({ page }: VerifiedBadgeProps) {
  const [verification, setVerification] = useState<PageVerification | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    supabase
      .from("page_verifications")
      .select("verified_at, page_label")
      .eq("page", page)
      .maybeSingle()
      .then(({ data }) => {
        setVerification(data as PageVerification | null);
        setChecked(true);
      });
  }, [page]);

  if (!checked || !verification) return null;

  const verifiedDate = new Date(verification.verified_at).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)", color: "var(--color-success)" }}>
      <div className="w-3.5 h-3.5 flex items-center justify-center">
        <i className="ri-shield-check-line text-xs" />
      </div>
      Fact-checked {verifiedDate}
    </div>
  );
}
