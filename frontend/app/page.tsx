"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, FileStack, Users, Layers, ArrowRight, Sparkles } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { ProjectSummary } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { RegCorners } from "@/components/ui/Field";

export default function DashboardPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .listProjects()
      .then(setProjects)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Could not load projects"));
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const project = await api.createProject(newName.trim());
      router.push(`/projects/${project.id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not create project");
      setCreating(false);
    }
  }

  return (
    <main className="min-h-screen bg-paper-100 bg-grid-paper bg-grid-sm">
      <header className="border-b border-void-900/10 bg-paper-50/90 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-md bg-void-900 flex items-center justify-center">
              <FileStack size={16} className="text-paper-50" />
            </div>
            <div>
              <div className="font-display font-semibold text-void-900 leading-tight">
                ssnsnuc.certificates
              </div>
              <div className="text-[11px] font-mono text-graphite-400 leading-tight">
                bulk certificate generator
              </div>
            </div>
          </div>
          <a
            href="https://github.com"
            className="text-xs font-mono text-graphite-400 hover:text-void-900 transition-colors"
          >
            open source · MIT
          </a>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-12">
        <div className="mb-10 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-copper-500 mb-3">
            <Sparkles size={12} />
            design once, generate thousands
          </div>
          <h1 className="font-display text-4xl font-semibold text-void-900 tracking-tight mb-3">
            Your projects
          </h1>
          <p className="text-graphite-500 leading-relaxed">
            Each project holds one certificate template, its placeholder layout, and a
            participant list. Upload a background, place a few fields, import a CSV —
            generate every certificate in one click.
          </p>
        </div>

        {!showCreateForm ? (
          <button
            onClick={() => setShowCreateForm(true)}
            className="reg-mark group relative w-full sm:w-auto inline-flex items-center gap-2.5 px-5 py-3.5 mb-10 bg-void-900 text-paper-50 rounded-lg font-medium hover:bg-void-800 transition-colors"
          >
            <Plus size={18} />
            New certificate project
          </button>
        ) : (
          <form
            onSubmit={handleCreate}
            className="reg-mark relative mb-10 p-5 bg-paper-50 border border-void-900/15 rounded-lg max-w-lg shadow-panel"
          >
            <RegCorners />
            <label className="block text-[10px] font-mono uppercase tracking-wider text-graphite-400 mb-1.5">
              Project name
            </label>
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="AI Workshop 2026"
              className="w-full px-3 py-2.5 mb-3 text-base bg-paper-100 border border-void-900/15 rounded-md outline-none focus:border-rule-500 focus:ring-1 focus:ring-rule-500"
            />
            <div className="flex items-center gap-2">
              <Button type="submit" variant="primary" disabled={creating || !newName.trim()}>
                {creating ? "Creating…" : "Create project"}
                {!creating && <ArrowRight size={15} />}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setShowCreateForm(false);
                  setNewName("");
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        )}

        {error && (
          <div className="mb-6 px-4 py-3 bg-danger-100 border border-danger-500/30 text-danger-600 text-sm rounded-md">
            {error}
          </div>
        )}

        {projects === null ? (
          <div className="text-graphite-400 text-sm font-mono">Loading projects…</div>
        ) : projects.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((p) => (
              <ProjectCard key={p.id} project={p} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

function ProjectCard({ project }: { project: ProjectSummary }) {
  return (
    <a
      href={`/projects/${project.id}`}
      className="reg-mark group relative block p-5 bg-paper-50 border border-void-900/12 rounded-lg hover:border-rule-500/50 hover:shadow-panel transition-all"
    >
      <RegCorners className="opacity-0 group-hover:opacity-100 transition-opacity" />
      <div className="flex items-start justify-between mb-4">
        <div
          className={`w-9 h-9 rounded-md flex items-center justify-center ${
            project.has_template ? "bg-signal-100 text-signal-600" : "bg-void-900/5 text-graphite-400"
          }`}
        >
          <Layers size={16} />
        </div>
        <span className="text-[10px] font-mono text-graphite-400 pt-1.5">
          {new Date(project.updated_at).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          })}
        </span>
      </div>
      <h3 className="font-display font-semibold text-void-900 mb-1 truncate">
        {project.name}
      </h3>
      <div className="flex items-center gap-3 text-xs text-graphite-500 font-mono">
        <span className="inline-flex items-center gap-1">
          <Layers size={12} />
          {project.element_count}
        </span>
        <span className="inline-flex items-center gap-1">
          <Users size={12} />
          {project.csv_row_count}
        </span>
        {!project.has_template && (
          <span className="text-copper-500">no template</span>
        )}
      </div>
    </a>
  );
}

function EmptyState() {
  return (
    <div className="reg-mark relative border border-dashed border-void-900/20 rounded-lg py-16 px-6 text-center">
      <RegCorners />
      <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-void-900/5 flex items-center justify-center">
        <FileStack size={20} className="text-graphite-400" />
      </div>
      <h3 className="font-display font-medium text-void-900 mb-1.5">
        No projects yet
      </h3>
      <p className="text-sm text-graphite-500 max-w-sm mx-auto">
        Create your first project to upload a certificate template and start placing
        fields.
      </p>
    </div>
  );
}
