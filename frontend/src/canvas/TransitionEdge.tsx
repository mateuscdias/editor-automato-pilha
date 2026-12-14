import { EdgeLabelRenderer, type Edge, type EdgeProps } from "@xyflow/react";
import { memo } from "react";
import { edgeGeometry, type EdgeGroup } from "../geometry";
import { useStore } from "../store";
import { transitionLabel, type PdaTransition } from "../types";

export type TransitionEdgeData = {
  group: EdgeGroup;
  activeTransition: string | null;
  conflicts: Set<string>;
};

export type TransitionEdgeType = Edge<TransitionEdgeData, "pda">;

function TransitionEdgeImpl({ data }: EdgeProps<TransitionEdgeType>) {
  const group = data!.group;
  const from = useStore((s) => s.automaton.states.find((st) => st.id === group.from));
  const to = useStore((s) => s.automaton.states.find((st) => st.id === group.to));
  const tool = useStore((s) => s.tool);
  const openDraft = useStore((s) => s.openDraft);
  const removeTransition = useStore((s) => s.removeTransition);
  if (!from || !to) return null;

  const g = edgeGeometry(from, to, from.id === to.id, group.hasReverse, group.transitions.length);
  const isActive = group.transitions.some((t) => t.id === data!.activeTransition);
  const hasConflict = group.transitions.some((t) => data!.conflicts.has(t.id));
  const pathCls = ["edge-path", isActive && "active", !isActive && hasConflict && "conflict"].filter(Boolean).join(" ");
  const fill = isActive ? "var(--canvas-firing)" : hasConflict ? "var(--canvas-conflict)" : "var(--canvas-edge)";

  const onLabel = (t: PdaTransition) => {
    if (tool === "delete") removeTransition(t.id);
    else openDraft({ ...t, id: t.id });
  };

  return (
    <>
      <path d={g.path} className={pathCls} />
      <path d={g.arrow} fill={fill} />
      <EdgeLabelRenderer>
        <div
          className="edge-label nodrag nopan"
          style={{
            transform: `translate(${g.align === "right" ? "-100%" : "-50%"}, -50%) translate(${g.labelX}px, ${g.labelY}px)`,
            alignItems: g.align === "right" ? "flex-end" : "center",
          }}
        >
          {group.transitions.map((t) => (
            <button
              key={t.id}
              type="button"
              className={[t.id === data!.activeTransition && "active", data!.conflicts.has(t.id) && "conflict"]
                .filter(Boolean)
                .join(" ")}
              title={tool === "delete" ? "Apagar transição" : "Editar transição"}
              onClick={(e) => {
                e.stopPropagation();
                onLabel(t);
              }}
            >
              {transitionLabel(t)}
            </button>
          ))}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

export const TransitionEdge = memo(TransitionEdgeImpl);
