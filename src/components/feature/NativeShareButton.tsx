import { useCallback } from "react";
import { useEnhancedHaptic } from "@/lib/hapticManagerV2";

interface NativeShareButtonProps {
  title: string;
  text?: string;
  url?: string;
  files?: File[];
  children: React.ReactNode;
  className?: string;
  onShare?: () => void;
}

export default function NativeShareButton({
  title,
  text,
  url,
  files,
  children,
  className = "",
  onShare,
}: NativeShareButtonProps) {
  const { trigger, copySuccess } = useEnhancedHaptic();

  const handleClick = useCallback(async () => {
    const shareData: { title: string; text?: string; url?: string; files?: File[] } = { title };
    if (text) shareData.text = text;
    if (url) shareData.url = url;
    if (files && files.length > 0 && navigator.canShare && navigator.canShare({ files })) {
      shareData.files = files;
    }

    if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
      try {
        trigger("buttonPress");
        await navigator.share(shareData);
        copySuccess();
        onShare?.();
      } catch (err) {
        // User cancelled or share failed
        if ((err as Error).name !== "AbortError") {
          fallbackToClipboard();
        }
      }
    } else {
      fallbackToClipboard();
    }
  }, [title, text, url, files, trigger, copySuccess, onShare]);

  const fallbackToClipboard = useCallback(() => {
    const shareText = [title, text, url].filter(Boolean).join("\n");
    if (navigator.clipboard && shareText) {
      navigator.clipboard.writeText(shareText).then(() => {
        copySuccess();
        onShare?.();
      });
    }
  }, [title, text, url, copySuccess, onShare]);

  return (
    <button onClick={handleClick} className={className} type="button">
      {children}
    </button>
  );
}