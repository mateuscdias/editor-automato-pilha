import pytest
from fastapi.testclient import TestClient

from backend.app import app
from backend.pda import analyze, export_full, export_simple, import_any, simulate
from backend.pda.examples import EXAMPLES

client = TestClient(app)


def load(name):
    return import_any(EXAMPLES[name]["automaton"])


@pytest.mark.parametrize(
    "word,expected",
    [("", True), ("ab", True), ("aabb", True), ("aaabbb", True), ("a", False), ("abb", False), ("ba", False), ("aab", False)],
)
def test_anbn(word, expected):
    assert simulate(load("anbn"), word)["accepted"] is expected


@pytest.mark.parametrize(
    "word,expected",
    [("", True), ("aa", True), ("abba", True), ("abaaba", True), ("ab", False), ("aba", False), ("abab", False)],
)
def test_palindrome_nondeterministic(word, expected):
    assert simulate(load("palindromo"), word)["accepted"] is expected


@pytest.mark.parametrize("word,expected", [("c", True), ("abcba", True), ("abcab", False), ("ab", False)])
def test_wcwr_final_and_empty(word, expected):
    pda = load("wcwr")
    assert simulate(pda, word, "final")["accepted"] is expected
    assert simulate(pda, word, "empty")["accepted"] is expected


def test_steps_show_stack_top_first():
    result = simulate(load("anbn"), "aabb")
    stacks = [s["stack"] for s in result["steps"]]
    assert stacks[0] == ["Z"]
    assert stacks[1] == ["A", "Z"]
    assert stacks[2] == ["A", "A", "Z"]
    assert result["steps"][-1]["stateLabel"] == "q3"
    assert result["steps"][1]["transition"]["label"] == "a, Z → AZ"


def test_rejection_reports_reason_and_partial_path():
    result = simulate(load("anbn"), "aab")
    assert not result["accepted"]
    assert result["steps"][-1]["remaining"] == ""
    assert "aceitação" in result["reason"]


def test_epsilon_loop_terminates():
    pda = import_any(
        {
            "states": ["q0"],
            "initial": "q0",
            "accepting": [],
            "transitions": [{"from": "q0", "read": "ε", "pop": "ε", "push": "A", "to": "q0"}],
        }
    )
    result = simulate(pda, "a", max_configs=1000)
    assert not result["accepted"]
    assert result["truncated"]


def test_analyze_determinism():
    assert analyze(load("wcwr"))["deterministic"] is True
    assert analyze(load("palindromo"))["deterministic"] is False


def test_analyze_warnings():
    pda = import_any({"states": ["q0", "q1"], "initial": "q0", "transitions": []})
    info = analyze(pda)
    assert any("aceitação" in w for w in info["warnings"])
    assert any("inalcançável" in w for w in info["warnings"])


def test_roundtrip_full_and_simple():
    pda = load("anbn")
    again = import_any(export_full(pda))
    assert again.to_dict() == pda.to_dict()
    simple = export_simple(pda)
    assert simple["initial"] == "q0" and simple["accepting"] == ["q0", "q3"]
    again2 = import_any(simple)
    assert simulate(again2, "aabb")["accepted"]


def test_import_compact_format():
    pda = import_any({"q0": {"a,Z/AZ": "q0", "a,A/AA": "q0", "b,A/ε": "q1"}, "q1": {"b,A/ε": "q1", "ε,Z/Z": "q2"}, "q2": {}, "$accepting": ["q2"]})
    assert simulate(pda, "aabb")["accepted"]
    assert not simulate(pda, "aab")["accepted"]


def test_api_endpoints():
    assert client.get("/api/health").json() == {"ok": True}
    examples = client.get("/api/examples").json()
    assert {e["id"] for e in examples} == set(EXAMPLES)
    automaton = client.get("/api/examples/anbn").json()["automaton"]
    res = client.post("/api/simulate", json={"automaton": automaton, "input": "ab"}).json()
    assert res["accepted"]
    res = client.post("/api/analyze", json={"automaton": automaton}).json()
    assert res["deterministic"]
    res = client.post("/api/export", json={"automaton": automaton, "format": "simple"}).json()
    assert res["initial"] == "q0"
    bad = client.post("/api/import", json={"data": {"q0": {"???": "q1"}}})
    assert bad.status_code == 422
