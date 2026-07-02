import { lazy, type ComponentType } from "react";

/**
 * Wraps React.lazy() with automatic retry on chunk-load failure.
 * When a Vite code-split chunk is missing (stale cache after deploy),
 * this detects the error and reloads the page with a cache-bust param.
 * 
 * Also handles 429 rate-limit errors with exponential backoff retry
 * before falling back to page reload.
 */
export default function lazyWithRetry<T extends ComponentType<unknown>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(() => {
    return retryWithBackoff(factory).catch((error: Error) => {
      const msg = error?.message ?? "";
      const isChunkError =
        msg.includes("Failed to fetch dynamically imported module") ||
        msg.includes("error loading dynamically imported module") ||
        msg.includes("Importing a module script failed") ||
        msg.includes("ChunkLoadError") ||
        msg.includes("Loading chunk");

      if (isChunkError) {
        const hasReloaded = sessionStorage.getItem("offgrid_chunk_reload");
        if (!hasReloaded) {
          sessionStorage.setItem("offgrid_chunk_reload", "1");
          const url = new URL(window.location.href);
          url.searchParams.set("v", Date.now().toString());
          window.location.replace(url.toString());
        }
      }
      throw error;
    });
  });
}

async function retryWithBackoff<T extends ComponentType<unknown>>(
  factory: () => Promise<{ default: T }>,
  maxRetries = 3
): Promise<{ default: T }> {
  let attempt = 0;

  while (attempt < maxRetries) {
    try {
      return await factory();
    } catch (error: unknown) {
      const msg = (error instanceof Error ? error.message : String(error)) ?? "";
      const isRateLimit = msg.includes("429") || msg.includes("Too Many Requests");
      
      if (!isRateLimit) throw error; // Not a rate limit, fail fast

      attempt++;
      if (attempt >= maxRetries) throw error;

      // Exponential backoff: 500ms, 1000ms, 2000ms
      const delay = Math.min(500 * Math.pow(2, attempt - 1), 4000);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  // Should never reach here, but TypeScript needs it
  throw new Error("Retry exhausted");
}