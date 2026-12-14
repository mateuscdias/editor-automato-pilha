/** Estado do autômato. (x, y) é o CENTRO do círculo no canvas. */
export interface PdaState {
  id: string;
  label: string;
  x: number;
  y: number;
  isInitial: boolean;
  isAccepting: boolean;
}

/**
 * Transição δ(from, read, pop) ∋ (to, push).
 * Strings vazias representam ε. Em `push`, o primeiro caractere fica no topo.
 */
export interface PdaTransition {
  id: string;
  from: string;
  to: string;
  read: string;
  pop: string;
  push: string;
}

export interface Automaton {
  states: PdaState[];
  transitions: PdaTransition[];
  initialStack: string;
}

export type AcceptanceMode = "final" | "empty";

export interface Analysis {
  deterministic: boolean;
  conflicts: { state: string; transitions: string[] }[];
  warnings: string[];
  errors: string[];
  inputAlphabet: string[];
  stackAlphabet: string[];
}

export interface SimStep {
  index: number;
  state: string;
  stateLabel: string;
  position: number;
  consumed: string;
  remaining: string;
  /** Conteúdo da pilha, topo primeiro. */
  stack: string[];
  transition: (PdaTransition & { label: string }) | null;
}

export interface SimResult {
  accepted: boolean;
  mode: AcceptanceMode;
  input: string;
  reason: string;
  steps: SimStep[];
  explored: number;
  truncated: boolean;
  activePerStep: number[];
}

export interface ExampleInfo {
  id: string;
  name: string;
  sample: string;
}

export type Tool = "select" | "state" | "transition" | "delete";

export const EPS = "ε";
export const show = (s: string) => (s === "" ? EPS : s);
export const transitionLabel = (t: Pick<PdaTransition, "read" | "pop" | "push">) =>
  `${show(t.read)}, ${show(t.pop)} → ${show(t.push)}`;
