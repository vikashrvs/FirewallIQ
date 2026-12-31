"""Local adapter telemetry and offline training scenarios."""
import argparse
import json
import platform
import socket
import time
import webbrowser
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import psutil
import simulation

ROOT = Path(__file__).resolve().parent
HOST = "127.0.0.1"
PERIOD = 2
MAX_ROWS = 100


def adapters():
    stats = psutil.net_if_stats()
    counters = psutil.net_io_counters(pernic=True, nowrap=False)
    return [name for name, state in stats.items() if state.isup and name in counters
            and not name.lower().startswith(("loopback", "lo0")) and name != "lo"]


def frames(system):
    if system not in ("Windows","Linux"):
        raise ValueError("Invalid platform")
    result = []
    incoming = simulation.PROJECT in ("FirewallIQ","SentinelForge","IoTGuard")
    for i,(event,app,port,rx,tx) in enumerate(simulation.scenario(system)):
        high = (51000 if system=="Windows" else 45000)+i
        local,remote = (port,high) if incoming else (high,port)
        peer = "192.0.2.20" if system=="Windows" else "198.51.100.20"
        state = event.split()[0] if simulation.PROJECT=="FirewallIQ" else "EXAMPLE"
        row = dict(local=local, remote=remote, peer=peer, state=state, app=app, protocol="TCP")
        result.append(dict(synthetic=True, adapter=system, status="simulation",
                           event=event, rx=rx*1024, tx=tx*1024, count=1, rows=[row]))
    return result


def connections(addresses, entries, include_apps=False):
    rows, names = [], {}
    for entry in entries:
        if not entry.laddr or not entry.raddr or entry.laddr.ip.split("%")[0] not in addresses:
            continue
        rows.append({"local": entry.laddr.port, "peer": entry.raddr.ip,
                     "remote": entry.raddr.port, "state": entry.status})
        if include_apps:
            pid = entry.pid
            if pid and pid not in names and len(names)<MAX_ROWS:
                try:
                    names[pid] = psutil.Process(pid).name()
                except (psutil.Error, OSError):
                    names[pid] = "Unavailable"
            udp = entry.type == socket.SOCK_DGRAM
            rows[-1].update(app=names.get(pid,"Unavailable"),protocol="UDP" if udp else "TCP")
            if udp:
                rows[-1]["state"]="Peer recorded"
    return sorted(rows,key=lambda r:(r["peer"],r["local"],r["remote"]))


class Monitor:
    def __init__(self, name):
        self.name = name
        self.previous = self.cached = self.updated = None

    def sample(self):
        now = time.monotonic()
        if self.updated is not None and now - self.updated < PERIOD:
            return self.cached
        result = dict(synthetic=False, system=platform.system(), adapter=self.name,
                      time=datetime.now(timezone.utc).isoformat(), status="unavailable",
                      rx=None, tx=None, rows=[], count=None)
        try:
            counter = psutil.net_io_counters(pernic=True, nowrap=False).get(self.name)
            info = psutil.net_if_stats().get(self.name)
            if not info or not counter or not info.isup:
                self.previous = None
                result["status"] = "down" if info and not info.isup else "unavailable"
            else:
                result["status"] = "up"
                current = (counter.bytes_recv, counter.bytes_sent)
                if self.previous and now - self.updated <= 10:
                    delta = [b-a for a,b in zip(self.previous,current)]
                    if min(delta) >= 0:
                        result["rx"], result["tx"] = [round(d/(now-self.updated),2) for d in delta]
                self.previous = current
                addresses = {a.address.split("%")[0] for a in psutil.net_if_addrs().get(self.name,[])
                             if a.family in (socket.AF_INET,socket.AF_INET6)
                             and a.address not in ("0.0.0.0","::")}
                if addresses:
                    rows = connections(addresses, psutil.net_connections("inet"), True)
                    result.update(rows=rows[:MAX_ROWS],count=len(rows))
        except (OSError, RuntimeError, psutil.Error):
            if result["status"] != "up":
                self.previous = None
        self.updated = now
        self.cached = result
        return result


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        host = f"{HOST}:{self.server.server_port}"
        if self.headers.get("Host") != host or self.headers.get("Origin","http://"+host) != "http://"+host:
            return self.send_error(403)
        route = urlsplit(self.path)
        if route.path in ("/sample","/adapters","/simulation"):
            if self.headers.get("X-NetSentinel") != "local":
                return self.send_error(403)
            args = parse_qs(route.query)
            try:
                if route.path == "/simulation":
                    payload = frames(args.get("os",[""])[0])
                elif route.path == "/adapters":
                    payload = dict(names=adapters(),system=platform.system())
                else:
                    name = args.get("adapter",[None])[0]
                    if not name or name not in adapters():
                        return self.send_error(400)
                    monitors = self.server.monitors
                    if len(monitors)>=16 and name not in monitors:
                        monitors.pop(next(iter(monitors)))
                    payload = monitors.setdefault(name,Monitor(name)).sample()
                data = json.dumps(payload).encode("utf8")
            except (KeyError,TypeError,ValueError,OSError,RuntimeError,psutil.Error):
                return self.send_error(400)
            mime = "application/json"
        elif self.path in self.server.pages:
            mime,data = self.server.pages[self.path]
        else:
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type",mime+"; charset=utf-8")
        self.send_header("Content-Length",str(len(data)))
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Content-Security-Policy","default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" if self.path not in ("/","/demo","/assessment") else "frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(data)


class LocalServer(HTTPServer):
    allow_reuse_address = False

    def get_request(self):
        conn,addr = super().get_request()
        conn.settimeout(3)
        return conn,addr


def serve(port):
    page = (ROOT/"live.html").read_text(encoding="utf8")
    page = page.replace("NetSentinel",simulation.PROJECT).replace("Network activity",simulation.TITLE)
    if simulation.PROJECT != "NetSentinel":
        page = page.replace('<a href="/demo" target="_blank" rel="noopener">Snapshots ↗</a>',"")
    pages = {
        "/": ("text/html",(ROOT/"workbench.html").read_bytes()),
        "/monitor": ("text/html",page.encode("utf8")),
        "/live.js": ("text/javascript",(ROOT/"live.js").read_bytes()),
        "/style.css": ("text/css",(ROOT/"style.css").read_bytes()+(ROOT/"live.css").read_bytes().replace(b"ACCENT",simulation.ACCENT.encode()))
    }
    if (ROOT/"assessment.html").is_file():
        pages["/assessment"]=("text/html",(ROOT/"assessment.html").read_bytes())
    if simulation.PROJECT=="NetSentinel":
        pages["/demo"]=("text/html",(ROOT/"index.html").read_bytes())
    server=LocalServer((HOST,port),Handler)
    server.monitors={}
    server.pages=pages
    return server


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--open",action="store_true")
    parser.add_argument("--port",type=int,default=simulation.PORT)
    args=parser.parse_args()
    try:
        with serve(args.port) as server:
            url=f"http://{HOST}:{server.server_port}/"
            print(f"{simulation.PROJECT} on {url}  |  Ctrl+C to stop",flush=True)
            if args.open:
                webbrowser.open(url)
            server.serve_forever()
    except KeyboardInterrupt:
        pass
    except (RuntimeError,OSError,ValueError) as exc:
        parser.error(str(exc))
