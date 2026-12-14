import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useStore } from "../store";
import { show, type PdaTransition } from "../types";

const clean = (v: string) => v.replace(/ε|λ|\s/g, "");

/** Campo editável inline (salva ao sair do campo ou com Enter). */
function Cell({ value, max, onSave, label }: { value: string; max?: number; onSave: (v: string) => void; label: string }) {
  const [v, setV] = useState(show(value));
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setV(show(value));
  }
  const commit = () => {
    const c = clean(v);
    if (max && c.length > max) {
      setV(show(value));
      useStore.getState().showToast(`Use no máximo ${max} símbolo (vazio = ε).`, true);
      return;
    }
    if (c !== value) onSave(c);
    else setV(show(value));
  };
  return (
    <input
      aria-label={label}
      className="input math"
      style={{ width: "100%", minWidth: 36 }}
      value={v}
      onFocus={(e) => e.target.value === "ε" && setV("")}
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
    />
  );
}

export function DeltaTab() {
  const a = useStore((s) => s.automaton);
  const analysis = useStore((s) => s.analysis);
  const activeId = useStore((s) => (s.sim ? s.sim.result.steps[s.sim.step]?.transition?.id : null));
  const { saveTransition, removeTransition, openDraft } = useStore.getState();
  const conflicts = new Set((analysis?.conflicts ?? []).flatMap((c) => c.transitions));

  const update = (t: PdaTransition, patch: Partial<PdaTransition>) => saveTransition({ ...t, ...patch, id: t.id });

  const addNew = () => {
    if (!a.states.length) return useStore.getState().showToast("Crie um estado primeiro.", true);
    const from = a.states.find((s) => s.isInitial) ?? a.states[0];
    openDraft({ id: null, from: from.id, to: from.id, read: "", pop: "", push: "" });
  };

  const stateSelect = (t: PdaTransition, key: "from" | "to") => (
    <select
      aria-label={key === "from" ? "Origem" : "Destino"}
      className="select math"
      value={t[key]}
      onChange={(e) => update(t, { [key]: e.target.value })}
    >
      {a.states.map((s) => (
        <option key={s.id} value={s.id}>
          {s.label}
        </option>
      ))}
    </select>
  );

  return (
    <div>
      <div className="section">
        <h3>
          Tabela de transições <span className="math">δ(q, a, X) ∋ (p, γ)</span>
        </h3>
        <p className="muted" style={{ fontSize: 12.5, marginTop: 0 }}>
          Edite direto na tabela. Campo vazio = <span className="math">ε</span>. Em “Empilha”, o primeiro símbolo fica no
          topo da pilha.
        </p>
        {a.transitions.length === 0 ? (
          <p className="muted" style={{ fontSize: 13 }}>
            Nenhuma transição ainda.
          </p>
        ) : (
          <table className="delta">
            <thead>
              <tr>
                <th>De</th>
                <th>Lê</th>
                <th>Desemp.</th>
                <th>Empilha</th>
                <th>Para</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {a.transitions.map((t) => (
                <tr key={t.id} className={t.id === activeId ? "active" : conflicts.has(t.id) ? "conflict" : ""}>
                  <td>{stateSelect(t, "from")}</td>
                  <td>
                    <Cell label="Símbolo lido" value={t.read} max={1} onSave={(read) => update(t, { read })} />
                  </td>
                  <td>
                    <Cell label="Desempilha" value={t.pop} max={1} onSave={(pop) => update(t, { pop })} />
                  </td>
                  <td>
                    <Cell label="Empilha" value={t.push} onSave={(push) => update(t, { push })} />
                  </td>
                  <td>{stateSelect(t, "to")}</td>
                  <td className="actions">
                    <div>
                    <button className="icon-btn sm" aria-label="Editar" onClick={() => openDraft({ ...t })}>
                      <Pencil size={14} />
                    </button>
                    <button className="icon-btn sm" aria-label="Apagar" onClick={() => removeTransition(t.id)}>
                      <Trash2 size={14} />
                    </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn" onClick={addNew}>
            <Plus size={16} /> Nova transição
          </button>
        </div>
      </div>
    </div>
  );
}
