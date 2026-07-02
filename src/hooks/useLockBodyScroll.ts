import { useEffect, useRef } from "react";

let lockCount = 0;
let scrollY = 0;

export function useLockBodyScroll(enabled: boolean) {
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  useEffect(() => {
    if (!enabled) return;

    lockCount++;
    if (lockCount === 1) {
      scrollY = window.scrollY || document.documentElement.scrollTop;
      const body = document.body;
      body.style.position = "fixed";
      body.style.top = `-${scrollY}px`;
      body.style.left = "0";
      body.style.right = "0";
      body.style.overflow = "hidden";
      body.style.overscrollBehavior = "none";
      body.style.touchAction = "none";
    }

    return () => {
      lockCount--;
      if (lockCount <= 0) {
        lockCount = 0;
        const body = document.body;
        body.style.position = "";
        body.style.top = "";
        body.style.left = "";
        body.style.right = "";
        body.style.overflow = "";
        body.style.overscrollBehavior = "";
        body.style.touchAction = "";
        window.scrollTo(0, scrollY);
      }
    };
  }, [enabled]);
}