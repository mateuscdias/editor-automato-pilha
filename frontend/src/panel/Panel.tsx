import { useStore } from "../store";
import { DefinitionTab } from "./DefinitionTab";
import { DeltaTab } from "./DeltaTab";
import { JsonTab } from "./JsonTab";
import { SimulateTab } from "./SimulateTab";

const TABS = [
  { id: "definition", label: "Definição" },
  { id: "delta", label: "Tabela δ" },
  { id: "json", label: "JSON" },
  { id: "simulate", label: "Simular" },
] as const;

export function Panel() {
  const active = useStore((s) => s.activeTab);
  const setActive = useStore((s) => s.setActiveTab);
  return (
    <aside className="panel" aria-label="Painel do autômato">
      <div className="tabs">
        <div className="tablist" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={active === t.id}
              aria-controls={`panel-${t.id}`}
              onClick={() => setActive(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div className="tabpanel" role="tabpanel" id={`panel-${active}`} aria-labelledby={`tab-${active}`}>
        {active === "definition" && <DefinitionTab />}
        {active === "delta" && <DeltaTab />}
        {active === "json" && <JsonTab />}
        {active === "simulate" && <SimulateTab />}
      </div>
    </aside>
  );
}
