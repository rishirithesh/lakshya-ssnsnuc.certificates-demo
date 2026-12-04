"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  FileStack,
  Users,
  Layers,
  ArrowRight,
  Sparkles,
  Copy,
  Trash2,
  Search,
  FileSpreadsheet,
  Wand2,
  CheckCircle2,
} from "lucide-react";
import { api, ApiError } from "@/lib/api";
import type { ProjectSummary } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { RegCorners } from "@/components/ui/Field";

export default function DashboardPage() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [creatingDemo, setCreatingDemo] = useState(false);
  const [newName, setNewName] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refreshProjects() {
    try {
      const list = await api.listProjects();
      setProjects(list);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not load projects");
    }
  }

  useEffect(() => {
    refreshProjects();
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

  async function handleCreateDemo() {
    setCreatingDemo(true);
    setError(null);
    try {
      const demo = await api.createDemoProject();
      router.push(`/projects/${demo.id}`);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not create demo project");
      setCreatingDemo(false);
    }
  }

  async function handleDuplicate(id: string) {
    setBusyId(id);
    setError(null);
    try {
      await api.duplicateProject(id);
      await refreshProjects();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not duplicate project");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(project: ProjectSummary) {
    if (!window.confirm(`Delete "${project.name}"? This removes its template and generated files.`)) {
      return;
    }
    setBusyId(project.id);
    setError(null);
    try {
      await api.deleteProject(project.id);
      setProjects((prev) => (prev ? prev.filter((p) => p.id !== project.id) : prev));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not delete project");
    } finally {
      setBusyId(null);
    }
  }

  const filteredProjects = useMemo(() => {
    if (!projects) return null;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((p) => p.name.toLowerCase().includes(q));
  }, [projects, searchQuery]);

  return (
    <div className="min-h-screen flex flex-col bg-paper-100 bg-grid-paper bg-grid-sm">
      {/* Official SSN Lakshya Top Navigation */}
      <header className="sticky top-0 z-20 bg-ssn-500 text-white border-b border-ssnAccent-500/40 shadow-md">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {/* White SSN logo renders cleanly on SSN Navy */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/ssn-logo.webp"
              alt="SSN"
              className="h-8 w-auto object-contain shrink-0"
            />
            <div className="h-6 w-px bg-white/20 hidden sm:block" />
            <div className="bg-paper-50 px-2.5 py-1 rounded-md shadow-sm flex items-center shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/lakshya-logo.png"
                alt="SSN Lakshya"
                className="h-7 w-auto object-contain"
              />
            </div>
            <div className="min-w-0">
              <div className="font-display font-semibold text-base sm:text-lg leading-tight tracking-tight truncate">
                ssnsnuc.certificates
              </div>
              <div className="text-[11px] font-mono text-ssn-100/80 leading-tight truncate">
                SSN Lakshya Bulk Certificate Studio
              </div>
            </div>
          </div>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            <span className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-mono text-ssnAccent-100 border border-white/15">
              Excel · CSV · PDF · PNG
            </span>
            <span className="text-xs font-mono text-ssn-100/75">
              open source · MIT
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10">
        {/* Hero */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center mb-10">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-copper-500 mb-3 bg-copper-100/70 px-2.5 py-1 rounded-full border border-copper-500/20">
              <Sparkles size={12} />
              Built by SSN Lakshya Team · For Clubs &amp; Students
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-void-900 tracking-tight mb-3">
              Design once, drop an Excel sheet, generate hundreds of certificates.
            </h1>
            <p className="text-graphite-500 leading-relaxed max-w-2xl mb-6">
              Upload your event certificate template (or pick an SSN Lakshya starter),
              place dynamic fields like <code className="font-mono text-copper-600">{"{{name}}"}</code> and{" "}
              <code className="font-mono text-copper-600">{"{{event}}"}</code>, import your{" "}
              <strong>.xlsx / .csv</strong> participant list, and export print-ready PDFs or PNGs in one click.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                variant="brand"
                size="lg"
                onClick={() => setShowCreateForm(true)}
              >
                <Plus size={18} />
                New certificate project
              </Button>
              <Button
                variant="secondary"
                size="lg"
                onClick={handleCreateDemo}
                disabled={creatingDemo}
              >
                <Wand2 size={16} />
                {creatingDemo ? "Setting up demo…" : "Try sample demo"}
              </Button>
            </div>
          </div>

          {/* 3-step workflow summary card */}
          <div className="lg:col-span-5">
            <div className="reg-mark relative bg-paper-50 border border-void-900/12 rounded-xl p-5 shadow-panel">
              <RegCorners />
              <div className="text-[10px] font-mono uppercase tracking-wider text-graphite-400 mb-3">
                3-step club workflow
              </div>
              <div className="space-y-3">
                <WorkflowStep
                  num="01"
                  icon={Layers}
                  title="Upload or pick a template"
                  desc="PNG, JPG, WEBP, PDF, or built-in SSN Lakshya templates"
                />
                <WorkflowStep
                  num="02"
                  icon={FileSpreadsheet}
                  title="Import Excel (.xlsx) or CSV"
                  desc="Column headers map to {{placeholders}} automatically"
                />
                <WorkflowStep
                  num="03"
                  icon={CheckCircle2}
                  title="Preview & bulk export"
                  desc="Download ZIP of PDFs/PNGs or a combined print PDF"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Create Project Inline Form */}
        {showCreateForm && (
          <form
            onSubmit={handleCreate}
            className="reg-mark relative mb-10 p-5 bg-paper-50 border border-void-900/15 rounded-xl max-w-xl shadow-panel"
          >
            <RegCorners />
            <label className="block text-[10px] font-mono uppercase tracking-wider text-graphite-400 mb-1.5">
              New project name
            </label>
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Lakshya AI Workshop 2026"
              className="w-full px-3 py-2.5 mb-3 text-base bg-paper-100 border border-void-900/15 rounded-md outline-none focus:border-rule-500 focus:ring-1 focus:ring-rule-500"
            />
            <div className="flex items-center gap-2">
              <Button type="submit" variant="primary" disabled={creating || !newName.trim()}>
                {creating ? "Creating…" : "Create & open editor"}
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

        {/* Projects Section Header + Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xl font-semibold text-void-900">
              Your projects
            </h2>
            {projects && (
              <span className="px-2 py-0.5 text-xs font-mono bg-void-900/5 text-graphite-500 rounded-full">
                {projects.length}
              </span>
            )}
          </div>

          {projects && projects.length > 0 && (
            <div className="relative w-full sm:w-64">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-graphite-400"
              />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search projects…"
                className="w-full pl-8 pr-3 py-1.5 text-sm bg-paper-50 border border-void-900/15 rounded-md outline-none focus:border-rule-500 focus:ring-1 focus:ring-rule-500"
              />
            </div>
          )}
        </div>

        {filteredProjects === null ? (
          <div className="text-graphite-400 text-sm font-mono py-8">Loading projects…</div>
        ) : filteredProjects.length === 0 ? (
          <EmptyState
            filtered={Boolean(searchQuery.trim())}
            onCreate={() => setShowCreateForm(true)}
            onDemo={handleCreateDemo}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProjects.map((p) => (
              <ProjectCard
                key={p.id}
                project={p}
                busy={busyId === p.id}
                onDuplicate={() => handleDuplicate(p.id)}
                onDelete={() => handleDelete(p)}
              />
            ))}
          </div>
        )}
      </main>

      {/* Branded SSN Lakshya Footer */}
      <footer className="border-t border-void-900/10 bg-paper-50/90 mt-12">
        <div className="max-w-6xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="bg-ssn-500 px-2.5 py-1 rounded flex items-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/ssn-logo.webp" alt="SSN" className="h-5 w-auto object-contain" />
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/lakshya-logo.png" alt="Lakshya" className="h-7 w-auto object-contain" />
            <div className="text-xs text-graphite-500">
              Built by <span className="font-semibold text-void-900">SSN Lakshya Team</span> for SSN &amp; SNUC student clubs.
            </div>
          </div>
          <div className="text-[11px] font-mono text-graphite-400">
            No watermarks · No limits · MIT Licensed
          </div>
        </div>
      </footer>
    </div>
  );
}

function WorkflowStep({
  num,
  icon: Icon,
  title,
  desc,
}: {
  num: string;
  icon: typeof Layers;
  title: string;
  desc: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-8 h-8 rounded-md bg-ssn-50 text-ssn-500 border border-ssn-300/40 flex items-center justify-center shrink-0">
        <Icon size={15} />
      </div>
      <div className="min-w-0">
        <div className="text-sm font-medium text-void-900 leading-snug">
          <span className="font-mono text-[11px] text-copper-500 mr-1.5">{num}</span>
          {title}
        </div>
        <div className="text-xs text-graphite-500 leading-snug">{desc}</div>
      </div>
    </div>
  );
}

function ProjectCard({
  project,
  busy,
  onDuplicate,
  onDelete,
}: {
  project: ProjectSummary;
  busy: boolean;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="reg-mark group relative bg-paper-50 border border-void-900/12 rounded-lg hover:border-rule-500/50 hover:shadow-panel transition-all flex flex-col">
      <RegCorners className="opacity-0 group-hover:opacity-100 transition-opacity" />
      <a href={`/projects/${project.id}`} className="block p-5 flex-1">
        <div className="flex items-start justify-between mb-3.5">
          <div
            className={`w-9 h-9 rounded-md flex items-center justify-center ${
              project.has_template
                ? "bg-signal-100 text-signal-600"
                : "bg-void-900/5 text-graphite-400"
            }`}
          >
            <Layers size={16} />
          </div>
          <span className="text-[10px] font-mono text-graphite-400 pt-1">
            {new Date(project.updated_at).toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
            })}
          </span>
        </div>
        <h3 className="font-display font-semibold text-void-900 mb-1.5 truncate group-hover:text-rule-600 transition-colors">
          {project.name}
        </h3>
        <div className="flex items-center flex-wrap gap-3 text-xs text-graphite-500 font-mono">
          <span className="inline-flex items-center gap-1" title="Canvas elements">
            <Layers size={12} />
            {project.element_count} fields
          </span>
          <span className="inline-flex items-center gap-1" title="Participants">
            <Users size={12} />
            {project.csv_row_count} rows
          </span>
          {!project.has_template && (
            <span className="text-copper-500">no template</span>
          )}
        </div>
      </a>

      <div className="px-4 py-2.5 border-t border-void-900/8 flex items-center justify-between text-xs">
        <a
          href={`/projects/${project.id}`}
          className="font-mono text-rule-600 hover:underline inline-flex items-center gap-1"
        >
          Open editor <ArrowRight size={12} />
        </a>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={busy}
            onClick={onDuplicate}
            className="p-1.5 rounded text-graphite-400 hover:text-void-900 hover:bg-void-900/5 transition-colors disabled:opacity-40"
            title="Duplicate project"
          >
            <Copy size={13} />
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onDelete}
            className="p-1.5 rounded text-graphite-400 hover:text-danger-600 hover:bg-danger-100 transition-colors disabled:opacity-40"
            title="Delete project"
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}

function EmptyState({
  filtered,
  onCreate,
  onDemo,
}: {
  filtered: boolean;
  onCreate: () => void;
  onDemo: () => void;
}) {
  return (
    <div className="reg-mark relative border border-dashed border-void-900/20 rounded-xl py-14 px-6 text-center bg-paper-50/60">
      <RegCorners />
      <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-void-900/5 flex items-center justify-center">
        <FileStack size={20} className="text-graphite-400" />
      </div>
      <h3 className="font-display font-medium text-void-900 mb-1.5">
        {filtered ? "No matching projects" : "No certificate projects yet"}
      </h3>
      <p className="text-sm text-graphite-500 max-w-md mx-auto mb-5">
        {filtered
          ? "Try a different search term or create a new project."
          : "Create a project to upload your own certificate template, or launch our ready-made SSN Lakshya demo to explore right away."}
      </p>
      {!filtered && (
        <div className="flex items-center justify-center gap-3">
          <Button variant="primary" onClick={onCreate}>
            <Plus size={15} />
            Create project
          </Button>
          <Button variant="secondary" onClick={onDemo}>
            <Wand2 size={15} />
            Try sample demo
          </Button>
        </div>
      )}
    </div>
  );
}
