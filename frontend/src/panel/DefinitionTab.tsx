import { AlertTriangle, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { useStore } from "../store";
import { show } from "../types";

const set = (items: string[]) => (items.length ? `{ ${items.join(", ")} }` : "∅");

export function DefinitionTab() {
  const a = useStore((s) => s.automaton);
  const analysis = useStore((s) => s.analysis);
  const mode = useStore((s) => s.mode);
  const [stack, setStack] = useState(a.initialStack);
  useEffect(() => setStack(a.initialStack), [a.initialStack]);

  const label = (id: string) => a.states.find((s) => s.id === id)?.label ?? "?";
  const initial = a.states.find((s) => s.isInitial);
  const accepting = a.states.filter((s) => s.isAccepting).map((s) => s.label);
  const sigma = analysis?.inputAlphabet ?? [...new Set(a.transitions.map((t) => t.read).filter(Boolean))].sort();
  const gamma = analysis?.stackAlphabet ?? [];
  const conflicts = new Set((analysis?.conflicts ?? []).flatMap((c) => c.transitions));

  return (
    <div>
      <div className="section">
        <p className="tuple">M = (Q, Σ, Γ, δ, q₀, Z₀, F)</p>
        <p className="kind">
          Autômato de pilha {analysis?.deterministic === false ? "não determinístico (APN)" : "determinístico (APD)"} ·
          aceitação por {mode === "final" ? "estado final" : "pilha vazia"}
        </p>
        <div className="chips">
          <span className="chip">
            <span className="math">|Q|</span> <b>{a.states.length}</b>
          </span>
          <span className="chip">
            <span className="math">|Σ|</span> <b>{sigma.length}</b>
          </span>
          <span className="chip">
            <span className="math">|Γ|</span> <b>{gamma.length}</b>
          </span>
          <span className="chip">
            <span className="math">|δ|</span> <b>{a.transitions.length}</b>
          </span>
          {analysis?.deterministic === false && <span className="chip nd">{conflicts.size} transições em conflito</span>}
        </div>
      </div>

      <dl className="sets">
        <dt>Q</dt>
        <dd>= {set(a.states.map((s) => s.label))}</dd>
        <dt>Σ</dt>
        <dd>= {set(sigma)}</dd>
        <dt>Γ</dt>
        <dd>= {set(gamma)}</dd>
        <dt>q₀</dt>
        <dd>= {initial?.label ?? "—"}</dd>
        <dt>Z₀</dt>
        <dd style={{ display: "flex", alignItems: "center", gap: 8 }}>
          =
          <input
            aria-label="Símbolo inicial da pilha"
            className="input math"
            style={{ width: 56, padding: "2px 8px" }}
            value={stack}
            maxLength={1}
            onChange={(e) => setStack(e.target.value.trim())}
            onBlur={() => (stack ? useStore.getState().setInitialStack(stack) : setStack(a.initialStack))}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          />
          <span className="muted" style={{ fontFamily: "Inter Variable", fontStyle: "normal", fontSize: 12 }}>
            símbolo inicial da pilha
          </span>
        </dd>
        <dt>F</dt>
        <dd>= {set(accepting)}</dd>
      </dl>

      <div className="section">
        <h3>
          Função de transição <span className="math">δ : Q × Σε × Γε → P(Q × Γ*)</span>
        </h3>
        {a.transitions.length === 0 ? (
          <p className="muted" style={{ fontSize: 13 }}>
            Nenhuma transição ainda.
          </p>
        ) : (
          <ul className="delta-list">
            {a.transitions.map((t) => (
              <li key={t.id} className={conflicts.has(t.id) ? "conflict" : ""}>
                δ({label(t.from)}, {show(t.read)}, {show(t.pop)}) ∋ ({label(t.to)}, {show(t.push)})
              </li>
            ))}
          </ul>
        )}
      </div>

      {analysis && (analysis.errors.length > 0 || analysis.warnings.length > 0) && (
        <div className="section">
          <h3>Avisos</h3>
          <ul className="warnings">
            {analysis.errors.map((w) => (
              <li key={w} className="err">
                <XCircle size={14} /> {w}
              </li>
            ))}
            {analysis.warnings.map((w) => (
              <li key={w}>
                <AlertTriangle size={14} /> {w}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
