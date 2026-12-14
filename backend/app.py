"""API HTTP (FastAPI) do Editor de Autômatos de Pilha.

Rodar localmente::

    pip install -r requirements.txt
    uvicorn backend.app:app --reload --port 8000

Na Vercel o mesmo ``app`` é servido por ``api/index.py``.
"""

from __future__ import annotations

from typing import Any, Literal, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field

from .pda import PDA, ImportError_, analyze, export_full, export_simple, import_any, simulate
from .pda.examples import EXAMPLES

app = FastAPI(
    title="Editor de Autômatos de Pilha — API",
    version="1.0.0",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ------------------------------------------------------------------- schemas
class StateIn(BaseModel):
    id: str
    label: str
    x: float = 0
    y: float = 0
    isInitial: bool = False
    isAccepting: bool = False


class TransitionIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    from_: str = Field(alias="from")
    to: str
    read: Optional[str] = ""
    pop: Optional[str] = ""
    push: Optional[str] = ""


class AutomatonIn(BaseModel):
    states: list[StateIn] = []
    transitions: list[TransitionIn] = []
    initialStack: str = "Z"

    def to_pda(self) -> PDA:
        return PDA.from_dict(self.model_dump(by_alias=True))


Mode = Literal["final", "empty"]


class SimulateIn(BaseModel):
    automaton: AutomatonIn
    input: str = ""
    mode: Mode = "final"
    maxConfigs: int = Field(default=50_000, ge=1, le=200_000)


class AnalyzeIn(BaseModel):
    automaton: AutomatonIn
    mode: Mode = "final"


class ImportIn(BaseModel):
    data: Any


class ExportIn(BaseModel):
    automaton: AutomatonIn
    format: Literal["simple", "full"] = "simple"


# ----------------------------------------------------------------- endpoints
@app.get("/api/health")
def health() -> dict:
    return {"ok": True}


@app.post("/api/simulate")
def simulate_endpoint(body: SimulateIn) -> dict:
    word = body.input.replace("ε", "")
    return simulate(body.automaton.to_pda(), word, body.mode, max_configs=body.maxConfigs)


@app.post("/api/analyze")
def analyze_endpoint(body: AnalyzeIn) -> dict:
    return analyze(body.automaton.to_pda(), body.mode)


@app.post("/api/import")
def import_endpoint(body: ImportIn) -> dict:
    try:
        pda = import_any(body.data)
    except (ImportError_, KeyError, TypeError, ValueError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return {"automaton": pda.to_dict()}


@app.post("/api/export")
def export_endpoint(body: ExportIn) -> dict:
    pda = body.automaton.to_pda()
    return export_full(pda) if body.format == "full" else export_simple(pda)


@app.get("/api/examples")
def list_examples() -> list[dict]:
    return [{"id": key, "name": ex["name"], "sample": ex["sample"]} for key, ex in EXAMPLES.items()]


@app.get("/api/examples/{example_id}")
def get_example(example_id: str) -> dict:
    ex = EXAMPLES.get(example_id)
    if ex is None:
        raise HTTPException(status_code=404, detail="Exemplo não encontrado.")
    return {"automaton": import_any(ex["automaton"]).to_dict(), "sample": ex["sample"]}
