import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { authenticator } from "https://esm.sh/otplib@12.0.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing auth" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: { user }, error: userError } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", "")
    );
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Invalid auth" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { action, token, secret } = await req.json();

    if (action === "generate") {
      const newSecret = authenticator.generateSecret();
      const otpauth = authenticator.keyuri(user.email!, "SolarVanApp", newSecret);

      // Store unverified secret
      await supabase.from("user_security_settings").upsert({
        user_id: user.id,
        totp_secret: newSecret,
        totp_enabled: false,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });

      return new Response(JSON.stringify({ secret: newSecret, otpauth }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "verify") {
      const { data: settings } = await supabase
        .from("user_security_settings")
        .select("totp_secret")
        .eq("user_id", user.id)
        .single();

      if (!settings?.totp_secret) {
        return new Response(JSON.stringify({ error: "No TOTP setup in progress" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const isValid = authenticator.verify({ token, secret: settings.totp_secret });
      if (!isValid) {
        return new Response(JSON.stringify({ error: "Invalid code" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Generate backup codes
      const backupCodes = Array.from({ length: 10 }, () =>
        Math.random().toString(36).substring(2, 8).toUpperCase()
      );

      await supabase.from("user_security_settings").upsert({
        user_id: user.id,
        totp_enabled: true,
        totp_verified_at: new Date().toISOString(),
        backup_codes: backupCodes,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });

      // Log the event
      await supabase.from("security_audit_log").insert({
        user_id: user.id,
        event_type: "totp_enabled",
        event_description: "Two-factor authentication enabled",
        severity: "info",
      });

      return new Response(JSON.stringify({ success: true, backupCodes }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "disable") {
      const { data: settings } = await supabase
        .from("user_security_settings")
        .select("totp_secret, totp_enabled")
        .eq("user_id", user.id)
        .single();

      if (!settings?.totp_enabled) {
        return new Response(JSON.stringify({ error: "TOTP not enabled" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const isValid = authenticator.verify({ token, secret: settings.totp_secret });
      if (!isValid) {
        return new Response(JSON.stringify({ error: "Invalid code" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      await supabase.from("user_security_settings").upsert({
        user_id: user.id,
        totp_enabled: false,
        totp_secret: null,
        totp_verified_at: null,
        backup_codes: [],
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });

      await supabase.from("security_audit_log").insert({
        user_id: user.id,
        event_type: "totp_disabled",
        event_description: "Two-factor authentication disabled",
        severity: "warning",
      });

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});