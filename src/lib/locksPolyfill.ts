/**
 * Web Locks API polyfill for Readdy preview iframe
 * Must be imported BEFORE any Supabase client code. ESM hoisting means
 * this module executes before downstream imports that depend on it.
 */
if (typeof window !== "undefined") {
  const isPreview =
    window.location.hostname === "readdy.ai" ||
    window.location.hostname.includes("readdy");

  if (isPreview && !(window.navigator as unknown as { locks?: unknown }).locks) {
    try {
      (window.navigator as unknown as { locks: unknown }).locks = {
        request: async (
          _name: string,
          optionsOrCallback?: unknown,
          callback?: unknown,
        ) => {
          const cb =
            typeof optionsOrCallback === "function"
              ? optionsOrCallback
              : callback;
          if (typeof cb === "function") {
            try {
              await cb({ mode: "exclusive", name: _name });
            } catch {
              /* swallow callback errors */
            }
          }
        },
        query: async () => ({ held: [] as string[], pending: [] as string[] }),
      };
    } catch {
      /* ignore polyfill errors */
    }
  }
}