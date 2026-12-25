import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bookmark, ExternalLink, Map, Trash2 } from "lucide-react";
import { api } from "../api";
import type { Roadmap, SavedJob } from "../types";

export default function SavedPage() {
  const [jobs, setJobs] = useState<SavedJob[]>([]);
  const [roadmaps, setRoadmaps] = useState<Roadmap[]>([]);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const [jobsData, roadmapsData] = await Promise.all([
        api<SavedJob[]>("/saved-jobs"),
        api<Roadmap[]>("/roadmaps"),
      ]);
      setJobs(jobsData);
      setRoadmaps(roadmapsData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load saved items.");
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const remove = async (id: number) => {
    try {
      await api(`/saved-jobs/${id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the job.");
    }
  };

  return (
    <div className="p-4 lg:p-6 flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Saved items</h1>
        <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>Saved jobs and learning roadmaps.</p>
      </div>
      {error && <div className="alert-error">{error}</div>}

      <div className="grid md:grid-cols-2 gap-4">
        {jobs.map((job) => (
          <article key={job.id} className="panel p-5 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2"><Bookmark size={17} style={{ color: "var(--accent)" }} /><h2 className="font-bold">{job.title}</h2></div>
              <span className={`chip ${job.source === "live" ? "chip-live" : job.source === "cached" ? "chip-cached" : "chip-unavailable"}`}>{job.source}</span>
            </div>
            <div className="text-sm" style={{ color: "var(--muted)" }}>{job.company} · {job.location}</div>
            {job.description && <p className="text-sm leading-6 line-clamp-4" style={{ color: "var(--muted)" }}>{job.description}</p>}
            <div className="flex items-center gap-2 mt-auto">
              <a className="btn btn-primary text-sm" href={job.apply_link} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} /> Apply</a>
              <button className="btn !p-2.5" onClick={() => void remove(job.id)} aria-label="Delete saved job"><Trash2 size={15} /></button>
            </div>
          </article>
        ))}
        {jobs.length === 0 && <div className="empty-state"><Bookmark size={24} /><span className="text-sm">No saved jobs yet. Save a role from the assistant or job search.</span></div>}
      </div>

      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">Saved roadmaps</h2>
        <Link to="/roadmaps" className="text-sm" style={{ color: "var(--accent)" }}>Open roadmaps →</Link>
      </div>
      <div className="grid md:grid-cols-3 gap-4">
        {roadmaps.map((roadmap) => (
          <div key={roadmap.id} className="panel p-4">
            <div className="flex items-center gap-2 font-semibold"><Map size={16} style={{ color: "var(--accent)" }} /> {roadmap.career}</div>
            <div className="text-xs mt-1" style={{ color: "var(--muted)" }}>{roadmap.current_level} · {roadmap.hours_per_week} h/week</div>
          </div>
        ))}
        {roadmaps.length === 0 && <div className="empty-state"><Map size={22} /><span className="text-sm">No roadmaps yet.</span></div>}
      </div>
    </div>
  );
}
