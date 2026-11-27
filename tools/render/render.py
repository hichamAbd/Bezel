"""Render Bezel's device pictures with headless Chrome (WebGL2).

    python3 tools/render/render.py                 # all devices -> img/devices/
    python3 tools/render/render.py --keys xbox,pc  # only some
    python3 tools/render/render.py --preview       # fast low-res contact sheet

Each device produces <key>.webp (tile picture) and <key>-bg.webp (soft backdrop).
"""
import argparse, base64, pathlib, time
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
PAGE = (ROOT / "tools/render/devices.html").as_uri()
OUT = ROOT / "img/devices"

def save(data_url, path):
    path.write_bytes(base64.b64decode(data_url.split(",", 1)[1]))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--keys", default="")
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--out", default="")
    a = ap.parse_args()

    out = pathlib.Path(a.out) if a.out else (OUT if not a.preview else ROOT / "tools/render/preview")
    out.mkdir(parents=True, exist_ok=True)
    W, H, SS = (480, 320, 1) if a.preview else (960, 640, 2)

    with sync_playwright() as p:
        args = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-gpu-watchdog"]
        try:
            b = p.chromium.launch(channel="chrome", args=args)
        except Exception:
            b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"] + args)
        pg = b.new_page()
        pg.set_default_timeout(0)
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(PAGE)
        keys = [k for k in a.keys.split(",") if k] or pg.evaluate("window.DEVICE_KEYS")
        for k in keys:
            t0 = time.time()
            try:
                r = pg.evaluate(f"window.renderDevice('{k}', {W}, {H}, {SS})")
            except Exception as e:
                print(f"{k}: FAILED {e}")
                continue
            save(r["tile"], out / f"{k}.webp")
            save(r["back"], out / f"{k}-bg.webp")
            print(f"{k}: {time.time()-t0:.1f}s")
        if errs:
            print("page errors:", errs)
        b.close()

    if a.preview:
        from PIL import Image
        files = [out / f"{k}.webp" for k in keys if (out / f"{k}.webp").exists()]
        cols = 4
        rows = (len(files) + cols - 1) // cols
        sheet = Image.new("RGB", (cols * W, rows * H), (0, 0, 0))
        for i, f in enumerate(files):
            sheet.paste(Image.open(f).convert("RGB"), ((i % cols) * W, (i // cols) * H))
        sheet.save(out / "_sheet.png")
        print("sheet:", out / "_sheet.png")

if __name__ == "__main__":
    main()
