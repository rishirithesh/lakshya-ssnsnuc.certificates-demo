import { create } from "zustand";
import type { CanvasElement, Project } from "./types";
import { api } from "./api";

interface HistoryEntry {
  elements: CanvasElement[];
}

interface EditorState {
  project: Project | null;
  selectedId: string | null;
  saving: boolean;
  lastSavedAt: number | null;
  dirty: boolean;

  past: HistoryEntry[];
  future: HistoryEntry[];
  // Captured at the START of a drag/resize/type gesture so undo reverts the
  // WHOLE gesture in one step, not just its last tick. Null when no gesture
  // is in progress.
  pendingSnapshot: CanvasElement[] | null;

  previewRowIndex: number;

  setProject: (project: Project) => void;
  selectElement: (id: string | null) => void;

  addElement: (element: CanvasElement) => void;
  removeElement: (id: string) => void;
  duplicateElement: (id: string) => void;
  reorderElement: (id: string, direction: "up" | "down") => void;

  // Continuous-gesture editing: call updateElementLive repeatedly during a
  // drag/resize/keystroke, then endEdit() once when the gesture finishes
  // (blur, drag end, transform end). The first updateElementLive call in a
  // gesture captures the "before" snapshot; endEdit pushes that snapshot to
  // history and persists to the backend.
  updateElementLive: (id: string, patch: Partial<CanvasElement>) => void;
  endEdit: () => void;

  undo: () => void;
  redo: () => void;

  saveElements: (immediate?: boolean) => Promise<void>;
  setPreviewRowIndex: (i: number) => void;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

export const useEditorStore = create<EditorState>((set, get) => ({
  project: null,
  selectedId: null,
  saving: false,
  lastSavedAt: null,
  dirty: false,
  past: [],
  future: [],
  pendingSnapshot: null,
  previewRowIndex: 0,

  setProject: (project) =>
    set({
      project,
      selectedId: null,
      past: [],
      future: [],
      pendingSnapshot: null,
      dirty: false,
    }),

  selectElement: (id) => set({ selectedId: id }),

  addElement: (element) => {
    const { project } = get();
    if (!project) return;
    const snapshot = project.elements;
    const elements = [...project.elements, element];
    set({
      project: { ...project, elements },
      selectedId: element.id,
      past: [...get().past, { elements: snapshot }],
      future: [],
      dirty: true,
    });
    get().saveElements(true);
  },

  removeElement: (id) => {
    const { project } = get();
    if (!project) return;
    const snapshot = project.elements;
    const elements = project.elements.filter((el) => el.id !== id);
    set({
      project: { ...project, elements },
      selectedId: get().selectedId === id ? null : get().selectedId,
      past: [...get().past, { elements: snapshot }],
      future: [],
      dirty: true,
    });
    get().saveElements(true);
  },

  duplicateElement: (id) => {
    const { project } = get();
    if (!project) return;
    const source = project.elements.find((el) => el.id === id);
    if (!source) return;
    const clone: CanvasElement = {
      ...source,
      id: Math.random().toString(36).slice(2, 14),
      x: source.x + 20,
      y: source.y + 20,
    };
    get().addElement(clone);
  },

  reorderElement: (id, direction) => {
    const { project } = get();
    if (!project) return;
    const snapshot = project.elements;
    const elements = project.elements.map((el) =>
      el.id === id ? { ...el, z_index: el.z_index + (direction === "up" ? 1 : -1) } : el
    );
    set({
      project: { ...project, elements },
      past: [...get().past, { elements: snapshot }],
      future: [],
      dirty: true,
    });
    get().saveElements(true);
  },

  updateElementLive: (id, patch) => {
    const { project, pendingSnapshot } = get();
    if (!project) return;
    // First mutation of a new gesture: capture the pre-gesture state.
    if (pendingSnapshot === null) {
      set({ pendingSnapshot: project.elements });
    }
    const elements = project.elements.map((el) =>
      el.id === id ? { ...el, ...patch } : el
    );
    set({ project: { ...project, elements }, dirty: true });
    get().saveElements(false);
  },

  endEdit: () => {
    const { pendingSnapshot, project } = get();
    if (pendingSnapshot === null || !project) return;
    set({
      past: [...get().past, { elements: pendingSnapshot }],
      future: [],
      pendingSnapshot: null,
    });
    get().saveElements(true);
  },

  undo: () => {
    const { past, project } = get();
    if (past.length === 0 || !project) return;
    const previous = past[past.length - 1];
    set({
      project: { ...project, elements: previous.elements },
      past: past.slice(0, -1),
      future: [{ elements: project.elements }, ...get().future],
      pendingSnapshot: null,
      selectedId: null,
    });
    get().saveElements(true);
  },

  redo: () => {
    const { future, project } = get();
    if (future.length === 0 || !project) return;
    const next = future[0];
    set({
      project: { ...project, elements: next.elements },
      past: [...get().past, { elements: project.elements }],
      future: future.slice(1),
      pendingSnapshot: null,
      selectedId: null,
    });
    get().saveElements(true);
  },

  saveElements: async (immediate = false) => {
    const { project } = get();
    if (!project) return;

    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }

    const doSave = async () => {
      const current = get().project;
      if (!current) return;
      set({ saving: true });
      try {
        await api.saveElements(current.id, current.elements);
        set({ saving: false, lastSavedAt: Date.now(), dirty: false });
      } catch (e) {
        set({ saving: false });
        console.error("Autosave failed", e);
      }
    };

    if (immediate) {
      await doSave();
    } else {
      saveTimer = setTimeout(doSave, 600);
    }
  },

  setPreviewRowIndex: (i) => set({ previewRowIndex: i }),
}));
