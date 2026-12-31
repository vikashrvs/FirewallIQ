# FirewallIQ

Build and reorder IPv4 rules, trace test packets and explain first-match decisions in a local simulator.

**[Download ZIP](https://github.com/vikashrvs/FirewallIQ/archive/refs/heads/main.zip)** · Extract the folder and open **`workbench.html`** in Chrome or Edge. The demo runs offline. Choose **Demo guide** for a walkthrough or **SOC test** for six scored exercises. Export JSON before switching platforms or resetting the workspace.

![FirewallIQ workspace with synthetic data](docs/preview.png)

## Why does a valid exception still get blocked?

The workspace starts with a subnet block above a trusted-client exception. Move the exception, replay the same packet and verify that the other clients remain blocked.

## Try it yourself

1. Test the default TCP packet.
2. Move R20 above R10, test again, and compare both decisions in Traffic log.
3. Test a second client in the subnet, then undo the rule change.

## How it works

```mermaid
flowchart LR
    A["Test packet"] --> B["Ordered rules"] --> C["Decision trace"] --> D["Session log"]
```

Run `python main.py` for a separate CLI example using `config.example.json`. This smaller fixture has its own rule format.

Inbound IPv4 only. The workspace models source CIDR, TCP or UDP and destination port. Rules, tests and undo history stay in this tab. It cannot change the operating system firewall.

## Optional Windows monitor

Python is only needed for the backend and source rebuild. From the extracted directory, run these commands in PowerShell.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe live.py --open
```

Choose **Monitor**, select an adapter and start live capture. This [read-only monitor](MONITOR.md) shows local interface counters and connection metadata. It does not feed the simulated investigation. Keep live connection details private. Stop the loopback server with Ctrl+C.

## Development

Edit `source/workbench.js` or the examples and run `python rebuild.py` to regenerate the workspace. The SOC test is a separate bundled exercise. Run `python -m unittest` after installing the Python dependency.

The browser tests use Node.js 24 and jsdom. Run `npm install --ignore-scripts` followed by `npm test`. Viewing the demo does not require Node.js.
