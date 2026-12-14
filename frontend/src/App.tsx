import { ReactFlowProvider } from "@xyflow/react";
import { useEffect } from "react";
import { api } from "./api";
import { Canvas } from "./canvas/Canvas";
import { Dock } from "./components/Dock";
import { RenameDialog, TransitionDialog } from "./components/Dialogs";
import { StatusPill } from "./components/StatusPill";
import { Panel } from "./panel/Panel";
import { useStore } from "./store";

/** Pede ao backend Python a análise (avisos, determinismo) a cada edição. */
function useAnalysis() {
  const automaton = useStore((s) => s.automaton);
  const mode = useStore((s) => s.mode);
  useEffect(() => {
    let cancelled = false;
    const id = setTimeout(() => {
      api.analyze(automaton, mode).then(
        (a) => !cancelled && useStore.getState().setAnalysis(a, true),
        () => !cancelled && useStore.getState().setAnalysis(null, false),
      );
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [automaton, mode]);
}

export default function App() {
  useAnalysis();
  const toast = useStore((s) => s.toast);

  useEffect(() => {
    // Link compartilhado já foi lido pela store: limpa o hash para não reaplicar.
    if (window.location.hash.startsWith("#a=")) history.replaceState(null, "", window.location.pathname);
  }, []);

  return (
    <ReactFlowProvider>
      <div className="app">
        <main className="workspace">
          <Canvas />
          <StatusPill />
          <Dock />
          {toast && (
            <div className={`toast ${toast.error ? "error" : ""}`} role="status">
              {toast.text}
            </div>
          )}
        </main>
        <Panel />
      </div>
      <TransitionDialog />
      <RenameDialog />
    </ReactFlowProvider>
  );
}
