/** Exportação do autômato como SVG, PNG e arquivos JSON. */
import { edgeGeometry, groupTransitions, initialArrow, LABEL_LINE_H, STATE_R } from "./geometry";
import { transitionLabel, type Automaton } from "./types";

const INK = "#262626";
const EDGE = "#4d4d4d";
const FONT = `"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif`;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Gera um SVG autocontido, com a mesma geometria usada no canvas. */
export function automatonToSvg(a: Automaton): string {
  const parts: string[] = [];
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  const grow = (x: number, y: number, pad = 0) => {
    minX = Math.min(minX, x - pad);
    minY = Math.min(minY, y - pad);
    maxX = Math.max(maxX, x + pad);
    maxY = Math.max(maxY, y + pad);
  };

  const byId = new Map(a.states.map((s) => [s.id, s]));

  for (const g of groupTransitions(a)) {
    const A = byId.get(g.from);
    const B = byId.get(g.to);
    if (!A || !B) continue;
    const geo = edgeGeometry(A, B, A.id === B.id, g.hasReverse, g.transitions.length);
    parts.push(`<path d="${geo.path}" fill="none" stroke="${EDGE}" stroke-width="1.6"/>`);
    parts.push(`<path d="${geo.arrow}" fill="${EDGE}"/>`);
    const n = g.transitions.length;
    const anchor = geo.align === "right" ? "end" : "middle";
    g.transitions.forEach((t, i) => {
      const y = geo.labelY - ((n - 1) * LABEL_LINE_H) / 2 + i * LABEL_LINE_H;
      const label = esc(transitionLabel(t));
      parts.push(
        `<text x="${geo.labelX}" y="${y}" text-anchor="${anchor}" dominant-baseline="central" font-family='${FONT}' font-size="15" fill="${INK}">${label}</text>`,
      );
      const w = label.length * 7.5;
      grow(anchor === "end" ? geo.labelX - w : geo.labelX - w / 2, y - 10);
      grow(anchor === "end" ? geo.labelX : geo.labelX + w / 2, y + 10);
    });
    if (A.id === B.id) grow(A.x, A.y - STATE_R - 70);
  }

  for (const s of a.states) {
    grow(s.x, s.y, STATE_R + 6);
    if (s.isInitial) {
      const arr = initialArrow(s);
      parts.push(`<path d="${arr.path}" stroke="${INK}" stroke-width="1.6"/>`);
      parts.push(`<path d="${arr.arrow}" fill="${INK}"/>`);
      grow(s.x - STATE_R - 50, s.y);
    }
    parts.push(`<circle cx="${s.x}" cy="${s.y}" r="${STATE_R - 1}" fill="#fff" stroke="${INK}" stroke-width="2"/>`);
    if (s.isAccepting)
      parts.push(`<circle cx="${s.x}" cy="${s.y}" r="${STATE_R - 6}" fill="none" stroke="${INK}" stroke-width="2"/>`);
    parts.push(
      `<text x="${s.x}" y="${s.y}" text-anchor="middle" dominant-baseline="central" font-family='${FONT}' font-style="italic" font-size="20" fill="${INK}">${esc(s.label)}</text>`,
    );
  }

  if (!a.states.length) {
    minX = minY = 0;
    maxX = maxY = 100;
  }
  const pad = 24;
  const x = Math.floor(minX - pad);
  const y = Math.floor(minY - pad);
  const w = Math.ceil(maxX - minX + pad * 2);
  const h = Math.ceil(maxY - minY + pad * 2);
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${w}" height="${h}">`,
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/>`,
    ...parts,
    `</svg>`,
  ].join("\n");
}

export function download(filename: string, content: Blob | string, type = "application/octet-stream") {
  const blob = typeof content === "string" ? new Blob([content], { type }) : content;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function downloadPng(a: Automaton, scale = 2) {
  const svg = automatonToSvg(a);
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Falha ao renderizar o SVG."));
      img.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.width * scale;
    canvas.height = img.height * scale;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0);
    const blob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), "image/png"));
    download("automato-pilha.png", blob);
  } finally {
    URL.revokeObjectURL(url);
  }
}
