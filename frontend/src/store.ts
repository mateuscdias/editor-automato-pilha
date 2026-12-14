import { create } from "zustand";
import type { AcceptanceMode, Analysis, Automaton, PdaState, PdaTransition, SimResult, Tool } from "./types";

const STORAGE_KEY = "editor-automato-pilha/v1";
const HISTORY_LIMIT = 100;

export const emptyAutomaton = (): Automaton => ({ states: [], transitions: [], initialStack: "Z" });

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

function nextLabel(states: PdaState[]): string {
  const used = new Set(states.map((s) => s.label));
  let i = 0;
  while (used.has(`q${i}`)) i++;
  return `q${i}`;
}

function loadInitial(): Automaton {
  // 1) link compartilhado (#a=...)  2) localStorage  3) vazio
  try {
    const hash = new URLSearchParams(window.location.hash.slice(1)).get("a");
    if (hash) return JSON.parse(decodeURIComponent(escape(atob(hash))));
  } catch {
    /* link inválido: ignora */
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    /* storage indisponível */
  }
  return emptyAutomaton();
}

export interface TransitionDraft {
  /** id da transição sendo editada, ou null para uma nova */
  id: string | null;
  from: string;
  to: string;
  read: string;
  pop: string;
  push: string;
}

interface SimState {
  result: SimResult;
  step: number;
}

interface Store {
  automaton: Automaton;
  past: Automaton[];
  future: Automaton[];
  tool: Tool;
  pendingSource: string | null;
  selectedState: string | null;
  draft: TransitionDraft | null;
  renaming: string | null;
  mode: AcceptanceMode;
  analysis: Analysis | null;
  backendOnline: boolean | null;
  sim: SimState | null;
  toast: { text: string; error?: boolean } | null;
  activeTab: "definition" | "delta" | "json" | "simulate";
  simInput: string;
  /** Incrementado quando o canvas deve reenquadrar (ex.: após importar). */
  fitNonce: number;

  // histórico
  commit: (next: Automaton) => void;
  checkpoint: () => void;
  undo: () => void;
  redo: () => void;

  // estados
  addState: (x: number, y: number) => string;
  moveState: (id: string, x: number, y: number) => void;
  renameState: (id: string, label: string) => string | null;
  setInitial: (id: string) => void;
  toggleAccepting: (id: string) => void;
  removeState: (id: string) => void;

  // transições
  saveTransition: (draft: TransitionDraft) => void;
  removeTransition: (id: string) => void;
  setInitialStack: (symbol: string) => void;

  load: (a: Automaton) => void;
  clear: () => void;

  // UI
  setTool: (t: Tool) => void;
  setPendingSource: (id: string | null) => void;
  selectState: (id: string | null) => void;
  openDraft: (d: TransitionDraft | null) => void;
  setRenaming: (id: string | null) => void;
  setMode: (m: AcceptanceMode) => void;
  setAnalysis: (a: Analysis | null, online: boolean) => void;
  setSim: (s: SimState | null) => void;
  setSimStep: (step: number) => void;
  showToast: (text: string, error?: boolean) => void;
  setActiveTab: (t: Store["activeTab"]) => void;
  setSimInput: (v: string) => void;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export const useStore = create<Store>((set, get) => ({
  automaton: loadInitial(),
  past: [],
  future: [],
  tool: "select",
  pendingSource: null,
  selectedState: null,
  draft: null,
  renaming: null,
  mode: "final",
  analysis: null,
  backendOnline: null,
  sim: null,
  toast: null,
  activeTab: "definition",
  simInput: "",
  fitNonce: 0,

  commit: (next) =>
    set((s) => ({
      automaton: next,
      past: [...s.past, s.automaton].slice(-HISTORY_LIMIT),
      future: [],
      sim: null, // qualquer edição invalida a simulação mostrada
    })),

  /** Salva o estado atual no histórico (ex.: antes de arrastar um estado). */
  checkpoint: () =>
    set((s) => ({ past: [...s.past, s.automaton].slice(-HISTORY_LIMIT), future: [] })),

  undo: () =>
    set((s) => {
      const prev = s.past[s.past.length - 1];
      if (!prev) return s;
      return { automaton: prev, past: s.past.slice(0, -1), future: [s.automaton, ...s.future], sim: null };
    }),

  redo: () =>
    set((s) => {
      const [next, ...rest] = s.future;
      if (!next) return s;
      return { automaton: next, past: [...s.past, s.automaton], future: rest, sim: null };
    }),

  addState: (x, y) => {
    const a = get().automaton;
    const id = uid();
    const state: PdaState = {
      id,
      label: nextLabel(a.states),
      x: Math.round(x),
      y: Math.round(y),
      isInitial: a.states.length === 0,
      isAccepting: false,
    };
    get().commit({ ...a, states: [...a.states, state] });
    return id;
  },

  moveState: (id, x, y) =>
    set((s) => ({
      automaton: {
        ...s.automaton,
        states: s.automaton.states.map((st) => (st.id === id ? { ...st, x: Math.round(x), y: Math.round(y) } : st)),
      },
    })),

  renameState: (id, label) => {
    const a = get().automaton;
    const clean = label.trim();
    if (!clean) return "O nome não pode ser vazio.";
    if (a.states.some((s) => s.id !== id && s.label === clean)) return `Já existe um estado ${clean}.`;
    get().commit({ ...a, states: a.states.map((s) => (s.id === id ? { ...s, label: clean } : s)) });
    return null;
  },

  setInitial: (id) => {
    const a = get().automaton;
    const already = a.states.find((s) => s.id === id)?.isInitial;
    get().commit({ ...a, states: a.states.map((s) => ({ ...s, isInitial: already ? false : s.id === id })) });
  },

  toggleAccepting: (id) => {
    const a = get().automaton;
    get().commit({ ...a, states: a.states.map((s) => (s.id === id ? { ...s, isAccepting: !s.isAccepting } : s)) });
  },

  removeState: (id) => {
    const a = get().automaton;
    get().commit({
      ...a,
      states: a.states.filter((s) => s.id !== id),
      transitions: a.transitions.filter((t) => t.from !== id && t.to !== id),
    });
    set({ selectedState: null, pendingSource: null });
  },

  saveTransition: (d) => {
    const a = get().automaton;
    const t: PdaTransition = {
      id: d.id ?? uid(),
      from: d.from,
      to: d.to,
      read: d.read,
      pop: d.pop,
      push: d.push,
    };
    const transitions = d.id ? a.transitions.map((x) => (x.id === d.id ? t : x)) : [...a.transitions, t];
    get().commit({ ...a, transitions });
  },

  removeTransition: (id) => {
    const a = get().automaton;
    get().commit({ ...a, transitions: a.transitions.filter((t) => t.id !== id) });
  },

  setInitialStack: (symbol) => {
    const a = get().automaton;
    if (symbol === a.initialStack) return;
    get().commit({ ...a, initialStack: symbol });
  },

  load: (a) => {
    get().commit(a);
    set((s) => ({ selectedState: null, pendingSource: null, fitNonce: s.fitNonce + 1 }));
  },
  clear: () => get().load(emptyAutomaton()),

  setTool: (tool) => set({ tool, pendingSource: null }),
  setPendingSource: (pendingSource) => set({ pendingSource }),
  selectState: (selectedState) => set({ selectedState }),
  openDraft: (draft) => set({ draft }),
  setRenaming: (renaming) => set({ renaming }),
  setMode: (mode) => set({ mode, sim: null }),
  setAnalysis: (analysis, backendOnline) => set({ analysis, backendOnline }),
  setSim: (sim) => set({ sim }),
  setSimStep: (step) =>
    set((s) => (s.sim ? { sim: { ...s.sim, step: Math.max(0, Math.min(step, s.sim.result.steps.length - 1)) } } : s)),
  showToast: (text, error) => {
    clearTimeout(toastTimer);
    set({ toast: { text, error } });
    toastTimer = setTimeout(() => set({ toast: null }), 2800);
  },
  setActiveTab: (activeTab) => set({ activeTab }),
  setSimInput: (simInput) => set({ simInput }),
}));

// Persistência leve no navegador (por visitante).
useStore.subscribe((s, prev) => {
  if (s.automaton === prev.automaton) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s.automaton));
  } catch {
    /* ignora */
  }
});

export function shareLink(a: Automaton): string {
  const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(a))));
  return `${window.location.origin}${window.location.pathname}#a=${encoded}`;
}
