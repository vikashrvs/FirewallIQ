"""Evaluate synthetic inbound packets with the local FirewallIQ rules engine."""
import json
from pathlib import Path
from main import simulate

PROJECT = "FirewallIQ"
PORT = 8766
TITLE = "Policy decisions"
ACCENT = "#ffb664"


def scenario(os_name):
    example = json.loads(Path(__file__).with_name("config.example.json").read_text())
    app = "iis.exe" if os_name == "Windows" else "nginx"
    result = []
    for port, state in [(443,"new"),(80,"new"),(443,"established"),(8080,"new"),
                        (443,"new"),(443,"established"),(80,"new"),(443,"new")]:
        verdict, trace = simulate(example["policy"], dict(example["packet"],port=port,state=state))
        matched = trace[-1][0]
        reason = "default policy" if matched == "default" else f"rule {matched}"
        event = f"{verdict.upper()} · {state} inbound TCP {port} · {reason}"
        result.append((event,app,port,120 if verdict=="allow" else 1,6 if verdict=="allow" else 0))
    return result
