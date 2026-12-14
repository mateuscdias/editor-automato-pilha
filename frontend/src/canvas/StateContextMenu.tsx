import { ArrowRightToLine, CircleDot, Pencil, Repeat, Trash2, ArrowRight } from "lucide-react";
import { useEffect, useRef } from "react";
import { useStore } from "../store";

interface Props {
  id: string;
  x: number;
  y: number;
  onClose: () => void;
}

export function StateContextMenu({ id, x, y, onClose }: Props) {
  const state = useStore((s) => s.automaton.states.find((st) => st.id === id));
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: Event) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [onClose]);

  if (!state) return null;
  const st = useStore.getState();
  const run = (fn: () => void) => () => {
    fn();
    onClose();
  };

  return (
    <div
      ref={ref}
      className="menu"
      role="menu"
      style={{ left: Math.min(x, window.innerWidth - 240), top: Math.min(y, window.innerHeight - 260) }}
    >
      <div className="menu-label">
        Estado <span className="math">{state.label}</span>
      </div>
      <button role="menuitem" onClick={run(() => st.setInitial(id))}>
        <ArrowRightToLine size={16} /> {state.isInitial ? "Remover inicial" : "Tornar inicial"}
      </button>
      <button role="menuitem" onClick={run(() => st.toggleAccepting(id))}>
        <CircleDot size={16} /> {state.isAccepting ? "Remover aceitação" : "Tornar de aceitação"}
      </button>
      <button role="menuitem" onClick={run(() => st.setRenaming(id))}>
        <Pencil size={16} /> Renomear
      </button>
      <div className="menu-sep" />
      <button
        role="menuitem"
        onClick={run(() => {
          st.setTool("transition");
          st.setPendingSource(id);
        })}
      >
        <ArrowRight size={16} /> Nova transição a partir daqui
      </button>
      <button
        role="menuitem"
        onClick={run(() => st.openDraft({ id: null, from: id, to: id, read: "", pop: "", push: "" }))}
      >
        <Repeat size={16} /> Adicionar laço
      </button>
      <div className="menu-sep" />
      <button role="menuitem" className="danger" onClick={run(() => st.removeState(id))}>
        <Trash2 size={16} /> Apagar estado
      </button>
    </div>
  );
}
