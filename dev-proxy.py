#!/usr/bin/env python3
"""Dev-only local proxy for CoinPlain screenshots and local testing.

Forwards GET requests to https://api.coingecko.com/api/v3 and POST
requests to /solana-rpc to the Solana mainnet RPC, returning the
responses with CORS headers, so a headless browser with no direct
egress can still load live data. Not part of the shipped app.

Usage: python3 dev-proxy.py  (listens on http://localhost:8472)
Then open the app with ?apiBase=http://localhost:8472&solRpc=http://localhost:8472/solana-rpc
"""
import json
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE = "https://api.coingecko.com/api/v3"
SOL_RPC = "https://api.mainnet-beta.solana.com"


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        url = BASE + self.path
        req = urllib.request.Request(url, headers={"Accept": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=20) as res:
                body = res.read()
                self.send_response(res.status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(body)
        except Exception as e:
            self.send_response(502)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(json.dumps({"error": str(e)}).encode())

    def do_OPTIONS(self):
        # Browser preflight for the JSON-RPC POST (Content-Type: application/json).
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Accept")
        self.end_headers()

    def do_POST(self):
        if self.path != "/solana-rpc":
            self.send_response(404)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(json.dumps({"error": "unknown path"}).encode())
            return
        length = int(self.headers.get("Content-Length", 0))
        body = self.rfile.read(length) if length else b"{}"
        req = urllib.request.Request(
            SOL_RPC, data=body,
            headers={"Content-Type": "application/json", "Accept": "application/json"},
        )
        try:
            with urllib.request.urlopen(req, timeout=20) as res:
                out = res.read()
                self.send_response(res.status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(out)
        except Exception as e:
            self.send_response(502)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(json.dumps({"error": str(e)}).encode())

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8472), Handler).serve_forever()
