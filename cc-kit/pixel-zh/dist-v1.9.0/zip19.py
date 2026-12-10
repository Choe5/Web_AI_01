import os, sys, zipfile, stat
src, dst = sys.argv[1], sys.argv[2]   # src = ...\PixelOffice_v1.9.0-zh ; zip 內最上層是 PixelOffice/
tmp = dst + ".tmp"
with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as z:
    for root, dirs, files in os.walk(os.path.join(src, "PixelOffice")):
        dirs.sort()
        rel = os.path.relpath(root, src).replace("\\", "/")
        z.writestr(zipfile.ZipInfo(rel + "/"), b"")
        for f in sorted(files):
            p = os.path.join(root, f); a = rel + "/" + f
            info = zipfile.ZipInfo.from_file(p, a)
            mode = 0o755 if f.endswith(".command") else 0o644
            info.external_attr = (stat.S_IFREG | mode) << 16
            info.compress_type = zipfile.ZIP_DEFLATED
            with open(p, "rb") as fh: z.writestr(info, fh.read())
os.replace(tmp, dst)
with zipfile.ZipFile(dst) as z:
    bad = z.testzip(); print("files", len(z.namelist()), "bad", bad)
