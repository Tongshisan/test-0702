import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import AutoImport from "unplugin-auto-import/vite";
import { readFileSync } from "node:fs";
import { visualizer } from "rollup-plugin-visualizer";

const base = process.env.BASE_PATH || "/";
const isPreview = process.env.IS_PREVIEW ? true : false;

// Generate a stable build version from package.json version + timestamp
const pkgVersion = (() => {
  try {
    const pkg = JSON.parse(readFileSync("./package.json", "utf-8"));
    return `${pkg.version ?? "1.0.0"}-${Date.now()}`;
  } catch {
    return `1.0.0-${Date.now()}`;
  }
})();

export default defineConfig({
  define: {
    __BASE_PATH__: JSON.stringify(base),
    __IS_PREVIEW__: JSON.stringify(isPreview),
    __READDY_PROJECT_ID__: JSON.stringify(process.env.PROJECT_ID || ""),
    __READDY_VERSION_ID__: JSON.stringify(process.env.VERSION_ID || ""),
    __READDY_AI_DOMAIN__: JSON.stringify(process.env.READDY_AI_DOMAIN || ""),
    __APP_VERSION__: JSON.stringify(pkgVersion),
  },
  plugins: [
    react(),
    // Bundle visualizer — generates stats.html in out/ when ANALYZE=true
    ...(process.env.ANALYZE === "true"
      ? [visualizer({ filename: "out/stats.html", open: false, gzipSize: true, brotliSize: true })]
      : []),
    AutoImport({
      imports: [
        {
          react: [
            ["default", "React"],
            "useState",
            "useEffect",
            "useContext",
            "useReducer",
            "useCallback",
            "useMemo",
            "useRef",
            "useImperativeHandle",
            "useLayoutEffect",
            "useDebugValue",
            "useDeferredValue",
            "useId",
            "useInsertionEffect",
            "useSyncExternalStore",
            "useTransition",
            "startTransition",
            "lazy",
            "memo",
            "forwardRef",
            "createContext",
            "createElement",
            "cloneElement",
            "isValidElement",
          ],
        },
        {
          "react-router-dom": [
            "useNavigate",
            "useLocation",
            "useParams",
            "useSearchParams",
            "Link",
            "NavLink",
            "Navigate",
            "Outlet",
          ],
        },
        {
          "react-i18next": ["useTranslation", "Trans"],
        },
      ],
      dts: true,
    }),
  ],
  base,
  build: {
    sourcemap: true,
    outDir: 'out',
    reportCompressedSize: true,
    chunkSizeWarningLimit: 500,
    rollupOptions: {
      output: {
        // Limit max concurrent chunk requests to prevent 429 errors
        inlineDynamicImports: false,
        // Keep chunks larger to reduce total requests
        chunkFileNames: (chunkInfo) => {
          const facadeModuleId = chunkInfo.facadeModuleId ?? '';
          const name = facadeModuleId.split('/').pop()?.replace(/\.(tsx?|jsx?)$/, '') ?? chunkInfo.name;
          return `assets/chunks/${name}-[hash].js`;
        },
        manualChunks: (id: string) => {
          // Static / vendor — keep these big
          if (id.includes('node_modules')) {
            // React ecosystem (react + react-dom + scheduler)
            if (id.includes('react') || id.includes('scheduler') || id.includes('use-sync-external-store')) {
              return 'vendor-react';
            }
            // Router
            if (id.includes('react-router-dom') || id.includes('@remix-run') || id.includes('react-router')) {
              return 'vendor-router';
            }
            // Supabase — keep together
            if (id.includes('supabase') || id.includes('@supabase')) {
              return 'vendor-supabase';
            }
            // Charts
            if (id.includes('recharts') || id.includes('chart') || id.includes('d3') || id.includes('victory')) {
              return 'vendor-charts';
            }
            // Maps
            if (id.includes('mapbox') || id.includes('leaflet') || id.includes('maplibre')) {
              return 'vendor-maps';
            }
            // Everything else node_modules goes in one big vendor chunk
            return 'vendor-other';
          }

          // App code — group into larger chunks to reduce request count
          // Core / shared — always loaded
          if (id.includes('src/components/base/')) return 'app-core';
          if (id.includes('src/components/feature/watt/')) return 'app-core';
          if (id.includes('src/hooks/')) return 'app-core';
          if (id.includes('src/contexts/')) return 'app-core';
          if (id.includes('src/lib/')) return 'app-core';

          // Page groups — larger buckets
          if (id.includes('src/pages/home/')) return 'page-home';
          if (id.includes('src/pages/rig-hub/')) return 'page-rigs';
          if (id.includes('src/pages/trip-') || id.includes('src/pages/travel-hub/')) return 'page-trips';
          if (id.includes('src/pages/community') || id.includes('src/pages/platform-forum/')) return 'page-community';
          if (id.includes('src/pages/admin/')) return 'page-admin';
          if (id.includes('src/pages/marketplace/')) return 'page-market';
          if (id.includes('src/pages/loads/')) return 'page-loads';
          if (id.includes('src/pages/setup/') || id.includes('src/pages/cable-checker/') || id.includes('src/pages/panel-checker/') || id.includes('src/pages/mppt-sizer/') || id.includes('src/pages/inverter-sizer/') || id.includes('src/pages/dcdc-sizer/') || id.includes('src/pages/wire-guide/') || id.includes('src/pages/battery-bank/')) return 'page-tools';
          if (id.includes('src/pages/profile/') || id.includes('src/pages/messages/') || id.includes('src/pages/notifications/')) return 'page-user';

          // Everything else into one catch-all app chunk
          if (id.includes('src/')) return 'app-pages';

          return undefined;
        },
      },
    },
  },
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 3000,
    host: "0.0.0.0",
  },
});