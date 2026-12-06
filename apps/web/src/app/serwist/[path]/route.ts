import { createSerwistRoute } from "@serwist/turbopack";
import { parseServerEnv } from "@/config/server-env";
import { OFFLINE_APP_PAGES, OFFLINE_PATH } from "@/lib/offline";

const { NEXT_DIST_DIR } = parseServerEnv(process.env);

// New on every build, so phones fetch the kept pages again after each deploy.
const BUILD_REVISION = crypto.randomUUID();

/**
 * Bundles src/service-worker at build time and serves it as a static file, with the build's file
 * list injected so the worker can keep them on the device (ADR 0025).
 */
export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute(
  {
    swSrc: "src/service-worker/service-worker.ts",
    // The workspace's own esbuild, instead of downloading the WebAssembly build.
    useNativeEsbuild: true,
    // Serwist's default list leaves out fonts, which the offline page needs to look right.
    globPatterns: [`${NEXT_DIST_DIR}/static/**/*.{js,css,woff2,png,svg,ico,webp}`, "public/**/*"],
    additionalPrecacheEntries: [OFFLINE_PATH, ...OFFLINE_APP_PAGES].map((url) => ({
      url,
      revision: BUILD_REVISION,
    })),
  },
);
