"""Check release archives without printing personal configuration or credentials."""

import hashlib
import json
import os
from pathlib import Path
import sys
import subprocess
import zipfile
import io
import tarfile

repo = Path(__file__).resolve().parent.parent
version = sys.argv[1] if len(sys.argv) > 1 else json.loads((repo / "package.json").read_text(encoding="utf-8"))["version"]
output = repo / "dist" / "tauri" / f"v{version}"
expected = {
    "EdgeSwitch.exe", "Launch-EdgeSwitch.cmd", "Launch-EdgeSwitch.ps1",
    "MicrosoftEdgeWebview2Setup.exe", "LICENSE", "LobeHub-Icons-LICENSE.txt",
    "README.md", "README.en.md", "docs/access-cards.md", "docs/model-routing.md",
    "docs/model-services.md", "docs/skills.md", "docs/tauri-migration.md",
}
private_values = set()
data_file = Path(os.environ["LOCALAPPDATA"]) / "EdgeSSHAI" / "profiles.json"
if data_file.exists():
    data = json.loads(data_file.read_text(encoding="utf-8-sig"))
    # Unique identifiers and encrypted secret blobs are sufficient to detect a
    # copied configuration, without logging or decrypting the user's secrets.
    private_values.update(p["id"] for p in data.get("profiles", []) if p.get("kind") != "local")
    private_values.update(v for v in data.get("secrets", {}).values() if isinstance(v, str) and len(v) > 20)
    private_values.update(s["id"] for services in data.get("services", {}).values() for s in services)
    if os.name == "nt":
        import ctypes
        from ctypes import wintypes

        class Blob(ctypes.Structure):
            _fields_ = [("size", wintypes.DWORD), ("data", ctypes.POINTER(ctypes.c_ubyte))]

        import base64
        for encrypted in data.get("secrets", {}).values():
            raw = base64.b64decode(encrypted)
            buffer = (ctypes.c_ubyte * len(raw)).from_buffer_copy(raw)
            source, target = Blob(len(raw), buffer), Blob()
            if not ctypes.windll.crypt32.CryptUnprotectData(ctypes.byref(source), None, None, None, None, 1, ctypes.byref(target)):
                raise RuntimeError("Unable to decrypt a local credential for privacy verification; values withheld")
            try:
                key = ctypes.string_at(target.data, target.size).decode("utf-8")
                private_values.add(key)
                mirror = key.translate(str.maketrans(
                    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ",
                    "zyxwvutsrqponmlkjihgfedcbaZYXWVUTSRQPONMLKJIHGFEDCBA"))
                private_values.add("augenstern-" + mirror)
                private_values.add(mirror)
            finally:
                ctypes.windll.kernel32.LocalFree(target.data)
needles = [v.encode(encoding) for v in private_values if len(v) >= 11 for encoding in ("utf-8", "utf-16-le")]

def scan(content, name):
    if any(value in content for value in needles):
        raise RuntimeError(f"Personal configuration marker detected in {name}; release blocked")

portable = output / f"EdgeSwitch-{version}-Windows-x64.zip"
with zipfile.ZipFile(portable) as archive:
    files = {n for n in archive.namelist() if not n.endswith("/")}
    if files != expected:
        raise RuntimeError("Portable archive does not match the public file allowlist")
    for name in files:
        content = archive.read(name)
        scan(content, f"portable/{name}")
        if name == "EdgeSwitch.exe" and content != (output / name).read_bytes():
            raise RuntimeError("Portable executable differs from standalone executable")

source = subprocess.check_output(["git", "archive", "--format=tar", "HEAD"], cwd=repo)
with tarfile.open(fileobj=io.BytesIO(source)) as tar:
    tracked = {m.name: tar.extractfile(m).read() for m in tar.getmembers() if m.isfile()}
with zipfile.ZipFile(output / f"EdgeSwitch-{version}-source.zip") as archive:
    prefix = f"EdgeSwitch-{version}/"
    files = {n[len(prefix):] for n in archive.namelist() if not n.endswith("/")}
    if files != set(tracked):
        raise RuntimeError("Source archive differs from the committed source file list")
    for name in archive.namelist():
        if not name.endswith("/"):
            content = archive.read(name)
            if content != tracked[name[len(prefix):]]:
                raise RuntimeError("Source archive content differs from the committed source")
            scan(content, "source archive")

for path in output.glob("*.exe"):
    scan(path.read_bytes(), path.name)
for line in (output / "SHA256SUMS.txt").read_text().splitlines():
    digest, name = line.split("  ", 1)
    if hashlib.sha256((output / name).read_bytes()).hexdigest() != digest:
        raise RuntimeError(f"SHA256 mismatch: {name}")

print(f"Release v{version}: archive allowlist, committed source, executable consistency and SHA256 passed.")
print(f"Personal configuration marker scan passed ({len(needles)} markers; values withheld).")
