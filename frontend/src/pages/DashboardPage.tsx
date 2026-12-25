import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Bookmark, Briefcase, Compass, Loader2, Map, MessageSquare, TrendingUp } from "lucide-react";
import { api } from "../api";
import type { DashboardData } from "../types";

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<DashboardData>("/dashboard").then(setData).catch((err) => setError(err instanceof Error ? err.message : "Could not load the dashboard."));
  }, []);

  if (!data) {
    return (
      <div className="p-6">
        {error ? (
          <div className="alert-error max-w-xl">{error}</div>
        ) : (
          <div className="flex items-center gap-2 text-sm" style={{ color: "var(--muted)" }}>
            <Loader2 size={16} className="animate-spin" /> Loading dashboard…
          </div>
        )}
      </div>
    );
  }

  const cards = [
    { label: "Conversations", value: data.conversation_count, icon: MessageSquare },
    { label: "Questions asked", value: data.total_questions, icon: TrendingUp },
    { label: "Saved jobs", value: data.saved_jobs, icon: Bookmark },
    { label: "Roadmaps", value: data.roadmap_count, icon: Map },
  ];

  return (
    <div className="p-4 lg:p-6 flex flex-col gap-5">
      <div className="panel p-6 mesh">
        <div className="chip mb-3"><Compass size={13} /> Career planning workspace</div>
        <h1 className="text-3xl lg:text-4xl font-extrabold tracking-tight">Plan your next career move with evidence.</h1>
        <p className="text-sm mt-2 max-w-2xl" style={{ color: "var(--muted)" }}>
          Research skill demand, compare options, generate learning roadmaps and search live jobs. No MCP setup is needed here.
        </p>
        <div className="flex flex-wrap gap-2 mt-4">
          <Link to="/chat" className="btn btn-primary">Ask the career assistant</Link>
          <Link to="/roadmaps" className="btn">Build a roadmap</Link>
          <Link to="/jobs" className="btn">Search jobs</Link>
        </div>
      </div>

      {error && <div className="alert-error">{error}</div>}

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="panel p-5">
              <div className="flex items-center justify-between">
                <div className="text-sm" style={{ color: "var(--muted)" }}>{card.label}</div>
                <Icon size={18} style={{ color: "var(--accent)" }} />
              </div>
              <div className="text-3xl font-extrabold mt-2">{card.value}</div>
            </div>
          );
        })}
      </div>

      <div className="grid lg:grid-cols-[1.2fr_0.8fr] gap-5">
        <div className="panel p-5">
          <h2 className="font-bold">Trending searched skills</h2>
          <p className="text-xs mt-1" style={{ color: "var(--muted)" }}>Counted from your local job searches.</p>
          {data.trending_skills.length === 0 ? (
            <p className="text-sm mt-4" style={{ color: "var(--muted)" }}>No search data yet.</p>
          ) : (
            <div className="h-64 mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.trending_skills}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="skill" tick={{ fontSize: 12, fill: "var(--muted)" }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "var(--muted)" }} />
                  <Tooltip contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--text)" }} labelStyle={{ color: "var(--text)" }} />
                  <Bar dataKey="count" fill="var(--accent)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="panel p-5">
          <h2 className="font-bold">Recent roadmaps</h2>
          <div className="flex flex-col gap-2 mt-3">
            {data.recent_roadmaps.length === 0 && <p className="text-sm" style={{ color: "var(--muted)" }}>No roadmaps yet.</p>}
            {data.recent_roadmaps.map((item) => (
              <div key={item.id} className="rounded-xl p-3" style={{ background: "var(--surface-2)" }}>
                <div className="text-sm font-semibold">{item.career}</div>
                <div className="text-xs mt-1" style={{ color: "var(--muted)" }}>{item.current_level} · {item.hours_per_week} h/week</div>
              </div>
            ))}
          </div>
          <Link to="/roadmaps" className="btn w-full mt-4">Open roadmaps</Link>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="panel p-5">
          <h2 className="font-bold">Recent conversations</h2>
          <div className="flex flex-col gap-2 mt-3">
            {data.recent_conversations.length === 0 && <p className="text-sm" style={{ color: "var(--muted)" }}>No conversations yet.</p>}
            {data.recent_conversations.map((item) => (
              <div key={item.id} className="rounded-xl p-3" style={{ background: "var(--surface-2)" }}>
                <div className="text-sm font-semibold">{item.title}</div>
                <div className="text-xs mt-1" style={{ color: "var(--muted)" }}>{item.message_count} messages</div>
              </div>
            ))}
          </div>
        </div>
        <div className="panel p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">Recent job searches</h2>
            <Briefcase size={16} style={{ color: "var(--accent)" }} />
          </div>
          <div className="flex flex-col gap-2 mt-3">
            {data.recent_searches.length === 0 && <p className="text-sm" style={{ color: "var(--muted)" }}>No searches yet.</p>}
            {data.recent_searches.map((item) => (
              <div key={item.id} className="rounded-xl p-3 flex items-center justify-between gap-3" style={{ background: "var(--surface-2)" }}>
                <div>
                  <div className="text-sm font-semibold">{item.skill} · {item.location}</div>
                  <div className="text-xs" style={{ color: "var(--muted)" }}>{item.result_count} results</div>
                </div>
                <span className="chip">{item.source}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

