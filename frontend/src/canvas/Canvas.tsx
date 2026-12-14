import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  useReactFlow,
  type NodeChange,
  type NodeMouseHandler,
} from "@xyflow/react";
import { useCallback, useEffect, useMemo, useState, type MouseEvent } from "react";
import { groupTransitions, STATE_R } from "../geometry";
import { useStore } from "../store";
import { StateNode, type StateNodeType } from "./StateNode";
import { TransitionEdge, type TransitionEdgeType } from "./TransitionEdge";
import { StateContextMenu } from "./StateContextMenu";

const nodeTypes = { state: StateNode };
const edgeTypes = { pda: TransitionEdge };

const HINTS: Record<string, string> = {
  select: "Botão direito num estado: inicial, aceitação, renomear",
  state: "Clique no fundo para criar um estado",
  transition: "Clique no estado de origem e depois no de destino (o mesmo estado cria um laço)",
  delete: "Clique num estado ou num rótulo de transição para apagar",
};

export function Canvas() {
  const automaton = useStore((s) => s.automaton);
  const tool = useStore((s) => s.tool);
  const pendingSource = useStore((s) => s.pendingSource);
  const selectedState = useStore((s) => s.selectedState);
  const sim = useStore((s) => s.sim);
  const analysis = useStore((s) => s.analysis);
  const fitNonce = useStore((s) => s.fitNonce);
  const { screenToFlowPosition, fitView } = useReactFlow();
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null);
  // Enquadra só na abertura (se já houver estados) e após importar/carregar exemplo,
  // nunca ao criar estados à mão (senão o próximo duplo clique "pula").
  const [fitOnMount] = useState(() => useStore.getState().automaton.states.length > 0);
  useEffect(() => {
    if (!fitNonce) return;
    const id = requestAnimationFrame(() => fitView({ padding: 0.35, maxZoom: 1.2, duration: 300 }));
    return () => cancelAnimationFrame(id);
  }, [fitNonce, fitView]);

  const simStep = sim ? sim.result.steps[sim.step] : null;
  const isLastStep = sim ? sim.step === sim.result.steps.length - 1 : false;

  const conflicts = useMemo(
    () => new Set((analysis?.conflicts ?? []).flatMap((c) => c.transitions)),
    [analysis],
  );

  const nodes: StateNodeType[] = useMemo(
    () =>
      automaton.states.map((s) => {
        const active = simStep?.state === s.id;
        return {
          id: s.id,
          type: "state",
          position: { x: s.x - STATE_R, y: s.y - STATE_R },
          width: STATE_R * 2,
          height: STATE_R * 2,
          draggable: tool === "select",
          data: {
            state: s,
            selected: selectedState === s.id,
            pending: pendingSource === s.id,
            active: active && !(isLastStep && sim),
            died: !!(active && isLastStep && sim && !sim.result.accepted),
            acceptedFinal: !!(active && isLastStep && sim?.result.accepted),
          },
        };
      }),
    [automaton.states, tool, selectedState, pendingSource, simStep, isLastStep, sim],
  );

  const edges: TransitionEdgeType[] = useMemo(
    () =>
      groupTransitions(automaton).map((g) => ({
        id: g.id,
        source: g.from,
        target: g.to,
        type: "pda",
        selectable: false,
        data: { group: g, activeTransition: simStep?.transition?.id ?? null, conflicts },
      })),
    [automaton, simStep, conflicts],
  );

  const onNodesChange = useCallback((changes: NodeChange<StateNodeType>[]) => {
    const { moveState } = useStore.getState();
    for (const c of changes) {
      if (c.type === "position" && c.position) moveState(c.id, c.position.x + STATE_R, c.position.y + STATE_R);
    }
  }, []);

  const createAt = (e: MouseEvent) => {
    const p = screenToFlowPosition({ x: e.clientX, y: e.clientY });
    useStore.getState().addState(p.x, p.y);
  };

  const onPaneClick = (e: MouseEvent) => {
    setMenu(null);
    const st = useStore.getState();
    st.selectState(null);
    st.setPendingSource(null);
    if (tool === "state") createAt(e);
  };

  const onDoubleClick = (e: MouseEvent) => {
    if ((e.target as Element).classList?.contains("react-flow__pane")) createAt(e);
  };

  const onNodeClick: NodeMouseHandler<StateNodeType> = (_, node) => {
    const st = useStore.getState();
    setMenu(null);
    if (tool === "delete") return st.removeState(node.id);
    if (tool === "transition") {
      if (!pendingSource) return st.setPendingSource(node.id);
      st.openDraft({ id: null, from: pendingSource, to: node.id, read: "", pop: "", push: "" });
      st.setPendingSource(null);
      return;
    }
    st.selectState(node.id);
  };

  const onNodeContextMenu: NodeMouseHandler<StateNodeType> = (e, node) => {
    e.preventDefault();
    useStore.getState().selectState(node.id);
    setMenu({ id: node.id, x: e.clientX, y: e.clientY });
  };

  const empty = automaton.states.length === 0;

  return (
    <div className={`canvas tool-${tool}`} style={{ position: "absolute", inset: 0 }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onNodeDragStart={() => useStore.getState().checkpoint()}
        onNodeClick={onNodeClick}
        onNodeDoubleClick={(_, n) => tool === "select" && useStore.getState().setRenaming(n.id)}
        onNodeContextMenu={onNodeContextMenu}
        onPaneClick={onPaneClick}
        onDoubleClick={onDoubleClick}
        onPaneContextMenu={(e) => e.preventDefault()}
        onMoveStart={() => setMenu(null)}
        zoomOnDoubleClick={false}
        nodesConnectable={false}
        elementsSelectable={false}
        deleteKeyCode={null}
        minZoom={0.25}
        maxZoom={2.5}
        fitView={fitOnMount}
        fitViewOptions={{ padding: 0.35, maxZoom: 1.2 }}
        proOptions={{ hideAttribution: false }}
        className={`tool-${tool}`}
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1.3} color="var(--canvas-dot)" />
        <Controls showInteractive={false} position="top-left" />
      </ReactFlow>

      {empty && (
        <div className="canvas-hint">
          <p>Dê dois cliques no fundo para criar um estado</p>
        </div>
      )}
      {!empty && <p className="canvas-tip">{pendingSource ? "Agora clique no estado de destino" : HINTS[tool]}</p>}

      {menu && <StateContextMenu {...menu} onClose={() => setMenu(null)} />}
    </div>
  );
}
