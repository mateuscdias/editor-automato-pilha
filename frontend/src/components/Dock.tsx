import {
  ArrowRight,
  Braces,
  Eraser,
  FileJson,
  Image,
  Link2,
  MoreHorizontal,
  MousePointer2,
  PlusCircle,
  Redo2,
  Shapes,
  Trash2,
  Undo2,
  FileImage,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "../api";
import { automatonToSvg, download, downloadPng } from "../export";
import { shareLink, useStore } from "../store";
import type { ExampleInfo, Tool } from "../types";

function DockButton(props: {
  label: string;
  kbd?: string;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <div className="tooltip-wrap">
      <button
        type="button"
        className="icon-btn"
        aria-label={props.label}
        aria-pressed={props.pressed}
        disabled={props.disabled}
        onClick={props.onClick}
      >
        {props.children}
      </button>
      <span className="tooltip" role="presentation">
        {props.label}
        {props.kbd && <kbd>{props.kbd}</kbd>}
      </span>
    </div>
  );
}

const TOOLS: { id: Tool; label: string; kbd: string; icon: ReactNode }[] = [
  { id: "select", label: "Selecionar", kbd: "V", icon: <MousePointer2 size={18} /> },
  { id: "state", label: "Estado", kbd: "S", icon: <PlusCircle size={18} /> },
  { id: "transition", label: "Transição", kbd: "T", icon: <ArrowRight size={18} /> },
  { id: "delete", label: "Apagar", kbd: "D", icon: <Eraser size={18} /> },
];

export function Dock() {
  const tool = useStore((s) => s.tool);
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const { setTool, undo, redo } = useStore.getState();
  const [open, setOpen] = useState(false);

  // Atalhos de teclado
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable]")) return;
      const mod = e.metaKey || e.ctrlKey;
      const st = useStore.getState();
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) st.redo();
        else st.undo();
        return;
      }
      if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        st.redo();
        return;
      }
      if (mod || e.altKey) return;
      const map: Record<string, Tool> = { v: "select", s: "state", t: "transition", d: "delete" };
      const t = map[e.key.toLowerCase()];
      if (t) st.setTool(t);
      if ((e.key === "Delete" || e.key === "Backspace") && st.selectedState) st.removeState(st.selectedState);
      if (e.key === "Escape") {
        st.setPendingSource(null);
        st.selectState(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="dock" role="toolbar" aria-label="Ferramentas">
      <div role="group" aria-label="Ferramenta" style={{ display: "flex", gap: 4 }}>
        {TOOLS.map((t) => (
          <DockButton key={t.id} label={t.label} kbd={t.kbd} pressed={tool === t.id} onClick={() => setTool(t.id)}>
            {t.icon}
          </DockButton>
        ))}
      </div>
      <div className="sep" role="separator" />
      <DockButton label="Desfazer" kbd="⌘Z" disabled={!canUndo} onClick={undo}>
        <Undo2 size={18} />
      </DockButton>
      <DockButton label="Refazer" kbd="⇧⌘Z" disabled={!canRedo} onClick={redo}>
        <Redo2 size={18} />
      </DockButton>
      <div className="sep" role="separator" />
      <DockButton label="Mais ações" onClick={() => setOpen((o) => !o)}>
        <MoreHorizontal size={18} />
      </DockButton>
      {open && <MoreMenu onClose={() => setOpen(false)} />}
    </div>
  );
}

function MoreMenu({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [examples, setExamples] = useState<ExampleInfo[] | null>(null);
  const { showToast, load } = useStore.getState();

  useEffect(() => {
    api.examples().then(setExamples, () => setExamples([]));
    const close = (e: Event) => {
      if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as Element).closest?.(".dock"))
        onClose();
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [onClose]);

  const automaton = () => useStore.getState().automaton;
  const act = (fn: () => unknown) => async () => {
    onClose();
    try {
      await fn();
    } catch (err) {
      showToast((err as Error).message, true);
    }
  };

  return (
    <div
      ref={ref}
      className="menu"
      role="menu"
      aria-label="Mais ações"
      style={{ position: "absolute", bottom: "calc(100% + 8px)", right: 0, left: "auto", top: "auto", width: 300 }}
    >
      <div className="menu-label">Exemplos</div>
      {examples === null && <div className="menu-label">Carregando…</div>}
      {examples?.length === 0 && <div className="menu-label">Backend indisponível</div>}
      {examples?.map((ex) => (
        <button
          key={ex.id}
          role="menuitem"
          onClick={act(async () => {
            const res = await api.example(ex.id);
            load(res.automaton);
            useStore.setState({ activeTab: "simulate", simInput: res.sample });
            showToast(`Exemplo carregado: ${ex.name}`);
          })}
        >
          <Shapes size={16} /> {ex.name}
        </button>
      ))}
      <div className="menu-sep" />
      <div className="menu-label">Exportar</div>
      <button role="menuitem" onClick={act(() => download("automato-pilha.svg", automatonToSvg(automaton()), "image/svg+xml"))}>
        <FileImage size={16} /> SVG <span className="hint">automato-pilha.svg</span>
      </button>
      <button role="menuitem" onClick={act(() => downloadPng(automaton()))}>
        <Image size={16} /> PNG <span className="hint">automato-pilha.png</span>
      </button>
      <button
        role="menuitem"
        onClick={act(async () => {
          const data = await api.exportJson(automaton(), "simple");
          download("automato-pilha.json", JSON.stringify(data, null, 2), "application/json");
        })}
      >
        <Braces size={16} /> JSON (formato simples) <span className="hint">.json</span>
      </button>
      <button
        role="menuitem"
        onClick={act(async () => {
          const data = await api.exportJson(automaton(), "full");
          download("automato-pilha-completo.json", JSON.stringify(data, null, 2), "application/json");
        })}
      >
        <FileJson size={16} /> JSON completo <span className="hint">.json</span>
      </button>
      <div className="menu-sep" />
      <button
        role="menuitem"
        onClick={act(async () => {
          const link = shareLink(automaton());
          await navigator.clipboard.writeText(link);
          showToast("Link copiado para a área de transferência");
        })}
      >
        <Link2 size={16} /> Compartilhar link
      </button>
      <button role="menuitem" className="danger" onClick={act(() => useStore.getState().clear())}>
        <Trash2 size={16} /> Limpar
      </button>
    </div>
  );
}
