
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// Available OpenAI TTS voices
const VOICES = ["alloy", "echo", "fable", "onyx", "nova", "shimmer"] as const;
type TTSVoice = typeof VOICES[number];

function isValidVoice(v: string): v is TTSVoice {
  return VOICES.includes(v as TTSVoice);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = await req.json();
    const { text, voice = "nova", speed = 1.0 } = body;

    if (!text || typeof text !== "string") {
      return new Response(JSON.stringify({ error: "text is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const apiKey = Deno.env.get("OPENAI_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "TTS unavailable — no API key" }), {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const selectedVoice: TTSVoice = isValidVoice(voice) ? voice : "nova";

    // Clean text before sending to TTS
    const cleanText = text
      .replace(/\*\*(.*?)\*\*/g, "$1")
      .replace(/\*(.*?)\*/g, "$1")
      .replace(/`(.*?)`/g, "$1")
      .replace(/\[→ KB:.*?\]/g, "")
      .replace(/\[→ Fault:.*?\]/g, "")
      .replace(/#+\s/g, "")
      .replace(/[-*]\s/g, "")
      .replace(/\n+/g, " ")
      .trim()
      .slice(0, 4096); // OpenAI TTS limit

    if (!cleanText) {
      return new Response(JSON.stringify({ error: "No speakable text after cleaning" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const ttsResponse = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "tts-1",
        input: cleanText,
        voice: selectedVoice,
        response_format: "mp3",
        speed: Math.max(0.25, Math.min(4.0, speed)),
      }),
    });

    if (!ttsResponse.ok) {
      const errText = await ttsResponse.text();
      console.error("OpenAI TTS error:", errText);
      return new Response(JSON.stringify({ error: `TTS API error: ${ttsResponse.status}` }), {
        status: ttsResponse.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Stream the audio back directly
    return new Response(ttsResponse.body, {
      headers: {
        ...corsHeaders,
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-cache",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (err) {
    console.error("TTS stream error:", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
