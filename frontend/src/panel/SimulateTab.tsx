import { CheckCircle2, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Pause, Play, XCircle } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api";
import { useStore } from "../store";
import { show, type SimStep } from "../types";

function Tape({ input, position }: { input: string; position: number }) {
  return (
    <div className="tape" aria-label="Fita de entrada">
      {[...input].map((c, i) => (
        <span key={i} className={`cell ${i < position ? "read" : ""} ${i === position ? "head" : ""}`}>
          {c}
        </span>
      ))}
      <span className={`cell end ${position >= input.length ? "head" : ""}`} title="Fim da entrada">
        ⊣
      </span>
    </div>
  );
}

function StackView({ stack }: { stack: string[] }) {
  return (
    <div className="stack-viz" aria-label="Pilha">
      <div className="cap">↓ topo</div>
      <div className="well">
        {stack.length === 0 ? (
          <div className="empty">pilha vazia</div>
        ) : (
          stack.map((s, i) => (
            <div key={`${stack.length - i}-${s}`} className={`item ${i === 0 ? "top" : ""}`}>
              {s}
            </div>
          ))
        )}
      </div>
      <div className="size">altura: {stack.length}</div>
    </div>
  );
}

const config = (s: SimStep) => `(${s.stateLabel}, ${s.remaining || "ε"}, ${s.stack.join("") || "ε"})`;

export function SimulateTab() {
  const sim = useStore((s) => s.sim);
  const mode = useStore((s) => s.mode);
  const automaton = useStore((s) => s.automaton);
  const { setSim, setSimStep, setMode, showToast } = useStore.getState();
  const input = useStore((s) => s.simInput);
  const setInput = useStore((s) => s.setSimInput);
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);

  // Reprodução automática
  useEffect(() => {
    if (!playing || !sim) return;
    if (sim.step >= sim.result.steps.length - 1) {
      setPlaying(false);
      return;
    }
    const id = setTimeout(() => setSimStep(sim.step + 1), 750);
    return () => clearTimeout(id);
  }, [playing, sim, setSimStep]);

  const run = async (e?: FormEvent) => {
    e?.preventDefault();
    setLoading(true);
    try {
      const result = await api.simulate(automaton, input.trim(), mode);
      setSim({ result, step: 0 });
      setPlaying(result.steps.length > 1);
    } catch (err) {
      showToast((err as Error).message, true);
    } finally {
      setLoading(false);
    }
  };

  const steps = sim?.result.steps ?? [];
  const current = sim ? steps[sim.step] : null;
  const last = steps.length - 1;
  const atEnd = sim ? sim.step === last : false;
  const branching = sim ? Math.max(0, ...sim.result.activePerStep) : 0;

  return (
    <div>
      <form className="section" onSubmit={run}>
        <h3>Cadeia de entrada</h3>
        <div className="row" style={{ flexWrap: "nowrap" }}>
          <input
            className="input math"
            placeholder="ex.: aabb"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            aria-label="Cadeia de entrada"
          />
          <button className="btn primary" type="submit" disabled={loading || !automaton.states.length}>
            {loading ? "Simulando…" : "Simular"}
          </button>
        </div>
        <p className="muted" style={{ fontSize: 12.5, margin: "6px 0 12px" }}>
          Deixe vazio para testar a cadeia vazia (ε).
        </p>
        <div className="segmented" role="group" aria-label="Critério de aceitação" style={{ marginBottom: 0 }}>
          <button type="button" aria-pressed={mode === "final"} onClick={() => setMode("final")}>
            Aceita por estado final
          </button>
          <button type="button" aria-pressed={mode === "empty"} onClick={() => setMode("empty")}>
            Aceita por pilha vazia
          </button>
        </div>
      </form>

      {sim && current && (
        <>
          <div className={`sim-result ${atEnd ? (sim.result.accepted ? "ok" : "bad") : ""}`} role="status">
            {atEnd ? (
              sim.result.accepted ? (
                <CheckCircle2 color="var(--status-ok)" />
              ) : (
                <XCircle color="var(--canvas-died)" />
              )
            ) : (
              <Play size={20} />
            )}
            <div>
              <strong>
                {atEnd
                  ? sim.result.accepted
                    ? `“${sim.result.input || "ε"}” é aceita`
                    : `“${sim.result.input || "ε"}” é rejeitada`
                  : `Executando “${sim.result.input || "ε"}”…`}
              </strong>
              <p>{atEnd ? sim.result.reason : `Passo ${sim.step} de ${last}`}</p>
            </div>
          </div>

          <div className="player">
            <button className="icon-btn sm" aria-label="Início" onClick={() => setSimStep(0)} disabled={sim.step === 0}>
              <ChevronFirst size={16} />
            </button>
            <button className="icon-btn sm" aria-label="Voltar" onClick={() => setSimStep(sim.step - 1)} disabled={sim.step === 0}>
              <ChevronLeft size={16} />
            </button>
            <button
              className="icon-btn sm"
              aria-label={playing ? "Pausar" : "Reproduzir"}
              onClick={() => {
                if (atEnd) setSimStep(0);
                setPlaying((p) => !p);
              }}
            >
              {playing ? <Pause size={16} /> : <Play size={16} />}
            </button>
            <button className="icon-btn sm" aria-label="Avançar" onClick={() => setSimStep(sim.step + 1)} disabled={atEnd}>
              <ChevronRight size={16} />
            </button>
            <button className="icon-btn sm" aria-label="Fim" onClick={() => setSimStep(last)} disabled={atEnd}>
              <ChevronLast size={16} />
            </button>
            <span className="progress">
              passo {sim.step}/{last}
            </span>
          </div>
          <input
            className="slider"
            type="range"
            min={0}
            max={last}
            value={sim.step}
            onChange={(e) => {
              setPlaying(false);
              setSimStep(Number(e.target.value));
            }}
            aria-label="Passo da simulação"
          />

          <div className="section" style={{ marginTop: 12 }}>
            <h3>Entrada</h3>
            <Tape input={sim.result.input} position={current.position} />
          </div>

          <div className="sim-grid">
            <div className="config-card">
              <div className="k">Estado atual</div>
              <div className="v">{current.stateLabel}</div>
              <div className="k">Transição aplicada</div>
              <div className="v">{current.transition ? current.transition.label : "— (configuração inicial)"}</div>
              <div className="k">Topo da pilha</div>
              <div className="v">{show(current.stack[0] ?? "")}</div>
              <div className="k">Configuração (q, w, γ)</div>
              <div className="v" style={{ fontSize: 15 }}>
                {config(current)}
              </div>
            </div>
            <StackView stack={current.stack} />
          </div>

          <p className="muted" style={{ fontSize: 12, marginTop: 12 }}>
            {sim.result.explored} configurações exploradas
            {branching > 1 && ` · até ${branching} caminhos ativos ao mesmo tempo (não determinismo)`}
            {sim.result.truncated && " · busca limitada (possível laço de ε)"}.
            {!sim.result.accepted && " Mostrando o caminho que mais avançou na entrada."}
          </p>

          <div className="section">
            <h3>Passo a passo</h3>
            <table className="steps-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Transição</th>
                  <th>Configuração</th>
                </tr>
              </thead>
              <tbody>
                {steps.map((s) => (
                  <tr
                    key={s.index}
                    className={s.index === sim.step ? "current" : ""}
                    onClick={() => {
                      setPlaying(false);
                      setSimStep(s.index);
                    }}
                  >
                    <td>{s.index}</td>
                    <td>{s.transition ? s.transition.label : "início"}</td>
                    <td>⊢ {config(s)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
