import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { GitCompare, Loader2, Plus, Trash2 } from "lucide-react";
import { api, jsonRequest } from "../api";

const PRESETS: [string, string][] = [
  ["React", "Angular"],
  ["Python", "Java"],
  ["Data Science", "AI Engineering"],
];

export default function ComparePage() {
  const [skills, setSkills] = useState<string[]>(["React", "Angular"]);
  const [comparison, setComparison] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const updateSkill = (index: number, value: string) => {
    setSkills((prev) => prev.map((item, i) => (i === index ? value : item)));
  };

  const addSkill = () => {
    if (skills.length >= 4) return;
    setSkills((prev) => [...prev, ""]);
  };

  const removeSkill = (index: number) => {
    if (skills.length <= 2) return;
    setSkills((prev) => prev.filter((_, i) => i !== index));
  };

  const compare = async (event: React.FormEvent) => {
    event.preventDefault();
    const clean = skills.map((item) => item.trim()).filter(Boolean);
    if (clean.length < 2) {
      setError("Add at least two skills to compare.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const result = await api<{ skills: string[]; comparison: string }>("/compare", jsonRequest("POST", { skills: clean }));
      setComparison(result.comparison);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Comparison failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-4 lg:p-6 max-w-5xl flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">Skill comparison</h1>
        <p className="text-sm mt-1" style={{ color: "var(--muted)" }}>Compare two to four skills with a table, trade-offs and typical roles.</p>
      </div>

      <form className="panel p-5 flex flex-col gap-3" onSubmit={compare}>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map(([a, b]) => (
            <button key={`${a}-${b}`} type="button" className="chip cursor-pointer" onClick={() => { setSkills([a, b]); setComparison(""); }}>
              {a} vs {b}
            </button>
          ))}
        </div>
        <div className="grid md:grid-cols-2 gap-3">
          {skills.map((skill, index) => (
            <div key={index} className="flex gap-2">
              <input className="input" placeholder={`Skill ${index + 1}`} value={skill} onChange={(event) => updateSkill(index, event.target.value)} />
              {skills.length > 2 && (
                <button type="button" className="btn !px-3" onClick={() => removeSkill(index)} aria-label="Remove skill"><Trash2 size={15} /></button>
              )}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn" onClick={addSkill} disabled={skills.length >= 4}><Plus size={15} /> Add skill</button>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? <Loader2 size={16} className="animate-spin" /> : <GitCompare size={16} />} Compare skills
          </button>
        </div>
        {error && <div className="alert-error">{error}</div>}
      </form>

      {comparison ? (
        <article className="panel p-5">
          <div className="markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{comparison}</ReactMarkdown></div>
        </article>
      ) : (
        !loading && (
          <div className="empty-state">
            <GitCompare size={24} />
            <span className="text-sm">Pick a preset or enter two to four skills. The comparison appears here as a Markdown report.</span>
          </div>
        )
      )}
    </div>
  );
}
