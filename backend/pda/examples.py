"""Autômatos de pilha de exemplo (formato simples)."""

from __future__ import annotations

EXAMPLES: dict[str, dict] = {
    "anbn": {
        "name": "aⁿbⁿ (n ≥ 0)",
        "sample": "aabb",
        "automaton": {
            "states": ["q0", "q1", "q2", "q3"],
            "initial": "q0",
            "accepting": ["q0", "q3"],
            "initialStack": "Z",
            "transitions": [
                {"from": "q0", "read": "a", "pop": "Z", "push": "AZ", "to": "q1"},
                {"from": "q1", "read": "a", "pop": "A", "push": "AA", "to": "q1"},
                {"from": "q1", "read": "b", "pop": "A", "push": "ε", "to": "q2"},
                {"from": "q2", "read": "b", "pop": "A", "push": "ε", "to": "q2"},
                {"from": "q2", "read": "ε", "pop": "Z", "push": "Z", "to": "q3"},
            ],
        },
    },
    "palindromo": {
        "name": "Palíndromos pares wwᴿ (não determinístico)",
        "sample": "abba",
        "automaton": {
            "states": ["q0", "q1", "q2"],
            "initial": "q0",
            "accepting": ["q2"],
            "initialStack": "Z",
            "transitions": [
                {"from": "q0", "read": "a", "pop": "ε", "push": "A", "to": "q0"},
                {"from": "q0", "read": "b", "pop": "ε", "push": "B", "to": "q0"},
                {"from": "q0", "read": "ε", "pop": "ε", "push": "ε", "to": "q1"},
                {"from": "q1", "read": "a", "pop": "A", "push": "ε", "to": "q1"},
                {"from": "q1", "read": "b", "pop": "B", "push": "ε", "to": "q1"},
                {"from": "q1", "read": "ε", "pop": "Z", "push": "Z", "to": "q2"},
            ],
        },
    },
    "wcwr": {
        "name": "wcwᴿ (determinístico)",
        "sample": "abcba",
        "automaton": {
            "states": ["q0", "q1", "q2"],
            "initial": "q0",
            "accepting": ["q2"],
            "initialStack": "Z",
            "transitions": [
                {"from": "q0", "read": "a", "pop": "ε", "push": "A", "to": "q0"},
                {"from": "q0", "read": "b", "pop": "ε", "push": "B", "to": "q0"},
                {"from": "q0", "read": "c", "pop": "ε", "push": "ε", "to": "q1"},
                {"from": "q1", "read": "a", "pop": "A", "push": "ε", "to": "q1"},
                {"from": "q1", "read": "b", "pop": "B", "push": "ε", "to": "q1"},
                {"from": "q1", "read": "ε", "pop": "Z", "push": "ε", "to": "q2"},
            ],
        },
    },
    "parenteses": {
        "name": "Parênteses balanceados",
        "sample": "(()())",
        "automaton": {
            "states": ["q0", "q1"],
            "initial": "q0",
            "accepting": ["q1"],
            "initialStack": "Z",
            "transitions": [
                {"from": "q0", "read": "(", "pop": "ε", "push": "P", "to": "q0"},
                {"from": "q0", "read": ")", "pop": "P", "push": "ε", "to": "q0"},
                {"from": "q0", "read": "ε", "pop": "Z", "push": "Z", "to": "q1"},
            ],
        },
    },
}
