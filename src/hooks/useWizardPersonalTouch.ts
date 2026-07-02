import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";

interface WizardPersonalTouchInput {
  batteryAh: number;
  solarW: number;
  dailyWh: number;
  sunHours: number;
  regionLabel: string;
  rigLabel: string;
  seasonLabel: string;
  selectedLoads: string[];
}

interface WizardPersonalTouchResult {
  sentence: string | null;
  loading: boolean;
  error: string | null;
  fetch: (input: WizardPersonalTouchInput) => Promise<void>;
}

export function useWizardPersonalTouch(): WizardPersonalTouchResult {
  const [sentence, setSentence] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async (input: WizardPersonalTouchInput) => {
    setLoading(true);
    setError(null);
    setSentence(null);

    try {
      const { data, error: fnError } = await supabase.functions.invoke("wizard-personal-touch", {
        body: input,
      });

      if (fnError) {
        console.error("Personal touch fetch error:", fnError);
        setError(String(fnError));
        return;
      }

      if (data?.sentence) {
        setSentence(data.sentence);
      }
    } catch (err) {
      console.error("Personal touch error:", err);
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  return { sentence, loading, error, fetch };
}