"""Generate Taraxaco's MIT-licensed checkbox glyphs using only Python's stdlib.

Run from the repository root. The font has .notdef, space, ☐ and ☑ glyphs.
Keeping the outlines here makes the tiny bundled font reproducible and avoids
depending on platform fonts or redistributing a third-party symbol font.
"""
from pathlib import Path
import struct


def u16(*values):
    return struct.pack(">" + "H" * len(values), *values)


def i16(*values):
    return struct.pack(">" + "h" * len(values), *values)


def u32(*values):
    return struct.pack(">" + "I" * len(values), *values)


def checksum(data):
    data += bytes((-len(data)) % 4)
    return sum(struct.unpack(">" + "I" * (len(data) // 4), data)) & 0xFFFFFFFF


def glyph(contours):
    points = [point for contour in contours for point in contour]
    xs, ys = zip(*points)
    data = i16(len(contours), min(xs), min(ys), max(xs), max(ys))
    end = -1
    for contour in contours:
        end += len(contour)
        data += u16(end)
    data += u16(0) + bytes([1] * len(points))
    for coordinates in [xs, ys]:
        previous = 0
        for coordinate in coordinates:
            data += i16(coordinate - previous)
            previous = coordinate
    return data + bytes((-len(data)) % 4)


outer = [(50, 0), (50, 700), (750, 700), (750, 0)]
inner = [(110, 60), (690, 60), (690, 640), (110, 640)]
tick = [(170, 350), (240, 410), (350, 280), (560, 560), (630, 510), (355, 150)]
glyphs = [glyph([outer, inner]), b"", glyph([outer, inner]), glyph([outer, inner, tick])]
locations = [0]
for data in glyphs:
    locations.append(locations[-1] + len(data))

names = {0: "Copyright (c) 2026 para-para-pam", 1: "Taraxaco Symbols", 2: "Regular", 4: "Taraxaco Symbols Regular", 6: "TaraxacoSymbols", 13: "MIT License; see the project's LICENSE file."}
name_records = b""
strings = b""
for identifier, value in names.items():
    encoded = value.encode("utf-16-be")
    name_records += u16(3, 1, 0x409, identifier, len(encoded), len(strings))
    strings += encoded

# Windows Unicode BMP cmap, with distinct glyphs for unchecked and checked boxes.
cmap4 = u16(4, 48, 0, 8, 8, 2, 0, 0x20, 0x2610, 0x2611, 0xFFFF, 0,
            0x20, 0x2610, 0x2611, 0xFFFF) + i16(1 - 0x20, 2 - 0x2610, 3 - 0x2611, 1) + u16(0, 0, 0, 0)
tables = {
    b"head": u32(0x10000, 0x10000, 0, 0x5F0F3CF5) + u16(3, 1000) + bytes(16)
             + i16(50, 0, 750, 700) + u16(0, 8) + i16(2, 0, 0),
    b"hhea": u32(0x10000) + i16(800, -200, 0) + u16(800) + i16(50, 50, 750, 1, 0, 0)
             + bytes(8) + i16(0) + u16(4),
    b"maxp": u32(0x10000) + u16(4, 14, 3, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0),
    b"hmtx": (u16(800) + i16(50)) + u16(300, 0) + (u16(800) + i16(50)) * 2,
    b"loca": u16(*(value // 2 for value in locations)),
    b"glyf": b"".join(glyphs),
    b"cmap": u16(0, 1, 3, 1) + u32(12) + cmap4,
    b"name": u16(0, len(names), 6 + len(name_records)) + name_records + strings,
    b"post": u32(0x30000, 0) + i16(-100, 50) + u32(0, 0, 0, 0, 0),
    b"OS/2": u16(0) + i16(800) + u16(400, 5, 0) + i16(650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0)
             + bytes(10) + u32(0, 0, 0, 0) + b"TRXC" + u16(0x40, 0x20, 0x2611)
             + i16(800, -200, 0) + u16(800, 200),
}
count = len(tables)
power = 2 ** (count.bit_length() - 1)
header = u32(0x10000) + u16(count, power * 16, power.bit_length() - 1, count * 16 - power * 16)
directory = b""
payload = b""
head_offset = 0
for tag, data in sorted(tables.items()):
    offset = 12 + 16 * count + len(payload)
    directory += tag + u32(checksum(data), offset, len(data))
    if tag == b"head":
        head_offset = offset
    payload += data + bytes((-len(data)) % 4)
font = bytearray(header + directory + payload)
struct.pack_into(">I", font, head_offset + 8, (0xB1B0AFBA - checksum(bytes(font))) & 0xFFFFFFFF)
Path("src/assets/fonts/TaraxacoSymbols-Regular.ttf").write_bytes(font)
