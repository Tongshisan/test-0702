import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  questionId: string;
}

export default function SubscribeButton({ questionId }: Props) {
  const { user } = useAuth();
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    if (!user || questionId.startsWith("seed-")) { setLoading(false); return; }
    supabase
      .from("community_subscriptions")
      .select("id")
      .eq("user_id", user.id)
      .eq("question_id", questionId)
      .maybeSingle()
      .then(({ data }) => {
        setSubscribed(!!data);
        setLoading(false);
      });
  }, [user, questionId]);

  if (!user || questionId.startsWith("seed-")) return null;

  const toggle = async () => {
    setToggling(true);
    if (subscribed) {
      await supabase
        .from("community_subscriptions")
        .delete()
        .eq("user_id", user.id)
        .eq("question_id", questionId);
      setSubscribed(false);
    } else {
      await supabase
        .from("community_subscriptions")
        .insert({ user_id: user.id, question_id: questionId });
      setSubscribed(true);
    }
    setToggling(false);
  };

  if (loading) return null;

  return (
    <button
      onClick={toggle}
      disabled={toggling}
      className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all cursor-pointer whitespace-nowrap ${
        subscribed
          ? "bg-brand/15 border-brand/30 text-brand hover:bg-brand/8"
          : "border-[#d6cfc4] text-[#6b7c6e] hover:border-[#c8c0b4] hover:text-[#1c2b1e] hover:bg-[#f0ece4]"
      }`}
    >
      <i className={`${subscribed ? "ri-notification-3-fill" : "ri-notification-3-line"} text-xs`} />
      {subscribed ? "Subscribed" : "Subscribe"}
    </button>
  );
}
