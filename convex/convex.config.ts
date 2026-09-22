import { defineApp } from "convex/server";
import staticHosting from "@convex-dev/static-hosting/convex.config";

// Component-owned root mode: the static-hosting component serves the Vite SPA
// at https://<deployment>.convex.site, and app HTTP routes (none currently)
// would live under /api. Convex client API traffic uses the .convex.cloud URL
// and is unaffected by httpPrefix.
const app = defineApp({ httpPrefix: "/api" });
app.use(staticHosting, { httpPrefix: "/" });

export default app;
