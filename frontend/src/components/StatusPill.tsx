import { AlertTriangle, XCircle } from "lucide-react";
import { useState } from "react";
import { useStore } from "../store";

export function StatusPill() {
  const analysis = useStore((s) => s.analysis);
  const online = useStore((s) => s.backendOnline);
  const empty = useStore((s) => s.automaton.states.length === 0);
  const [open, setOpen] = useState(false);

  if (empty) {
    return (
      <div className="status-pill" role="status" style={{ cursor: "default" }}>
        <span className="dot" /> Vazio — dê dois cliques para criar um estado
        <span className="count none" />
      </div>
    );
  }

  if (online === false) {
    return (
      <div className="status-pill" role="status">
        <span className="dot off" /> Backend offline
        <span className="count none" />
      </div>
    );
  }

  const issues = (analysis?.errors.length ?? 0) + (analysis?.warnings.length ?? 0);
  const deterministic = analysis?.deterministic ?? true;

  return (
    <>
      <button className="status-pill" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span className={`dot ${analysis?.errors.length ? "off" : issues ? "warn" : ""}`} />
        {deterministic ? <span className="ok">APD ✓</span> : <span className="nd">APN</span>}
        <span className={`count ${issues ? "" : "none"}`}>
          <AlertTriangle size={12} aria-hidden /> {issues}
          <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden" }}>avisos</span>
        </span>
      </button>
      {open && (
        <div className="status-popover" onClick={() => setOpen(false)}>
          <p style={{ margin: "0 0 8px", fontSize: 13 }}>
            {deterministic
              ? "Autômato de pilha determinístico (APD): no máximo uma transição aplicável em cada configuração."
              : "Autômato de pilha não determinístico (APN): há transições concorrentes (destacadas em laranja). A simulação explora todos os caminhos."}
          </p>
          {issues === 0 ? (
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Nenhum aviso.
            </p>
          ) : (
            <ul className="warnings">
              {analysis?.errors.map((w) => (
                <li key={w} className="err">
                  <XCircle size={14} /> {w}
                </li>
              ))}
              {analysis?.warnings.map((w) => (
                <li key={w}>
                  <AlertTriangle size={14} /> {w}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
