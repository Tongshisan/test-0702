import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RELEASE_AFTER_HOURS = 24;

Deno.serve(async (req) => {
  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const cutoff = new Date(Date.now() - RELEASE_AFTER_HOURS * 60 * 60 * 1000).toISOString();

    // Find all test cases that are in_testing and were claimed more than 24h ago
    const { data: staleClaims, error: fetchErr } = await supabase
      .from("test_cases")
      .select("id, claimed_by, feature_label, scenario")
      .eq("status", "in_testing")
      .not("claimed_by", "is", null)
      .lt("claimed_at", cutoff);

    if (fetchErr) {
      return new Response(JSON.stringify({ error: fetchErr.message }), { status: 500 });
    }

    if (!staleClaims || staleClaims.length === 0) {
      return new Response(JSON.stringify({ released: 0, message: "No stale claims found" }), { status: 200 });
    }

    const staleIds = staleClaims.map((c: { id: string }) => c.id);

    // Release all stale claims back to untested
    const { error: updateErr } = await supabase
      .from("test_cases")
      .update({
        status: "untested",
        claimed_by: null,
        claimed_at: null,
        auto_release_at: null,
        updated_at: new Date().toISOString(),
      })
      .in("id", staleIds);

    if (updateErr) {
      return new Response(JSON.stringify({ error: updateErr.message }), { status: 500 });
    }

    // Send notifications to each tester whose claim was released
    const notifInserts = staleClaims
      .filter((c: { claimed_by: string | null }) => c.claimed_by)
      .map((c: { claimed_by: string; feature_label: string; scenario: string }) => ({
        user_id: c.claimed_by,
        type: "claim_released",
        title: `Your claim on "${c.feature_label}" was auto-released`,
        body: `Scenario: "${c.scenario.slice(0, 100)}" — your claim expired after ${RELEASE_AFTER_HOURS} hours and was returned to the queue. You can re-claim it any time.`,
        link: "/testing?tab=queue",
        is_read: false,
        created_at: new Date().toISOString(),
      }));

    if (notifInserts.length > 0) {
      await supabase.from("community_notifications").insert(notifInserts);
    }

    return new Response(
      JSON.stringify({
        released: staleClaims.length,
        notified: notifInserts.length,
        ids: staleIds,
        message: `Released ${staleClaims.length} stale claim(s) and notified ${notifInserts.length} tester(s)`,
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500 });
  }
});
