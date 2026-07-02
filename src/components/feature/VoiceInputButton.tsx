import { useState, useRef, useCallback, useEffect } from "react";

interface VoiceInputButtonProps {
  onTranscript: (text: string) => void;
  disabled?: boolean;
}

export default function VoiceInputButton({ onTranscript, disabled }: VoiceInputButtonProps) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  const startListening = useCallback(() => {
    if (!("webkitSpeechRecognition" in window || "SpeechRecognition" in window)) {
      setError("Voice input not supported in this browser. Try Chrome or Edge.");
      return;
    }

    setError(null);
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onerror = (e) => {
      if (e.error !== "aborted") {
        setError(e.error === "no-speech" ? "No speech detected. Try again." : `Error: ${e.error}`);
      }
      setListening(false);
    };

    let finalTranscript = "";
    recognition.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const transcript = e.results[i][0].transcript;
        if (e.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interim += transcript;
        }
      }
      if (finalTranscript) {
        onTranscript(finalTranscript.trim());
        finalTranscript = "";
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  }, [onTranscript]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setListening(false);
  }, []);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  return (
    <div className="relative">
      <button
        onClick={listening ? stopListening : startListening}
        disabled={disabled}
        className={`w-10 h-10 flex items-center justify-center rounded-2xl transition-all cursor-pointer ${listening ? "animate-pulse" : ""}`}
        style={{
          background: listening ? "rgba(239,68,68,0.15)" : "rgba(26,92,58,0.1)",
          color: listening ? "#ef4444" : "var(--color-learn)",
          border: listening ? "1px solid rgba(239,68,68,0.3)" : "1px solid rgba(26,92,58,0.2)",
        }}
        title={listening ? "Stop listening" : "Voice input"}
      >
        {listening ? (
          <i className="ri-mic-fill text-sm" />
        ) : (
          <i className="ri-mic-line text-sm" />
        )}
      </button>

      {listening && (
        <div className="absolute -top-8 left-1/2 -translate-x-1/2 px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap text-white" style={{ background: "#ef4444" }}>
          Listening...
        </div>
      )}

      {error && (
        <div className="absolute -top-10 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg text-[10px] font-semibold whitespace-nowrap text-white" style={{ background: "#ef4444" }}>
          {error}
        </div>
      )}
    </div>
  );
}