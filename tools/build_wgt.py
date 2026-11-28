"""Build the installable Bezel package (bezel.wgt) from this repo.

    python tools/build_wgt.py                         # -> dist/bezel.wgt (public build)
    python tools/build_wgt.py --personal tizen/personal.js --out dist/bezel-tv.wgt

A .wgt is a zip with config.xml at its root. This one is NOT signed: the
installer (Apps2Samsung, or Tizen Studio) signs it with your Samsung
certificate when it installs it on the TV.

--personal adds a small file with personal touches (name, birth month) for the
copy installed on your own TV. That file is never committed; the public build
on the Releases page never contains it.
"""
import argparse, json, pathlib, re, sys, zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]
FIXED_TIME = (2026, 1, 1, 0, 0, 0)       # same bytes for the same input
# The web preview's CSP line and the comment just above it.
CSP_LINE = re.compile(r'\s*<!--(?:(?!-->).)*-->\s*(?=<meta http-equiv="Content-Security-Policy")|'
                      r'\s*<meta http-equiv="Content-Security-Policy"[^>]*>', re.S)
WEB_ONLY = re.compile(r'\s*<link rel="(?:manifest|icon)"[^>]*>')


def read_manifest():
    text = (ROOT / "js/manifest.js").read_text(encoding="utf-8")
    return json.loads(text[text.index("{"): text.rindex("}") + 1])


def base_version():
    text = (ROOT / "js/boot.js").read_text(encoding="utf-8")
    return re.search(r"var BASE_VERSION = '([\d.]+)'", text).group(1)


def files_for_package(manifest):
    files = ["index.html", "css/boot.css", "js/manifest.js", "js/boot.js"]
    files += manifest["styles"] + manifest["scripts"]
    files += sorted(p.relative_to(ROOT).as_posix() for p in (ROOT / "fonts").glob("*"))
    files += sorted(p.relative_to(ROOT).as_posix() for p in (ROOT / "img/devices").glob("*.webp"))
    missing = [f for f in files if not (ROOT / f).is_file()]
    if missing:
        sys.exit("missing files: " + ", ".join(missing))
    return files


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="dist/bezel.wgt")
    ap.add_argument("--personal", default="")
    a = ap.parse_args()

    manifest = read_manifest()
    config = (ROOT / "tizen/config.xml").read_text(encoding="utf-8")
    cfg_version = re.search(r'<widget[^>]*\sversion="([\d.]+)"', config).group(1)
    if cfg_version != base_version():
        sys.exit(f"tizen/config.xml version {cfg_version} != BASE_VERSION {base_version()} in js/boot.js")

    out = pathlib.Path(a.out)
    if not out.is_absolute():
        out = ROOT / out
    out.parent.mkdir(parents=True, exist_ok=True)

    def add(z, name, data):
        info = zipfile.ZipInfo(name, FIXED_TIME)
        info.compress_type = zipfile.ZIP_DEFLATED
        info.external_attr = 0o644 << 16
        z.writestr(info, data)

    with zipfile.ZipFile(out, "w") as z:
        add(z, "config.xml", config.encode("utf-8"))
        add(z, "icon.png", (ROOT / "tizen/icon.png").read_bytes())
        for f in files_for_package(manifest):
            data = (ROOT / f).read_bytes()
            if f == "index.html":
                # On the TV the network is limited by config.xml's <access> rule;
                # the web preview's CSP line, web manifest and favicon stay out.
                html = CSP_LINE.sub("", data.decode("utf-8"))
                html = WEB_ONLY.sub("", html)
                data = html.encode("utf-8")
            add(z, f, data)
        if a.personal:
            p = pathlib.Path(a.personal)
            data = json.loads(p.read_text(encoding="utf-8")) if p.suffix == ".json" else None
            if data is not None:
                text = "window.BEZEL_PERSONAL = " + json.dumps(data) + ";\n"
            else:
                text = p.read_text(encoding="utf-8")
            add(z, "personal.js", text.encode("utf-8"))

    with zipfile.ZipFile(out) as z:
        names = z.namelist()
    print(f"built {out.relative_to(ROOT) if out.is_relative_to(ROOT) else out}: "
          f"v{manifest['version']} (base {cfg_version}), {len(names)} files, {out.stat().st_size} bytes"
          + (", with personal touches" if a.personal else ""))


if __name__ == "__main__":
    main()
