import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface TankLevel {
  id: string;
  tank_type: "fresh" | "grey" | "black" | "lpg";
  capacity_liters: number;
  current_level_liters: number | null;
  label: string | null;
}

interface AutonomyResult {
  fresh: { current_liters: number; capacity_liters: number; daily_consumption_liters: number; days_until_empty: number | null; status: "ok" | "warning" | "critical" };
  grey: { current_liters: number; capacity_liters: number; daily_production_liters: number; days_until_full: number | null; status: "ok" | "warning" | "critical" };
  black: { current_liters: number; capacity_liters: number; days_until_full: number | null; status: "ok" | "warning" | "critical" };
  lpg: { current_pct: number; capacity_liters: number; days_until_empty: number | null; status: "ok" | "warning" | "critical" };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", "")
    );
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { system_id, daily_fresh_liters = 30, daily_grey_liters = 25, daily_black_liters = 5 } = await req.json();

    if (!system_id) {
      return new Response(JSON.stringify({ error: "system_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: tanks } = await supabase
      .from("tank_levels")
      .select("id, tank_type, capacity_liters, current_level_liters, label")
      .eq("user_id", user.id)
      .eq("system_id", system_id);

    if (!tanks || tanks.length === 0) {
      return new Response(JSON.stringify({ error: "No tanks configured", tanks: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const freshTanks = tanks.filter((t: TankLevel) => t.tank_type === "fresh");
    const greyTanks = tanks.filter((t: TankLevel) => t.tank_type === "grey");
    const blackTanks = tanks.filter((t: TankLevel) => t.tank_type === "black");
    const lpgTanks = tanks.filter((t: TankLevel) => t.tank_type === "lpg");

    const totalFreshL = freshTanks.reduce((s: number, t: TankLevel) => s + (t.current_level_liters ?? 0), 0);
    const totalFreshCapL = freshTanks.reduce((s: number, t: TankLevel) => s + t.capacity_liters, 0);

    const totalGreyCurrentL = greyTanks.reduce((s: number, t: TankLevel) => s + (t.current_level_liters ?? 0), 0);
    const totalGreyCapL = greyTanks.reduce((s: number, t: TankLevel) => s + t.capacity_liters, 0);

    const totalBlackCurrentL = blackTanks.reduce((s: number, t: TankLevel) => s + (t.current_level_liters ?? 0), 0);
    const totalBlackCapL = blackTanks.reduce((s: number, t: TankLevel) => s + t.capacity_liters, 0);

    const totalLpgCurrentL = lpgTanks.reduce((s: number, t: TankLevel) => s + (t.current_level_liters ?? 0), 0);
    const totalLpgCapL = lpgTanks.reduce((s: number, t: TankLevel) => s + t.capacity_liters, 0);
    const lpgPct = totalLpgCapL > 0 ? (totalLpgCurrentL / totalLpgCapL) * 100 : 0;

    const freshDays = daily_fresh_liters > 0 && freshTanks.length > 0
      ? Math.floor(totalFreshL / daily_fresh_liters)
      : null;
    const greyDays = daily_grey_liters > 0 && greyTanks.length > 0
      ? Math.floor((totalGreyCapL - totalGreyCurrentL) / daily_grey_liters)
      : null;
    const blackDays = daily_black_liters > 0 && blackTanks.length > 0
      ? Math.floor((totalBlackCapL - totalBlackCurrentL) / daily_black_liters)
      : null;
    // LPG: rough estimate based on % remaining (30 days at 100%)
    const lpgDays = lpgTanks.length > 0 ? Math.floor((lpgPct / 100) * 30) : null;

    const result: AutonomyResult = {
      fresh: {
        current_liters: totalFreshL,
        capacity_liters: totalFreshCapL,
        daily_consumption_liters: daily_fresh_liters,
        days_until_empty: freshDays,
        status: freshDays == null ? "ok" : freshDays <= 1 ? "critical" : freshDays <= 3 ? "warning" : "ok",
      },
      grey: {
        current_liters: totalGreyCurrentL,
        capacity_liters: totalGreyCapL,
        daily_production_liters: daily_grey_liters,
        days_until_full: greyDays,
        status: greyDays == null ? "ok" : greyDays <= 1 ? "critical" : greyDays <= 2 ? "warning" : "ok",
      },
      black: {
        current_liters: totalBlackCurrentL,
        capacity_liters: totalBlackCapL,
        days_until_full: blackDays,
        status: blackDays == null ? "ok" : blackDays <= 1 ? "critical" : blackDays <= 2 ? "warning" : "ok",
      },
      lpg: {
        current_pct: lpgPct,
        capacity_liters: totalLpgCapL,
        days_until_empty: lpgDays,
        status: lpgDays == null ? "ok" : lpgDays <= 2 ? "critical" : lpgDays <= 5 ? "warning" : "ok",
      },
    };

    return new Response(JSON.stringify({ success: true, autonomy: result, tank_count: tanks.length }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (err) {
    console.error("calculate-water-autonomy fatal:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
