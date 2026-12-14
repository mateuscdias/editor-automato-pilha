/**
 * Geometria das arestas, compartilhada entre o canvas (React Flow) e a
 * exportação SVG, para que o arquivo exportado seja idêntico ao desenho.
 */
import type { Automaton, PdaTransition } from "./types";

export const STATE_R = 34;
export const LABEL_LINE_H = 20;
const CURVE_OFFSET = 46;
const LOOP_HEIGHT = 62;

interface Pt {
  x: number;
  y: number;
}

export interface EdgeGeometry {
  path: string;
  arrow: string;
  labelX: number;
  labelY: number;
  /** "center": rótulo centrado no ponto; "right": rótulo termina no ponto (fica à esquerda). */
  align: "center" | "right";
}

export interface EdgeGroup {
  id: string;
  from: string;
  to: string;
  transitions: PdaTransition[];
  hasReverse: boolean;
}

const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
const norm = (a: Pt): Pt => {
  const l = Math.hypot(a.x, a.y) || 1;
  return { x: a.x / l, y: a.y / l };
};
const dir = (deg: number): Pt => ({ x: Math.cos((deg * Math.PI) / 180), y: Math.sin((deg * Math.PI) / 180) });
const f = (n: number) => Math.round(n * 10) / 10;

function arrowHead(tip: Pt, tangent: Pt): string {
  const t = norm(tangent);
  const n = { x: -t.y, y: t.x };
  const base = sub(tip, mul(t, 10));
  const p1 = add(base, mul(n, 4.2));
  const p2 = sub(base, mul(n, 4.2));
  return `M${f(tip.x)},${f(tip.y)} L${f(p1.x)},${f(p1.y)} L${f(p2.x)},${f(p2.y)} Z`;
}

/** Agrupa transições por par (origem, destino): uma aresta com vários rótulos. */
export function groupTransitions(a: Automaton): EdgeGroup[] {
  const map = new Map<string, EdgeGroup>();
  for (const t of a.transitions) {
    const id = `${t.from}->${t.to}`;
    let g = map.get(id);
    if (!g) {
      g = { id, from: t.from, to: t.to, transitions: [], hasReverse: false };
      map.set(id, g);
    }
    g.transitions.push(t);
  }
  for (const g of map.values()) g.hasReverse = g.from !== g.to && map.has(`${g.to}->${g.from}`);
  return [...map.values()];
}

export function edgeGeometry(A: Pt, B: Pt, selfLoop: boolean, curved: boolean, lines: number): EdgeGeometry {
  const half = (lines * LABEL_LINE_H) / 2;

  if (selfLoop) {
    const s = add(A, mul(dir(-118), STATE_R));
    const e = add(A, mul(dir(-62), STATE_R));
    const c1 = add(A, mul(dir(-128), STATE_R + LOOP_HEIGHT));
    const c2 = add(A, mul(dir(-52), STATE_R + LOOP_HEIGHT));
    const top = A.y - STATE_R - LOOP_HEIGHT * 0.75;
    return {
      path: `M${f(s.x)},${f(s.y)} C${f(c1.x)},${f(c1.y)} ${f(c2.x)},${f(c2.y)} ${f(e.x)},${f(e.y)}`,
      arrow: arrowHead(e, sub(e, c2)),
      labelX: A.x,
      labelY: top - half - 4,
      align: "center",
    };
  }

  const u = norm(sub(B, A));
  if (!curved) {
    const s = add(A, mul(u, STATE_R));
    const e = sub(B, mul(u, STATE_R));
    const mid = mul(add(s, e), 0.5);
    const horizontalish = Math.abs(u.x) > 0.35;
    // Linhas "deitadas": rótulo acima. Linhas quase verticais: rótulo à esquerda.
    return {
      path: `M${f(s.x)},${f(s.y)} L${f(e.x)},${f(e.y)}`,
      arrow: arrowHead(e, u),
      labelX: horizontalish ? mid.x : mid.x - 8,
      labelY: horizontalish ? mid.y - half - 4 : mid.y,
      align: horizontalish ? "center" : "right",
    };
  }

  // Curva (existe a transição no sentido oposto): cada sentido curva para um lado.
  const n = { x: u.y, y: -u.x };
  const mid = mul(add(A, B), 0.5);
  const C = add(mid, mul(n, CURVE_OFFSET * 2));
  const s = add(A, mul(norm(sub(C, A)), STATE_R));
  const e = add(B, mul(norm(sub(C, B)), STATE_R));
  const peak = add(add(mul(s, 0.25), mul(C, 0.5)), mul(e, 0.25));
  const label = add(peak, mul(n, half + 4));
  return {
    path: `M${f(s.x)},${f(s.y)} Q${f(C.x)},${f(C.y)} ${f(e.x)},${f(e.y)}`,
    arrow: arrowHead(e, sub(e, C)),
    labelX: label.x,
    labelY: label.y,
    align: "center",
  };
}

/** Seta de estado inicial (à esquerda do estado). */
export function initialArrow(A: Pt): { path: string; arrow: string } {
  const tip = { x: A.x - STATE_R, y: A.y };
  return {
    path: `M${f(tip.x - 44)},${f(tip.y)} L${f(tip.x)},${f(tip.y)}`,
    arrow: arrowHead(tip, { x: 1, y: 0 }),
  };
}
