"""Importação e exportação do AP em JSON.

Formatos aceitos na importação
------------------------------
1. **Formato completo** (o que o editor salva, com posições)::

    {"format": "automato-pilha/v1",
     "automaton": {"initialStack": "Z",
                   "states": [{"id", "label", "x", "y", "isInitial", "isAccepting"}],
                   "transitions": [{"id", "from", "to", "read", "pop", "push"}]}}

2. **Formato simples** (ideal para outros programas, ex.: um simulador)::

    {"states": ["q0", "q1"], "initial": "q0", "accepting": ["q1"],
     "initialStack": "Z",
     "transitions": [{"from": "q0", "read": "a", "pop": "Z", "push": "AZ", "to": "q0"}]}

3. **Formato compacto por estado** (no espírito do "formato do professor"
   do editor de AFD)::

    {"q0": {"a,Z/AZ": "q0", "ε,Z/Z": "q1"}, "q1": {}}

   O primeiro estado é o inicial. Um valor pode ser uma lista de destinos.
   Para marcar aceitação use a chave opcional ``"$accepting": ["q1"]``.
"""

from __future__ import annotations

import math
import re
import uuid
from typing import Any

from .model import PDA, State, Transition, normalize_string, normalize_symbol

FULL_FORMAT = "automato-pilha/v1"


class ImportError_(ValueError):
    """Erro de importação com mensagem amigável."""


def _new_id() -> str:
    return str(uuid.uuid4())


def _circle_layout(pda: PDA) -> None:
    """Posiciona estados num círculo quando o JSON não traz coordenadas."""
    n = len(pda.states)
    if n == 0:
        return
    if all(s.x == 0 and s.y == 0 for s in pda.states):
        if n == 1:
            pda.states[0].x, pda.states[0].y = 300, 300
            return
        radius = max(160, 60 * n / math.pi)
        for i, s in enumerate(pda.states):
            angle = math.pi + 2 * math.pi * i / n
            s.x = round(400 + radius * math.cos(angle))
            s.y = round(320 + radius * math.sin(angle))


# ----------------------------------------------------------------- importação
def import_any(data: Any) -> PDA:
    if not isinstance(data, dict):
        raise ImportError_("O JSON deve ser um objeto.")

    if "automaton" in data and isinstance(data["automaton"], dict):
        return _import_full(data["automaton"])
    if "states" in data and isinstance(data.get("states"), list):
        states = data["states"]
        if states and isinstance(states[0], dict):
            return _import_full(data)
        return _import_simple(data)
    if "transitions" in data:
        return _import_simple(data)
    return _import_compact(data)


def _import_full(data: dict) -> PDA:
    try:
        pda = PDA.from_dict(data)
    except KeyError as exc:  # pragma: no cover - mensagem amigável
        raise ImportError_(f"Campo obrigatório ausente: {exc}") from exc
    ids = {s.id for s in pda.states}
    for t in pda.transitions:
        if t.source not in ids or t.target not in ids:
            raise ImportError_(f"Transição {t.label} referencia estado inexistente.")
    _circle_layout(pda)
    return pda


def _import_simple(data: dict) -> PDA:
    names: list[str] = [str(s) for s in data.get("states", [])]
    transitions_raw = data.get("transitions", [])
    if not isinstance(transitions_raw, list):
        raise ImportError_("'transitions' deve ser uma lista.")

    # Estados citados só nas transições também são criados.
    for t in transitions_raw:
        for key in ("from", "to"):
            if key not in t:
                raise ImportError_(f"Transição sem o campo '{key}': {t}")
            if str(t[key]) not in names:
                names.append(str(t[key]))

    initial = str(data.get("initial", names[0] if names else ""))
    accepting = {str(a) for a in data.get("accepting", [])}
    if initial and initial not in names:
        names.insert(0, initial)

    by_name = {
        n: State(id=_new_id(), label=n, isInitial=(n == initial), isAccepting=(n in accepting))
        for n in names
    }
    transitions = [
        Transition(
            id=_new_id(),
            source=by_name[str(t["from"])].id,
            target=by_name[str(t["to"])].id,
            read=normalize_symbol(t.get("read")),
            pop=normalize_symbol(t.get("pop")),
            push=normalize_string(t.get("push")),
        )
        for t in transitions_raw
    ]
    pda = PDA(
        states=list(by_name.values()),
        transitions=transitions,
        initialStack=normalize_symbol(data.get("initialStack", "Z")) or "Z",
    )
    _circle_layout(pda)
    return pda


_COMPACT_KEY = re.compile(r"^\s*(?P<read>[^,]*)\s*,\s*(?P<pop>[^/→>]*?)\s*(?:/|→|->)\s*(?P<push>.*)$")


def _import_compact(data: dict) -> PDA:
    accepting = {str(a) for a in data.get("$accepting", [])}
    stack = normalize_symbol(data.get("$initialStack", "Z")) or "Z"
    rows = {k: v for k, v in data.items() if not k.startswith("$")}
    if not rows:
        raise ImportError_("JSON vazio: nenhum estado encontrado.")
    if not all(isinstance(v, dict) for v in rows.values()):
        raise ImportError_("Formato não reconhecido. Veja os formatos aceitos no README.")

    simple = {
        "states": list(rows.keys()),
        "initial": next(iter(rows)),
        "accepting": list(accepting),
        "initialStack": stack,
        "transitions": [],
    }
    for source, moves in rows.items():
        for key, targets in moves.items():
            match = _COMPACT_KEY.match(key)
            if not match:
                raise ImportError_(
                    f"Chave de transição inválida '{key}'. Use 'lido,desempilha/empilha', ex.: 'a,Z/AZ'."
                )
            for target in targets if isinstance(targets, list) else [targets]:
                simple["transitions"].append(
                    {
                        "from": source,
                        "to": str(target),
                        "read": match["read"],
                        "pop": match["pop"],
                        "push": match["push"],
                    }
                )
    return _import_simple(simple)


# ----------------------------------------------------------------- exportação
def export_full(pda: PDA) -> dict:
    return {"format": FULL_FORMAT, "automaton": pda.to_dict()}


def export_simple(pda: PDA) -> dict:
    initial = pda.initial
    return {
        "states": [s.label for s in pda.states],
        "inputAlphabet": pda.input_alphabet,
        "stackAlphabet": pda.stack_alphabet,
        "initial": initial.label if initial else None,
        "initialStack": pda.initialStack,
        "accepting": [s.label for s in pda.accepting],
        "transitions": [
            {
                "from": pda.label_of(t.source),
                "read": t.read or "ε",
                "pop": t.pop or "ε",
                "push": t.push or "ε",
                "to": pda.label_of(t.target),
            }
            for t in pda.transitions
        ],
    }
