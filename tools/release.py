"""Refresh version.json, which the on-TV updater reads.

Run after bumping "version" (and adding notes) in js/manifest.js:

    python tools/release.py

version.json = the manifest plus every file an update downloads, each with its
size and SHA-256, so the TV only installs a complete, matching set.
"""
import hashlib, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parents[1]


def main():
    text = (ROOT / "js/manifest.js").read_text(encoding="utf-8")
    m = json.loads(text[text.index("{"): text.rindex("}") + 1])
    if not re.fullmatch(r"\d+\.\d+\.\d+", m["version"]):
        raise SystemExit("version must look like 1.2.3")
    paths = list(m["styles"]) + list(m["scripts"])
    paths += sorted(p.relative_to(ROOT).as_posix() for p in (ROOT / "fonts").glob("*.woff2"))
    paths += sorted(p.relative_to(ROOT).as_posix() for p in (ROOT / "img/devices").glob("*.webp"))
    files = []
    for path in paths:
        data = (ROOT / path).read_bytes()
        files.append({"path": path, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()})
    out = {k: m[k] for k in ("version", "date", "minBase", "notes", "styles", "scripts")}
    out["files"] = files
    (ROOT / "version.json").write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")
    total = sum(f["bytes"] for f in files)
    print(f"version.json: v{m['version']}, {len(files)} files, {total} bytes")


if __name__ == "__main__":
    main()
