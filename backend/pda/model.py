"""Modelo de dados do Autômato de Pilha (AP / PDA).

Convenções
----------
* Símbolos de entrada e de pilha têm exatamente um caractere.
* ε (cadeia vazia) é representado internamente por ``""``. Na importação
  também aceitamos ``"ε"``, ``"eps"``, ``"λ"``, ``"&"`` e ``null``.
* A pilha é uma string cujo primeiro caractere é o TOPO.
  ``push = "AZ"`` significa: empilhe ``Z`` e depois ``A`` (``A`` fica no topo).
"""

from __future__ import annotations

from dataclasses import dataclass, field, asdict
from typing import Optional

EPSILON = ""
EPSILON_ALIASES = {"", "ε", "eps", "epsilon", "λ", "lambda", "&"}
EPSILON_DISPLAY = "ε"


def normalize_symbol(value: Optional[str]) -> str:
    """Converte qualquer representação de ε para ``""`` e remove espaços."""
    if value is None:
        return EPSILON
    text = str(value).strip()
    if text.lower() in EPSILON_ALIASES or text in EPSILON_ALIASES:
        return EPSILON
    return text


def normalize_string(value: Optional[str]) -> str:
    """Normaliza a cadeia a empilhar: ε vira ``""`` e ε intercalado é removido."""
    text = normalize_symbol(value)
    for alias in ("ε", "λ"):
        text = text.replace(alias, "")
    return text.replace(" ", "").replace(",", "")


def show(symbol: str) -> str:
    return symbol if symbol else EPSILON_DISPLAY


@dataclass
class State:
    id: str
    label: str
    x: float = 0.0
    y: float = 0.0
    isInitial: bool = False
    isAccepting: bool = False


@dataclass
class Transition:
    id: str
    source: str  # id do estado de origem
    target: str  # id do estado de destino
    read: str = EPSILON  # símbolo lido da entrada (ou ε)
    pop: str = EPSILON  # símbolo desempilhado (ou ε)
    push: str = EPSILON  # cadeia empilhada, topo primeiro (ou ε)

    @property
    def label(self) -> str:
        return f"{show(self.read)}, {show(self.pop)} → {show(self.push)}"

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "from": self.source,
            "to": self.target,
            "read": self.read,
            "pop": self.pop,
            "push": self.push,
        }


@dataclass
class PDA:
    states: list[State] = field(default_factory=list)
    transitions: list[Transition] = field(default_factory=list)
    initialStack: str = "Z"

    # ------------------------------------------------------------------ lookup
    def state(self, state_id: str) -> Optional[State]:
        return next((s for s in self.states if s.id == state_id), None)

    def label_of(self, state_id: str) -> str:
        st = self.state(state_id)
        return st.label if st else state_id

    @property
    def initial(self) -> Optional[State]:
        return next((s for s in self.states if s.isInitial), None)

    @property
    def accepting(self) -> list[State]:
        return [s for s in self.states if s.isAccepting]

    def outgoing(self, state_id: str) -> list[Transition]:
        return [t for t in self.transitions if t.source == state_id]

    @property
    def input_alphabet(self) -> list[str]:
        return sorted({t.read for t in self.transitions if t.read})

    @property
    def stack_alphabet(self) -> list[str]:
        symbols = set(self.initialStack)
        for t in self.transitions:
            symbols.update(t.pop)
            symbols.update(t.push)
        return sorted(symbols)

    # --------------------------------------------------------------- (de)serial
    def to_dict(self) -> dict:
        return {
            "initialStack": self.initialStack,
            "states": [asdict(s) for s in self.states],
            "transitions": [t.to_dict() for t in self.transitions],
        }

    @classmethod
    def from_dict(cls, data: dict) -> "PDA":
        """Lê o formato interno (o mesmo usado pelo front-end)."""
        states = [
            State(
                id=str(s["id"]),
                label=str(s.get("label", s["id"])),
                x=float(s.get("x", 0) or 0),
                y=float(s.get("y", 0) or 0),
                isInitial=bool(s.get("isInitial", False)),
                isAccepting=bool(s.get("isAccepting", False)),
            )
            for s in data.get("states", [])
        ]
        transitions = [
            Transition(
                id=str(t.get("id", f"t{i}")),
                source=str(t["from"]),
                target=str(t["to"]),
                read=normalize_symbol(t.get("read")),
                pop=normalize_symbol(t.get("pop")),
                push=normalize_string(t.get("push")),
            )
            for i, t in enumerate(data.get("transitions", []))
        ]
        stack = normalize_symbol(data.get("initialStack", "Z"))
        return cls(states=states, transitions=transitions, initialStack=stack)
