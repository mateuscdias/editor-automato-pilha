import { Copy, Download, FileUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { download } from "../export";
import { useStore } from "../store";

const PLACEHOLDER = `{"q0": {"a,Z/AZ": "q1"}, "q1": {"a,A/AA": "q1", "b,A/ε": "q2"}, "q2": {"b,A/ε": "q2", "ε,Z/Z": "q3"}, "q3": {}, "$accepting": ["q3"]}`;

export function JsonTab() {
  const automaton = useStore((s) => s.automaton);
  const { showToast, load } = useStore.getState();
  const [format, setFormat] = useState<"simple" | "full">("simple");
  const [text, setText] = useState("");
  const [importText, setImportText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    const id = setTimeout(() => {
      api.exportJson(automaton, format).then(
        (data) => !cancelled && setText(JSON.stringify(data, null, 2)),
        (err) => !cancelled && setText(`// ${err.message}`),
      );
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [automaton, format]);

  const doImport = async (raw: string) => {
    setError(null);
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      return setError(`JSON inválido: ${(e as Error).message}`);
    }
    try {
      const res = await api.importJson(data);
      load(res.automaton);
      setImportText("");
      showToast("Autômato importado");
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div>
      <div className="segmented" role="group" aria-label="Formato do JSON">
        <button aria-pressed={format === "simple"} onClick={() => setFormat("simple")}>
          Formato simples
        </button>
        <button aria-pressed={format === "full"} onClick={() => setFormat("full")}>
          Formato completo
        </button>
      </div>
      <p className="muted" style={{ fontSize: 12.5, marginTop: 0 }}>
        {format === "simple"
          ? "Rótulos dos estados, alfabetos e transições — ideal para outros programas (ex.: um simulador)."
          : "Inclui ids e posições no canvas — reabre o desenho exatamente como está."}
      </p>
      <pre className="json">{text}</pre>
      <div className="row">
        <button
          className="btn"
          onClick={() => navigator.clipboard.writeText(text).then(() => showToast("JSON copiado"))}
        >
          <Copy size={15} /> Copiar
        </button>
        <button
          className="btn"
          onClick={() =>
            download(
              format === "simple" ? "automato-pilha.json" : "automato-pilha-completo.json",
              text,
              "application/json",
            )
          }
        >
          <Download size={15} /> Baixar .json
        </button>
      </div>

      <hr className="div" />

      <div className="section">
        <h3>Importar</h3>
        <textarea
          aria-label="JSON para importar"
          className="textarea"
          placeholder={PLACEHOLDER}
          value={importText}
          onChange={(e) => {
            setImportText(e.target.value);
            setError(null);
          }}
        />
        {error && <p className="error-text">{error}</p>}
        <div className="row" style={{ marginTop: 8 }}>
          <button className="btn primary" disabled={!importText.trim()} onClick={() => doImport(importText)}>
            Carregar
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            <FileUp size={15} /> Abrir arquivo .json
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) await doImport(await file.text());
            }}
          />
        </div>
        <details style={{ marginTop: 14, fontSize: 12.5 }}>
          <summary className="muted" style={{ cursor: "pointer" }}>
            Formatos aceitos
          </summary>
          <ul style={{ paddingLeft: 18, lineHeight: 1.6 }}>
            <li>
              <b>Simples:</b> <code>{`{states, initial, accepting, initialStack, transitions: [{from, read, pop, push, to}]}`}</code>
            </li>
            <li>
              <b>Completo:</b> <code>{`{format: "automato-pilha/v1", automaton: {...}}`}</code>
            </li>
            <li>
              <b>Compacto:</b> <code>{`{"q0": {"a,Z/AZ": "q1"}, "$accepting": ["q1"]}`}</code> — o primeiro estado é o
              inicial.
            </li>
            <li>
              ε pode ser escrito como <code>""</code>, <code>ε</code>, <code>eps</code> ou <code>&amp;</code>.
            </li>
          </ul>
        </details>
      </div>
    </div>
  );
}
