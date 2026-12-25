import { useEffect, useState } from "react";
import { CheckCircle2, Moon, Sun, XCircle } from "lucide-react";
import { api, API_BASE } from "../api";

type Health = { status: string; app: string; ai_configured: boolean; tavily_configured: boolean; jsearch_configured: boolean };

export default function SettingsPage({ dark, onToggleTheme }: { dark: boolean; onToggleTheme: () => void }) {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Health>("/health").then(setHealth).catch((err) => setError(err instanceof Error ? err.message : "Backend is not reachable."));
  }, []);

  return (
    <div className="p-4 lg:p-6 max-w-3xl flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Settings</h1>
        <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>Appearance, API endpoint and environment status.</p>
      </div>
      <div className="panel p-5 flex items-center justify-between gap-4">
        <div>
          <div className="font-bold">Appearance</div>
          <div className="text-sm" style={{ color: "var(--muted)" }}>Switch between light and dark theme.</div>
        </div>
        <button className="btn" onClick={onToggleTheme}>{dark ? <Sun size={16} /> : <Moon size={16} />} {dark ? "Light mode" : "Dark mode"}</button>
      </div>
      <div className="panel p-5">
        <div className="font-bold">Backend connection</div>
        <div className="text-sm mt-1" style={{ color: "var(--muted)" }}>{API_BASE}</div>
        {error && <div className="alert-error mt-3">{error}</div>}
        {health && (
          <div className="flex flex-col gap-2 mt-4 text-sm">
            <div className="flex items-center gap-2"><CheckCircle2 size={16} className="text-emerald-600" /> API status: {health.status}</div>
            <div className="flex items-center gap-2">
              {health.ai_configured ? <CheckCircle2 size={16} className="text-emerald-600" /> : <XCircle size={16} className="text-amber-600" />}
              Gemini key: {health.ai_configured ? "configured" : "not configured"}
            </div>
            <div className="flex items-center gap-2">
              {health.tavily_configured ? <CheckCircle2 size={16} className="text-emerald-600" /> : <XCircle size={16} className="text-amber-600" />}
              Tavily search: {health.tavily_configured ? "configured" : "not configured"}
            </div>
            <div className="flex items-center gap-2">
              {health.jsearch_configured ? <CheckCircle2 size={16} className="text-emerald-600" /> : <XCircle size={16} className="text-amber-600" />}
              JSearch jobs: {health.jsearch_configured ? "configured" : "not configured"}
            </div>
          </div>
        )}
        <p className="text-xs leading-5 mt-4" style={{ color: "var(--muted)" }}>
          This project does not use MCP. Conversation memory uses SQLite checkpoints through LangGraph.
        </p>
      </div>
    </div>
  );
}
