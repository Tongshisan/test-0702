import { useRef, useState, useEffect, useCallback } from "react";
import { useEnhancedHaptic } from "@/lib/hapticManagerV2";

interface PullToRefreshProps {
  onRefresh: () => void | Promise<void>;
  children: React.ReactNode;
  disabled?: boolean;
  pullThreshold?: number;
}

export default function PullToRefresh({
  onRefresh,
  children,
  disabled = false,
  pullThreshold = 100,
}: PullToRefreshProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pulling, setPulling] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef(0);
  const { trigger } = useEnhancedHaptic();

  const isAtTop = useCallback(() => {
    const el = containerRef.current;
    if (!el) return false;
    return el.scrollTop <= 0;
  }, []);

  const handleTouchStart = useCallback((e: TouchEvent) => {
    if (disabled || refreshing) return;
    if (!isAtTop()) return;
    startY.current = e.touches[0].clientY;
  }, [disabled, refreshing, isAtTop]);

  const handleTouchMove = useCallback((e: TouchEvent) => {
    if (disabled || refreshing) return;
    if (!isAtTop()) {
      setPulling(false);
      setPullDistance(0);
      return;
    }

    const delta = e.touches[0].clientY - startY.current;
    if (delta > 0) {
      // Pulling down
      const damped = Math.min(delta * 0.5, 160);
      setPulling(true);
      setPullDistance(damped);
      if (damped > pullThreshold && damped < pullThreshold + 10) {
        trigger("pullResistance");
      }
    }
  }, [disabled, refreshing, isAtTop, pullThreshold, trigger]);

  const handleTouchEnd = useCallback(() => {
    if (!pulling) return;
    setPulling(false);

    if (pullDistance >= pullThreshold) {
      setRefreshing(true);
      setPullDistance(60);
      trigger("pullToRefresh");

      Promise.resolve(onRefresh()).finally(() => {
        setRefreshing(false);
        setPullDistance(0);
      });
    } else {
      setPullDistance(0);
    }
  }, [pulling, pullDistance, pullThreshold, onRefresh, trigger]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    el.addEventListener("touchstart", handleTouchStart, { passive: true });
    el.addEventListener("touchmove", handleTouchMove, { passive: true });
    el.addEventListener("touchend", handleTouchEnd, { passive: true });
    return () => {
      el.removeEventListener("touchstart", handleTouchStart);
      el.removeEventListener("touchmove", handleTouchMove);
      el.removeEventListener("touchend", handleTouchEnd);
    };
  }, [handleTouchStart, handleTouchMove, handleTouchEnd]);

  return (
    <div ref={containerRef} className="relative overflow-y-auto h-full" style={{ WebkitOverflowScrolling: "touch" }}>
      {/* Pull indicator */}
      <div
        className="absolute left-0 right-0 flex items-center justify-center z-10 pointer-events-none"
        style={{
          top: 0,
          transform: `translateY(${pullDistance - 50}px)`,
          opacity: pulling || refreshing ? 1 : 0,
          transition: pulling ? "none" : "transform 0.3s ease, opacity 0.3s ease",
        }}
      >
        <div className="w-8 h-8 flex items-center justify-center rounded-full" style={{ background: "var(--color-surface-muted, #f0ece4)" }}>
          {refreshing ? (
            <div className="w-4 h-4 border-2 border-[var(--color-learn)] border-t-transparent rounded-full animate-spin" />
          ) : (
            <i
              className="ri-arrow-down-line text-sm transition-transform"
              style={{
                color: "var(--color-learn)",
                transform: pullDistance >= pullThreshold ? "rotate(180deg)" : "rotate(0deg)",
              }}
            />
          )}
        </div>
      </div>

      {/* Content with padding top when pulling */}
      <div
        style={{
          transform: `translateY(${pullDistance}px)`,
          transition: pulling ? "none" : "transform 0.3s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {children}
      </div>
    </div>
  );
}