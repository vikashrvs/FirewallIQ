# FirewallIQ local monitor

Double-click Start-FirewallIQ.cmd on Windows or run python live.py --open in this directory.
Python 3.13 and psutil 7.2.2 are installed on the development machine. Stop with Ctrl+C.

Open workbench.html for the offline project, Demo guide and SOC test. The launcher opens the same workspace with a live Monitor tab. Select Monitor, then Windows or Linux and press Run simulation. Eight offline Python frames play
in this tab. They model sample events and traffic rates, without executing OS
commands, changing policies, sending network traffic or contacting a device.
The labels identify the example host environment. They do not boot a VM.

Choose an active adapter and click Live capture for this computer's read-only
connection metadata. Wi-Fi is selected first if available. The first sample
warms up the rates. Stop with Pause. Use Reload to refresh the adapter list.
Changing sources clears prior rows, graph and events. The threshold carries over.

Inbound and outbound rates are for the adapter. The searchable table shows
up to 100 IPv4/IPv6 TCP and UDP endpoints with a known peer and local interface
address. The OS can omit UDP peers and short sessions. Application names may
be unavailable. No per-app throughput or payload is collected. Device-specific
findings, firewall verdicts and guest activity cannot be inferred from these rows.

Loopback only. Local processes may access the sample API. The latest samples
stay in memory. No live data is written to the simulation database or sent
externally. Do not publish screenshots containing private addresses.
