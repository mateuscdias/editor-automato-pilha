"""Validação e propriedades de um AP (avisos, determinismo, alfabetos)."""

from __future__ import annotations

from collections import deque
from itertools import combinations

from .model import PDA, Transition, show


def _conflict(a: Transition, b: Transition) -> bool:
    """Duas transições do mesmo estado violam o determinismo (APD)?"""
    reads_overlap = a.read == b.read or not a.read or not b.read
    pops_overlap = a.pop == b.pop or not a.pop or not b.pop
    return reads_overlap and pops_overlap


def analyze(pda: PDA, mode: str = "final") -> dict:
    warnings: list[str] = []
    errors: list[str] = []

    initials = [s for s in pda.states if s.isInitial]
    if not pda.states:
        warnings.append("O autômato não tem estados.")
    elif not initials:
        warnings.append("Nenhum estado inicial — clique com o botão direito num estado.")
    elif len(initials) > 1:
        errors.append("Mais de um estado inicial.")

    if mode == "final" and pda.states and not pda.accepting:
        warnings.append("Nenhum estado de aceitação — clique com o botão direito num estado.")

    if len(pda.initialStack) != 1:
        errors.append("O símbolo inicial da pilha deve ter exatamente um caractere.")

    labels = [s.label for s in pda.states]
    for dup in sorted({l for l in labels if labels.count(l) > 1}):
        errors.append(f"Rótulo de estado repetido: {dup}.")

    ids = {s.id for s in pda.states}
    for t in pda.transitions:
        if t.source not in ids or t.target not in ids:
            errors.append(f"Transição {t.label} aponta para estado inexistente.")
        if len(t.read) > 1:
            errors.append(f"Transição {t.label}: leia apenas um símbolo (ou ε).")
        if len(t.pop) > 1:
            errors.append(f"Transição {t.label}: desempilhe apenas um símbolo (ou ε).")

    # Transições duplicadas
    seen: set[tuple] = set()
    for t in pda.transitions:
        key = (t.source, t.target, t.read, t.pop, t.push)
        if key in seen:
            warnings.append(
                f"Transição duplicada {pda.label_of(t.source)} → {pda.label_of(t.target)}: {t.label}."
            )
        seen.add(key)

    # Estados inalcançáveis
    if initials:
        reach = {initials[0].id}
        queue = deque(reach)
        while queue:
            cur = queue.popleft()
            for t in pda.outgoing(cur):
                if t.target not in reach:
                    reach.add(t.target)
                    queue.append(t.target)
        for s in pda.states:
            if s.id not in reach:
                warnings.append(f"Estado {s.label} é inalcançável.")

    # Determinismo
    conflicts: list[dict] = []
    for s in pda.states:
        for a, b in combinations(pda.outgoing(s.id), 2):
            if _conflict(a, b):
                conflicts.append({"state": s.id, "transitions": [a.id, b.id]})

    return {
        "deterministic": not conflicts,
        "conflicts": conflicts,
        "warnings": warnings,
        "errors": errors,
        "inputAlphabet": pda.input_alphabet,
        "stackAlphabet": pda.stack_alphabet,
        "delta": [
            {
                **t.to_dict(),
                "fromLabel": pda.label_of(t.source),
                "toLabel": pda.label_of(t.target),
                "notation": (
                    f"δ({pda.label_of(t.source)}, {show(t.read)}, {show(t.pop)}) ∋ "
                    f"({pda.label_of(t.target)}, {show(t.push)})"
                ),
            }
            for t in pda.transitions
        ],
    }
