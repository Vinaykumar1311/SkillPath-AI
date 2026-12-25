import { useEffect, useState } from "react";
import { CheckCircle2, Clock, Loader2, Map, Plus, Trash2 } from "lucide-react";
import { api, jsonRequest } from "../api";
import type { Roadmap } from "../types";

const LEVELS = ["Beginner", "Intermediate", "Advanced", "Career switcher"];

function RoadmapCard({ roadmap, onDelete }: { roadmap: Roadmap; onDelete: (id: number) => void }) {
  const storageKey = `skillpath-progress-${roadmap.id}`;
  const [checked, setChecked] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const sequence = roadmap.content.learning_sequence ?? [];
  const percent = sequence.length ? Math.round((checked.length / sequence.length) * 100) : 0;

  const toggle = (index: number) => {
    const next = checked.includes(index) ? checked.filter((item) => item !== index) : [...checked, index];
    setChecked(next);
    localStorage.setItem(storageKey, JSON.stringify(next));
  };

  return (
    <article className="panel p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">{roadmap.career}</h2>
          <div className="text-xs mt-1" style={{ color: "var(--muted)" }}>
            {roadmap.current_level} · {roadmap.hours_per_week} h/week · {new Date(roadmap.created_at).toLocaleDateString()}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="chip"><Clock size={12} /> {roadmap.content.estimated_duration || "Estimate"}</span>
          <button className="btn !p-2" onClick={() => onDelete(roadmap.id)} aria-label="Delete roadmap"><Trash2 size={15} /></button>
        </div>
      </div>

      {roadmap.content.overview && <p className="text-sm leading-6 mt-3" style={{ color: "var(--muted)" }}>{roadmap.content.overview}</p>}

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs" style={{ color: "var(--muted)" }}>
          <span>Progress</span><span>{percent}%</span>
        </div>
        <div className="h-2 rounded-full mt-1 overflow-hidden" style={{ background: "var(--surface-2)" }}>
          <div className="h-full rounded-full transition-all" style={{ width: `${percent}%`, background: "var(--accent)" }} />
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-3 mt-4">
        {([
          ["Beginner", roadmap.content.beginner_skills ?? []],
          ["Intermediate", roadmap.content.intermediate_skills ?? []],
          ["Advanced", roadmap.content.advanced_skills ?? []],
        ] as [string, string[]][]).map(([label, list]) => (
          <div key={label} className="rounded-xl p-3" style={{ background: "var(--surface-2)" }}>
            <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--muted)" }}>{label}</div>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {list.map((skill) => <span key={skill} className="chip !py-0.5 !text-[11px]">{skill}</span>)}
              {list.length === 0 && <span className="text-xs" style={{ color: "var(--muted)" }}>None</span>}
            </div>
          </div>
        ))}
      </div>

      {sequence.length > 0 && (
        <div className="mt-4">
          <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--muted)" }}>Learning timeline</div>
          <div className="flex flex-col gap-2 mt-2">
            {sequence.map((step, index) => (
              <button key={`${step}-${index}`} type="button" className="flex items-start gap-3 text-left rounded-xl p-2.5" style={{ background: "var(--surface-2)" }} onClick={() => toggle(index)}>
                <CheckCircle2 size={17} className={checked.includes(index) ? "text-emerald-500 shrink-0" : "shrink-0"} style={{ color: checked.includes(index) ? undefined : "var(--muted)" }} />
                <span className="text-sm" style={{ textDecoration: checked.includes(index) ? "line-through" : "none", color: checked.includes(index) ? "var(--muted)" : "var(--text)" }}>{step}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {roadmap.content.projects && roadmap.content.projects.length > 0 && (
        <div className="mt-4">
          <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--muted)" }}>Recommended projects</div>
          <ul className="list-disc pl-5 mt-2 text-sm space-y-1" style={{ color: "var(--muted)" }}>
            {roadmap.content.projects.map((project) => <li key={project}>{project}</li>)}
          </ul>
        </div>
      )}

      {roadmap.content.caveats && roadmap.content.caveats.length > 0 && (
        <p className="text-xs mt-3" style={{ color: "var(--muted)" }}>Caveats: {roadmap.content.caveats.join(" ")}</p>
      )}
      <p className="text-xs mt-3 rounded-xl p-2.5" style={{ background: "var(--surface-2)", color: "var(--muted)" }}>
        {roadmap.content.disclaimer || "This roadmap is an AI-generated estimate."}
      </p>
    </article>
  );
}

export default function RoadmapsPage() {
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [career, setCareer] = useState("AI Engineer");
  const [level, setLevel] = useState(LEVELS[0]);
  const [hours, setHours] = useState(10);
  const [known, setKnown] = useState("Python");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      setRoadmaps(await api<Roadmap[]>("/roadmaps"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load roadmaps.");
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!career.trim() || loading) return;
    setLoading(true);
    setError("");
    try {
      await api<Roadmap>(
        "/roadmaps",
        jsonRequest("POST", {
          career: career.trim(),
          current_level: level,
          hours_per_week: Number(hours) || 10,
          known_skills: known.split(",").map((item) => item.trim()).filter(Boolean),
        }),
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate the roadmap.");
    } finally {
      setLoading(false);
    }
  };

  const remove = async (id: number) => {
    try {
      await api(`/roadmaps/${id}`, { method: "DELETE" });
      localStorage.removeItem(`skillpath-progress-${id}`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the roadmap.");
    }
  };

  return (
    <div className="p-4 lg:p-6 grid xl:grid-cols-[360px_1fr] gap-5">
      <form className="panel p-5 h-fit flex flex-col gap-3" onSubmit={create}>
        <div className="flex items-center gap-2 font-bold"><Map size={18} /> Career roadmap generator</div>
        <p className="text-xs leading-5" style={{ color: "var(--muted)" }}>Recommendations are AI-generated estimates. Adjust them to your background.</p>
        <input className="input" placeholder="Career goal, e.g. Data Scientist" value={career} onChange={(event) => setCareer(event.target.value)} />
        <select className="input" value={level} onChange={(event) => setLevel(event.target.value)}>
          {LEVELS.map((item) => <option key={item}>{item}</option>)}
        </select>
        <label className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--muted)" }}>Hours per week</label>
        <input className="input" type="number" min={1} max={60} value={hours} onChange={(event) => setHours(Number(event.target.value))} />
        <label className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--muted)" }}>Known skills (comma separated)</label>
        <input className="input" value={known} onChange={(event) => setKnown(event.target.value)} />
        {error && <div className="alert-error">{error}</div>}
        <button className="btn btn-primary" type="submit" disabled={loading || !career.trim()}>
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Generate roadmap
        </button>
      </form>

      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-extrabold tracking-tight">Saved roadmaps</h1>
          <span className="chip">{roadmaps.length} saved</span>
        </div>
        {roadmaps.length === 0 && <div className="empty-state"><Map size={24} /><span className="text-sm">No roadmaps yet. Generate one to start tracking progress.</span></div>}
        {roadmaps.map((roadmap) => <RoadmapCard key={roadmap.id} roadmap={roadmap} onDelete={(id) => void remove(id)} />)}
      </div>
    </div>
  );
}
