import { useState, useRef, useCallback, useEffect } from "react";
import { useEnhancedHaptic } from "@/lib/hapticManagerV2";

interface SwipeActionsProps {
  children: React.ReactNode;
  actions: {
    id: string;
    label: string;
    icon: string;
    color?: string;
    bgColor?: string;
    onClick: () => void;
    destructive?: boolean;
  }[];
  onSwipeStart?: () => void;
  onSwipeEnd?: () => void;
}

export default function SwipeActions({
  children,
  actions,
  onSwipeStart,
  onSwipeEnd,
}: SwipeActionsProps) {
  const [offset, setOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startX = useRef(0);
  const startY = useRef(0);
  const currentOffset = useRef(0);
  const { trigger } = useEnhancedHaptic();

  const maxSwipe = Math.min(actions.length * 80, 240);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
    startY.current = e.touches[0].clientY;
    setIsDragging(true);
    onSwipeStart?.();
  }, [onSwipeStart]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isDragging) return;
    const dx = e.touches[0].clientX - startX.current;
    const dy = e.touches[0].clientY - startY.current;

    // Only horizontal swipes
    if (Math.abs(dx) > Math.abs(dy) && dx < 0) {
      const damped = Math.max(dx, -maxSwipe);
      currentOffset.current = damped;
      setOffset(damped);
      if (damped < -maxSwipe + 10 && damped > -maxSwipe - 10) {
        trigger("pullResistance");
      }
    }
  }, [isDragging, maxSwipe, trigger]);

  const handleTouchEnd = useCallback(() => {
    setIsDragging(false);
    onSwipeEnd?.();
    if (offset < -maxSwipe * 0.4) {
      setOffset(-maxSwipe * 0.6);
      currentOffset.current = -maxSwipe * 0.6;
    } else {
      setOffset(0);
      currentOffset.current = 0;
    }
  }, [offset, maxSwipe, onSwipeEnd]);

  const handleActionClick = useCallback((action: SwipeActionsProps["actions"][0]) => {
    setOffset(0);
    currentOffset.current = 0;
    if (action.destructive) {
      trigger("deleteConfirm");
    } else {
      trigger("buttonPress");
    }
    action.onClick();
  }, [trigger]);

  // Close on scroll
  useEffect(() => {
    const handleScroll = () => {
      if (offset !== 0) {
        setOffset(0);
        currentOffset.current = 0;
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [offset]);

  return (
    <div className="relative overflow-hidden">
      {/* Action buttons behind */}
      <div className="absolute inset-y-0 right-0 flex items-center">
        {actions.map((action, i) => (
          <button
            key={action.id}
            onClick={() => handleActionClick(action)}
            className="h-full flex flex-col items-center justify-center gap-1 cursor-pointer"
            style={{
              width: `${maxSwipe / actions.length}px`,
              background: action.bgColor || (action.destructive ? "#ef4444" : "var(--color-learn, #2d6a4f)"),
              color: action.color || "#fff",
              opacity: Math.min(Math.abs(offset) / (maxSwipe * 0.3), 1),
            }}
          >
            <i className={`${action.icon} text-lg`} />
            <span className="text-[10px] font-bold">{action.label}</span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div
        className="relative z-10"
        style={{
          transform: `translateX(${offset}px)`,
          transition: isDragging ? "none" : "transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {children}
      </div>
    </div>
  );
}