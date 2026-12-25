import { lazy, Suspense, useEffect, useState } from "react";
import { Navigate, NavLink, Route, Routes, useLocation } from "react-router-dom";
import {
  Bookmark,
  Briefcase,
  Compass,
  GitCompare,
  LayoutDashboard,
  Map,
  Menu,
  MessageCircle,
  Moon,
  Settings,
  Sun,
  X,
} from "lucide-react";
const ChatPage = lazy(() => import("./pages/ChatPage"));
const ComparePage = lazy(() => import("./pages/ComparePage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const JobsPage = lazy(() => import("./pages/JobsPage"));
const RoadmapsPage = lazy(() => import("./pages/RoadmapsPage"));
const SavedPage = lazy(() => import("./pages/SavedPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));

const navItems = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/chat", label: "AI Career Assistant", icon: MessageCircle },
  { to: "/compare", label: "Explore Skills", icon: GitCompare },
  { to: "/roadmaps", label: "Career Roadmaps", icon: Map },
  { to: "/jobs", label: "Job Opportunities", icon: Briefcase },
  { to: "/saved", label: "Saved Items", icon: Bookmark },
  { to: "/settings", label: "Settings", icon: Settings },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <>
      <div className="flex items-center gap-3 px-2 py-3">
        <div className="w-10 h-10 rounded-2xl flex items-center justify-center text-white bg-gradient-to-br from-emerald-500 to-teal-400 shadow-lg">
          <Compass size={21} />
        </div>
        <div>
          <div className="font-extrabold tracking-tight text-lg whitespace-nowrap">SkillPath AI</div>
          <div className="text-xs" style={{ color: "var(--muted)" }}>Career planning workspace</div>
        </div>
      </div>
      <nav className="flex flex-col gap-1 mt-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink key={item.to} to={item.to} onClick={onNavigate} className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}>
              <Icon size={18} /> {item.label}
            </NavLink>
          );
        })}
      </nav>
      <div className="mt-auto panel p-4 mesh" style={{ boxShadow: "none" }}>
        <div className="text-sm font-semibold">Persistent memory</div>
        <p className="text-xs mt-1 leading-5" style={{ color: "var(--muted)" }}>
          Conversations use LangGraph checkpoints in SQLite, so context survives restarts.
        </p>
      </div>
    </>
  );
}

export default function App() {
  const [dark, setDark] = useState(() => localStorage.getItem("skillpath-theme") === "dark");
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("skillpath-theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <div className="min-h-screen flex" style={{ background: "var(--bg)", color: "var(--text)" }}>
      <aside className="w-64 shrink-0 border-r p-4 hidden lg:flex flex-col gap-2" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
        <SidebarContent />
      </aside>

      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMenuOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-72 max-w-[85vw] p-4 flex flex-col gap-2 shadow-2xl overflow-auto scroll-thin" style={{ background: "var(--surface)", borderRight: "1px solid var(--border)" }}>
            <button className="btn !p-2 absolute right-3 top-4" onClick={() => setMenuOpen(false)} aria-label="Close navigation"><X size={16} /></button>
            <SidebarContent onNavigate={() => setMenuOpen(false)} />
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 lg:px-6 flex items-center justify-between gap-3 border-b" style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          <div className="flex items-center gap-2 min-w-0 lg:hidden">
            <button className="btn !p-2" onClick={() => setMenuOpen(true)} aria-label="Open navigation" aria-expanded={menuOpen}><Menu size={18} /></button>
            <div className="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center text-white bg-gradient-to-br from-emerald-500 to-teal-400"><Compass size={18} /></div>
            <span className="font-bold whitespace-nowrap truncate">SkillPath AI</span>
          </div>
          <div className="hidden lg:flex items-center gap-2 text-sm" style={{ color: "var(--muted)" }}>
            <span>Research skills.</span><span>Build a plan.</span><span>Find real roles.</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button className="btn !px-3" onClick={() => setDark((value) => !value)} aria-label="Toggle theme">
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
          </div>
        </header>

        <main className="flex-1 min-h-0 overflow-auto scroll-thin">
          <Suspense fallback={<div className="p-6 text-sm" style={{ color: "var(--muted)" }}>Loading...</div>}>
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/chat" element={<ChatPage />} />
              <Route path="/compare" element={<ComparePage />} />
              <Route path="/roadmaps" element={<RoadmapsPage />} />
              <Route path="/jobs" element={<JobsPage />} />
              <Route path="/saved" element={<SavedPage />} />
              <Route path="/settings" element={<SettingsPage dark={dark} onToggleTheme={() => setDark((value) => !value)} />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </Suspense>
        </main>
      </div>
    </div>
  );
}
