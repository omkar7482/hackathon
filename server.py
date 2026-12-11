#!/usr/bin/env python3
"""Lightweight local server for FreshSave with permanent CSV/JSON persistence."""

import csv
import json
import os
import shutil
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
STOCK_CSV = os.path.join(BASE_DIR, "stock.csv")
STOCK_DEFAULT_CSV = os.path.join(BASE_DIR, "stock_default.csv")
GROCERY_CSV = os.path.join(BASE_DIR, "grocery.csv")
ORDERS_JSON = os.path.join(BASE_DIR, "orders.json")
WASTED_JSON = os.path.join(BASE_DIR, "wasted.json")
LOCK = threading.Lock()


def atomic_write(path, content):
    tmp = f"{path}.tmp"
    with open(tmp, "w", encoding="utf-8", newline="") as f:
        f.write(content)
    os.replace(tmp, path)


def read_json(path, default):
    if not os.path.exists(path):
        return default
    try:
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return default


def write_json(path, data):
    atomic_write(path, json.dumps(data, indent=2, ensure_ascii=False))


def load_catalog():
    """Load unique products with Daily_Sales from grocery.csv."""
    if not os.path.exists(GROCERY_CSV):
        return []
    by_name = {}
    with open(GROCERY_CSV, "r", encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            name = (row.get("Product_Name") or "").strip()
            if not name:
                continue
            sales_vol = float(row.get("Sales_Volume") or 0)
            ds_raw = (row.get("Daily_Sales") or "").strip()
            daily_sales = float(ds_raw) if ds_raw else max(1, round(sales_vol / 30))
            price_str = (row.get("Unit_Price") or "0").replace("$", "").replace(",", "").strip()
            cost = round(float(price_str or 0) * 90)
            stock_qty = int(float(row.get("Stock_Quantity") or 0))
            key = name.lower()
            if key not in by_name or daily_sales > by_name[key]["daily_sales"]:
                by_name[key] = {
                    "item": name,
                    "daily_sales": daily_sales,
                    "sales_volume": sales_vol,
                    "cost": cost,
                    "dataset_stock": stock_qty,
                }
    return sorted(by_name.values(), key=lambda x: (-x["daily_sales"], x["item"]))


def load_items(catalog_map):
    if not os.path.exists(STOCK_CSV):
        return []
    items = []
    with open(STOCK_CSV, "r", encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            name = (row.get("item") or "").strip()
            if not name:
                continue
            ds_raw = (row.get("daily_sales") or "").strip()
            if ds_raw == "":
                ds_val = catalog_map.get(name.lower(), {}).get("daily_sales", 1)
            else:
                ds_val = float(ds_raw)
            items.append({
                "item": name,
                "stock": float(row.get("stock") or 0),
                "daily_sales": ds_val,
                "cost": float(row.get("cost") or 0),
                "expiry": (row.get("expiry") or "").strip(),
            })
    return items


def save_items(items):
    import io
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    writer.writerow(["item", "stock", "daily_sales", "cost", "expiry"])
    for x in items:
        writer.writerow([
            str(x.get("item", "")).strip(),
            x.get("stock", 0),
            x.get("daily_sales", 1),
            x.get("cost", 0),
            str(x.get("expiry", "")).strip(),
        ])
    atomic_write(STOCK_CSV, buf.getvalue())


class FreshSaveHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_body(self):
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length) if length > 0 else b"{}"
        return json.loads(raw.decode("utf-8"))

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/api/state":
            with LOCK:
                catalog = load_catalog()
                catalog_map = {c["item"].lower(): c for c in catalog}
                items = load_items(catalog_map)
                orders = read_json(ORDERS_JSON, [])
                wasted = read_json(WASTED_JSON, [])
            return self.send_json(200, {
                "ok": True,
                "items": items,
                "orders": orders,
                "wasted": wasted,
                "catalog": catalog,
            })
        return super().do_GET()

    def do_POST(self):
        path = urlparse(self.path).path
        try:
            data = self.read_body()
        except Exception as exc:
            return self.send_json(400, {"ok": False, "error": f"Invalid JSON: {exc}"})

        with LOCK:
            if path == "/api/items":
                items = data.get("items")
                if not isinstance(items, list):
                    return self.send_json(400, {"ok": False, "error": "items must be a list"})
                save_items(items)
                return self.send_json(200, {"ok": True, "count": len(items)})

            if path == "/api/orders":
                orders = data.get("orders")
                if not isinstance(orders, list):
                    return self.send_json(400, {"ok": False, "error": "orders must be a list"})
                write_json(ORDERS_JSON, orders)
                if isinstance(data.get("items"), list):
                    save_items(data["items"])
                return self.send_json(200, {"ok": True})

            if path == "/api/wasted":
                wasted = data.get("wasted")
                if not isinstance(wasted, list):
                    return self.send_json(400, {"ok": False, "error": "wasted must be a list"})
                write_json(WASTED_JSON, wasted)
                if isinstance(data.get("items"), list):
                    save_items(data["items"])
                return self.send_json(200, {"ok": True})

            if path == "/api/reset":
                if os.path.exists(STOCK_DEFAULT_CSV):
                    shutil.copyfile(STOCK_DEFAULT_CSV, STOCK_CSV)
                write_json(ORDERS_JSON, [])
                write_json(WASTED_JSON, [])
                catalog = load_catalog()
                catalog_map = {c["item"].lower(): c for c in catalog}
                items = load_items(catalog_map)
                return self.send_json(200, {
                    "ok": True,
                    "items": items,
                    "orders": [],
                    "wasted": [],
                    "catalog": catalog,
                })

        return self.send_json(404, {"ok": False, "error": "Not found"})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    server = ThreadingHTTPServer(("0.0.0.0", port), FreshSaveHandler)
    print(f"FreshSave server running at http://localhost:{port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
