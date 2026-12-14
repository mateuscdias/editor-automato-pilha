import { Handle, Position, type Node, type NodeProps } from "@xyflow/react";
import { memo } from "react";
import type { PdaState } from "../types";

export type StateNodeData = {
  state: PdaState;
  selected: boolean;
  pending: boolean;
  active: boolean;
  died: boolean;
  acceptedFinal: boolean;
};

export type StateNodeType = Node<StateNodeData, "state">;

function StateNodeImpl({ data }: NodeProps<StateNodeType>) {
  const { state } = data;
  const cls = [
    "state-node",
    state.isAccepting && "accepting",
    data.selected && "selected",
    data.pending && "pending",
    data.active && "active",
    data.died && "died",
    data.acceptedFinal && "accepted-final",
  ]
    .filter(Boolean)
    .join(" ");

  const flags = [state.isInitial && "inicial", state.isAccepting && "aceitação"].filter(Boolean).join(", ");

  return (
    <div className={cls} role="button" aria-label={`Estado ${state.label}${flags ? `, ${flags}` : ""}`}>
      {state.isInitial && (
        <svg className="initial-arrow" viewBox="0 0 48 12" aria-hidden>
          <path d="M0,6 L40,6" stroke="var(--canvas-ink)" strokeWidth="1.6" />
          <path d="M48,6 L38,1.8 L38,10.2 Z" fill="var(--canvas-ink)" />
        </svg>
      )}
      <span>{state.label}</span>
      {/* Alças invisíveis: as arestas são desenhadas pela geometria própria */}
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
    </div>
  );
}

export const StateNode = memo(StateNodeImpl);
