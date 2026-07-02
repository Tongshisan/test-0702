import { useState, useRef, useCallback, useEffect } from "react";

interface BarcodeScannerProps {
  onScan: (barcode: string) => void;
  onClose: () => void;
}

export default function BarcodeScanner({ onScan, onClose }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const startScanning = useCallback(async () => {
    try {
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setScanning(true);
      startBarcodeDetection();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Camera access denied");
      setScanning(false);
    }
  }, []);

  const stopScanning = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    setScanning(false);
  }, []);

  // Simple barcode detection using BarcodeDetector API (Chrome/Edge)
  const startBarcodeDetection = useCallback(() => {
    if (!("BarcodeDetector" in window)) {
      // Fallback: just show the video, user can manually enter
      return;
    }
    const detector = new (window as unknown as { BarcodeDetector: new (opts: { formats: string[] }) => { detect: (img: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector({
      formats: ["qr_code", "code_128", "code_39", "ean_13", "ean_8", "upc_a", "upc_e"],
    });

    const detect = async () => {
      if (!videoRef.current || !scanning) return;
      try {
        const results = await detector.detect(videoRef.current);
        if (results.length > 0) {
          const barcode = results[0].rawValue;
          onScan(barcode);
          stopScanning();
          return;
        }
      } catch { /* ignore frame errors */ }
      rafRef.current = requestAnimationFrame(detect);
    };
    rafRef.current = requestAnimationFrame(detect);
  }, [onScan, scanning, stopScanning]);

  useEffect(() => {
    startScanning();
    return () => stopScanning();
  }, [startScanning, stopScanning]);

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl overflow-hidden" style={{ background: "#1c2b1e" }}>
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b" style={{ borderColor: "#2a3d2e" }}>
          <p className="text-sm font-bold text-white">Scan Barcode</p>
          <button onClick={() => { stopScanning(); onClose(); }} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "#2a3d2e" }}>
            <i className="ri-close-line text-sm text-white/70" />
          </button>
        </div>

        {/* Video */}
        <div className="relative aspect-[4/3] bg-black">
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            playsInline
            muted
          />
          {/* Scan overlay */}
          {scanning && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-48 h-48 border-2 border-white/40 rounded-lg relative">
                {/* Corner markers */}
                <div className="absolute -top-1 -left-1 w-4 h-4 border-t-2 border-l-2 border-white" />
                <div className="absolute -top-1 -right-1 w-4 h-4 border-t-2 border-r-2 border-white" />
                <div className="absolute -bottom-1 -left-1 w-4 h-4 border-b-2 border-l-2 border-white" />
                <div className="absolute -bottom-1 -right-1 w-4 h-4 border-b-2 border-r-2 border-white" />
                {/* Scan line */}
                <div className="absolute top-0 left-0 right-0 h-0.5 bg-white/60 animate-pulse" style={{ animation: "scanMove 2s ease-in-out infinite" }} />
              </div>
            </div>
          )}
          {error && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 p-6 text-center">
              <i className="ri-camera-off-line text-3xl text-white/40 mb-3" />
              <p className="text-sm text-white/80 mb-1">Camera unavailable</p>
              <p className="text-xs text-white/50">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4">
          <p className="text-xs text-white/50 text-center mb-3">
            Point your camera at a product barcode to auto-fill component specs
          </p>
          <button
            onClick={() => { stopScanning(); onClose(); }}
            className="w-full py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer"
            style={{ background: "#f97316" }}
          >
            Cancel
          </button>
        </div>
      </div>

      <style>{`
        @keyframes scanMove {
          0%, 100% { top: 0; }
          50% { top: 100%; }
        }
      `}</style>
    </div>
  );
}