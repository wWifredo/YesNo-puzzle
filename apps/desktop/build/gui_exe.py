"""Mark a Windows exe as a GUI program so double-clicking it opens no console window.
usage: python3 apps/desktop/build/gui_exe.py dist/GameTable.exe
It flips the PE optional header's Subsystem field from 3 (console) to 2 (Windows GUI)."""
import sys

path = sys.argv[1]
with open(path, "r+b") as f:
    head = f.read(4096)
    pe = int.from_bytes(head[0x3C:0x40], "little")
    if head[pe:pe + 4] != b"PE\0\0":
        sys.exit("not a PE file: " + path)
    opt = pe + 24
    magic = int.from_bytes(head[opt:opt + 2], "little")
    if magic not in (0x10B, 0x20B):
        sys.exit("unknown optional header magic: %#x" % magic)
    off = opt + 68
    old = int.from_bytes(head[off:off + 2], "little")
    f.seek(off)
    f.write((2).to_bytes(2, "little"))
print("%s: subsystem %d -> 2 (GUI)" % (path, old))
