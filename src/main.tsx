import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ConvexProvider, ConvexReactClient } from "convex/react";
import "./index.css";
import App from "./App.tsx";

const convexUrl = import.meta.env.VITE_CONVEX_URL as string | undefined;

function MissingConfig() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-950 text-stone-100 p-6">
      <div className="max-w-md text-center">
        <h1 className="text-2xl font-bold mb-2">FinePrint</h1>
        <p className="text-stone-400">
          Missing <code className="text-amber-300">VITE_CONVEX_URL</code>. Deploy with{" "}
          <code className="text-amber-300">npm run deploy</code> so the backend URL is
          injected at build time.
        </p>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {convexUrl ? (
      <ConvexProvider client={new ConvexReactClient(convexUrl)}>
        <App />
      </ConvexProvider>
    ) : (
      <MissingConfig />
    )}
  </StrictMode>,
);
