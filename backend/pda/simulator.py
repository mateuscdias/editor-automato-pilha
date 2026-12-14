"""Simulação não determinística de um Autômato de Pilha.

A busca é feita em largura (BFS) sobre configurações instantâneas
``(estado, posição na entrada, conteúdo da pilha)``. Isso garante que,
se a cadeia for aceita, encontramos o caminho de aceitação mais curto,
e evita que laços de ε-transições travem a simulação (há limites de
configurações exploradas e de altura da pilha).
"""

from __future__ import annotations

from collections import deque
from dataclasses import dataclass
from typing import Literal, Optional

from .model import PDA, Transition, show

AcceptanceMode = Literal["final", "empty"]

DEFAULT_MAX_CONFIGS = 50_000
DEFAULT_MAX_STACK = 500


@dataclass
class _Node:
    state: str
    pos: int
    stack: str
    parent: int  # índice do nó pai (-1 para a raiz)
    via: Optional[Transition]
    depth: int


def _accepts(pda: PDA, node: _Node, word: str, mode: AcceptanceMode) -> bool:
    if node.pos != len(word):
        return False
    if mode == "empty":
        return node.stack == ""
    st = pda.state(node.state)
    return bool(st and st.isAccepting)


def _successors(pda: PDA, node: _Node, word: str):
    for t in pda.outgoing(node.state):
        pos = node.pos
        if t.read:
            if pos >= len(word) or word[pos] != t.read:
                continue
            pos += 1
        stack = node.stack
        if t.pop:
            if not stack.startswith(t.pop):
                continue
            stack = stack[len(t.pop):]
        yield t, pos, t.push + stack


def simulate(
    pda: PDA,
    word: str,
    mode: AcceptanceMode = "final",
    max_configs: int = DEFAULT_MAX_CONFIGS,
    max_stack: int = DEFAULT_MAX_STACK,
) -> dict:
    """Executa o AP sobre ``word`` e devolve o resultado e o passo a passo."""
    initial = pda.initial
    if initial is None:
        return {
            "accepted": False,
            "mode": mode,
            "input": word,
            "reason": "O autômato não tem estado inicial.",
            "steps": [],
            "explored": 0,
            "truncated": False,
            "activePerStep": [],
        }

    nodes: list[_Node] = [_Node(initial.id, 0, pda.initialStack, -1, None, 0)]
    seen = {(initial.id, 0, pda.initialStack)}
    queue = deque([0])
    accepted_index: Optional[int] = None
    truncated = False
    active_per_step: list[int] = []

    while queue:
        idx = queue.popleft()
        node = nodes[idx]
        while len(active_per_step) <= node.depth:
            active_per_step.append(0)
        active_per_step[node.depth] += 1

        if _accepts(pda, node, word, mode):
            accepted_index = idx
            break

        for t, pos, stack in _successors(pda, node, word):
            if len(stack) > max_stack:
                truncated = True
                continue
            key = (t.target, pos, stack)
            if key in seen:
                continue
            if len(nodes) >= max_configs:
                truncated = True
                queue.clear()
                break
            seen.add(key)
            nodes.append(_Node(t.target, pos, stack, idx, t, node.depth + 1))
            queue.append(len(nodes) - 1)

    accepted = accepted_index is not None
    if accepted:
        best = accepted_index
    else:
        # Sem aceitação: mostramos o caminho que consumiu mais entrada
        # (desempate: o mais longo), útil para entender onde o AP "morre".
        best = max(range(len(nodes)), key=lambda i: (nodes[i].pos, nodes[i].depth))

    path: list[_Node] = []
    cursor = best
    while cursor != -1:
        path.append(nodes[cursor])
        cursor = nodes[cursor].parent
    path.reverse()

    steps = [
        {
            "index": i,
            "state": n.state,
            "stateLabel": pda.label_of(n.state),
            "position": n.pos,
            "consumed": word[: n.pos],
            "remaining": word[n.pos:],
            "stack": list(n.stack),  # topo primeiro
            "transition": (
                {
                    **n.via.to_dict(),
                    "label": n.via.label,
                }
                if n.via
                else None
            ),
        }
        for i, n in enumerate(path)
    ]

    return {
        "accepted": accepted,
        "mode": mode,
        "input": word,
        "reason": _reason(pda, path[-1], word, mode, accepted, truncated),
        "steps": steps,
        "explored": len(nodes),
        "truncated": truncated,
        "activePerStep": active_per_step,
    }


def _reason(pda: PDA, last: _Node, word: str, mode: str, accepted: bool, truncated: bool) -> str:
    label = pda.label_of(last.state)
    if accepted:
        if mode == "empty":
            return f"Cadeia consumida e pilha vazia em {label}."
        return f"Cadeia consumida em {label}, que é estado de aceitação."
    suffix = " (busca interrompida pelo limite de configurações/pilha)" if truncated else ""
    if last.pos < len(word):
        return (
            f"Nenhuma transição aplicável em {label} lendo "
            f"'{word[last.pos]}' com topo '{show(last.stack[:1])}'{suffix}."
        )
    if mode == "empty":
        return f"Entrada consumida, mas a pilha nunca esvaziou{suffix}."
    return f"Entrada consumida, mas nenhum caminho termina em estado de aceitação{suffix}."
