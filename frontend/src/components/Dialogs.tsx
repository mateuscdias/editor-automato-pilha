import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useStore, type TransitionDraft } from "../store";
import { show, transitionLabel } from "../types";

function Modal({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  return (
    <div className="overlay" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog" role="dialog" aria-modal="true">
        {children}
      </div>
    </div>
  );
}

/** Converte qualquer grafia de ε em "" e remove espaços. */
const clean = (v: string) => v.replace(/ε|λ|\s/g, "").replace(/^(eps|epsilon|&)$/i, "");

export function TransitionDialog() {
  const draft = useStore((s) => s.draft);
  if (!draft) return null;
  return <TransitionForm key={draft.id ?? `${draft.from}-${draft.to}`} draft={draft} />;
}

function TransitionForm({ draft }: { draft: TransitionDraft }) {
  const states = useStore((s) => s.automaton.states);
  const initialStack = useStore((s) => s.automaton.initialStack);
  const { openDraft, saveTransition, removeTransition } = useStore.getState();
  const [form, setForm] = useState(draft);
  const [error, setError] = useState<string | null>(null);
  const firstRef = useRef<HTMLInputElement>(null);
  useEffect(() => firstRef.current?.focus(), []);

  const close = () => openDraft(null);
  const value = { ...form, read: clean(form.read), pop: clean(form.pop), push: clean(form.push) };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (value.read.length > 1) return setError("Leia no máximo um símbolo da entrada (vazio = ε).");
    if (value.pop.length > 1) return setError("Desempilhe no máximo um símbolo (vazio = ε).");
    saveTransition(value);
    close();
  };

  const set = (k: keyof TransitionDraft) => (e: { target: { value: string } }) => {
    setError(null);
    setForm({ ...form, [k]: e.target.value });
  };

  return (
    <Modal onClose={close}>
      <form onSubmit={submit}>
        <h2>{draft.id ? "Editar transição" : "Nova transição"}</h2>
        <p className="sub">
          Deixe um campo vazio para <span className="math">ε</span>. Em “Empilha”, o primeiro símbolo fica no topo
          (ex.: <span className="math">A{initialStack}</span> empilha <span className="math">{initialStack}</span> e depois{" "}
          <span className="math">A</span>).
        </p>

        <div className="fields" style={{ gridTemplateColumns: "1fr 1fr", marginBottom: 10 }}>
          <div className="field">
            <label htmlFor="t-from">De</label>
            <select id="t-from" className="select" value={form.from} onChange={set("from")}>
              {states.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="t-to">Para</label>
            <select id="t-to" className="select" value={form.to} onChange={set("to")}>
              {states.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="fields">
          <div className="field">
            <label htmlFor="t-read">Lê (entrada)</label>
            <input id="t-read" ref={firstRef} className="input math" placeholder="ε" value={form.read} onChange={set("read")} maxLength={3} autoComplete="off" />
          </div>
          <div className="field">
            <label htmlFor="t-pop">Desempilha</label>
            <input id="t-pop" className="input math" placeholder="ε" value={form.pop} onChange={set("pop")} maxLength={3} autoComplete="off" />
          </div>
          <div className="field">
            <label htmlFor="t-push">Empilha</label>
            <input id="t-push" className="input math" placeholder="ε" value={form.push} onChange={set("push")} autoComplete="off" />
          </div>
        </div>

        <div className="preview">
          {states.find((s) => s.id === value.from)?.label} —{" "}
          <span>{transitionLabel(value)}</span> → {states.find((s) => s.id === value.to)?.label}
        </div>
        <p className="sub" style={{ margin: "8px 0 0", textAlign: "center" }}>
          δ({states.find((s) => s.id === value.from)?.label}, {show(value.read)}, {show(value.pop)}) ∋ (
          {states.find((s) => s.id === value.to)?.label}, {show(value.push)})
        </p>
        {error && <p className="error-text">{error}</p>}

        <div className="actions">
          {draft.id && (
            <button
              type="button"
              className="btn danger left"
              onClick={() => {
                removeTransition(draft.id!);
                close();
              }}
            >
              Apagar
            </button>
          )}
          <button type="button" className="btn" onClick={close}>
            Cancelar
          </button>
          <button type="submit" className="btn primary">
            {draft.id ? "Salvar" : "Adicionar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function RenameDialog() {
  const id = useStore((s) => s.renaming);
  const state = useStore((s) => s.automaton.states.find((st) => st.id === s.renaming));
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    setValue(state?.label ?? "");
    setError(null);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!id || !state) return null;
  const close = () => useStore.getState().setRenaming(null);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const err = useStore.getState().renameState(id, value);
    if (err) setError(err);
    else close();
  };

  return (
    <Modal onClose={close}>
      <form onSubmit={submit}>
        <h2>Renomear estado</h2>
        <p className="sub">Escolha um nome único, como q0, q1, inicio…</p>
        <input className={`input math ${error ? "error" : ""}`} autoFocus value={value} onChange={(e) => setValue(e.target.value)} />
        {error && <p className="error-text">{error}</p>}
        <div className="actions">
          <button type="button" className="btn" onClick={close}>
            Cancelar
          </button>
          <button type="submit" className="btn primary">
            Renomear
          </button>
        </div>
      </form>
    </Modal>
  );
}
