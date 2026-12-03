"""Upgrade low-res room textures inside salotto.glb (keep mesh/UV layout identical)."""
from __future__ import annotations

import io
import json
import struct
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
GLB = ROOT / "public" / "img" / "bg" / "soggiorno-radio-3d" / "salotto.glb"
BACKUP = GLB.with_suffix(".glb.bak-pre-hd")
ASSETS = Path(r"C:\Users\franc\.cursor\projects\c-Users-franc-Documents-GitHub-Radio\assets")
TEX_DIR = ROOT / "scripts" / "_salotto_tex"

# image index inside salotto.glb -> replacement source (will be resized to target)
REPLACEMENTS = {
    # Stanza: da 1024x572 a 3072x1716 (3x). Cap Cloudflare assets = 25 MB sul GLB.
    28: {
        "src": ASSETS / "soggiorno-room-projection-4k.jpg",
        "fallback": ASSETS / "soggiorno-room-projection-hd.jpg",
        "size": (3072, 1716),
        "quality": 88,
    },
    29: {
        "src": ASSETS / "soggiorno-room-diffuse-4k.jpg",
        "fallback": ASSETS / "soggiorno-room-diffuse-hd.jpg",
        "size": (3072, 1716),
        "quality": 88,
    },
    # Mobile/scrivania: 1024 -> 1536 (dettaglio vicino alla radio, peso contenuto)
    25: {"src": TEX_DIR / "25_desk_moulding.jpg", "size": (1536, 1536), "quality": 90, "sharpen": True},
    27: {"src": TEX_DIR / "27_desk_grain.jpg", "size": (1536, 1536), "quality": 90, "sharpen": True},
    31: {"src": TEX_DIR / "31_Diffuse.jpg", "size": (1536, 1536), "quality": 90, "sharpen": True},
}


def load_glb(path: Path):
    data = path.read_bytes()
    assert data[:4] == b"glTF"
    json_len = struct.unpack_from("<I", data, 12)[0]
    json_start = 20
    js = json.loads(data[json_start : json_start + json_len].decode("utf-8"))
    bin_hdr = json_start + json_len
    bin_len, bin_type = struct.unpack_from("<I4s", data, bin_hdr)
    assert bin_type == b"BIN\x00"
    bin_start = bin_hdr + 8
    blob = bytearray(data[bin_start : bin_start + bin_len])
    return js, blob, data[:12]  # keep original 12-byte header stub unused


def encode_jpeg(img: Image.Image, quality: int) -> bytes:
    buf = io.BytesIO()
    img.convert("RGB").save(buf, format="JPEG", quality=quality, optimize=True, subsampling=0)
    return buf.getvalue()


def sharpen(img: Image.Image) -> Image.Image:
    # mild unsharp via pillow
    from PIL import ImageFilter

    return img.filter(ImageFilter.UnsharpMask(radius=1.2, percent=120, threshold=2))


def prepare_image(spec: dict) -> bytes:
    src = spec["src"]
    if not src.exists():
        src = spec.get("fallback")
    if not src or not Path(src).exists():
        raise FileNotFoundError(spec["src"])
    img = Image.open(src).convert("RGB")
    target = tuple(spec["size"])
    if img.size != target:
        img = img.resize(target, Image.Resampling.LANCZOS)
    if spec.get("sharpen"):
        img = sharpen(img)
    return encode_jpeg(img, spec.get("quality", 92))


def rebuild(js: dict, old_bin: bytearray, new_images: dict[int, bytes]) -> bytes:
    images = js["images"]
    buffer_views = js["bufferViews"]

    # Collect all bufferViews that need rewriting: start with full copy of used ranges.
    # Strategy: rebuild BIN by concatenating all bufferViews in order, updating offsets.
    # First extract every bufferView blob (some may share ranges; copy independently).
    view_blobs = []
    for i, bv in enumerate(buffer_views):
        off = bv.get("byteOffset", 0)
        ln = bv["byteLength"]
        view_blobs.append(bytes(old_bin[off : off + ln]))

    # Replace image bufferViews
    for img_index, jpeg in new_images.items():
        im = images[img_index]
        bv_i = im["bufferView"]
        view_blobs[bv_i] = jpeg
        im["mimeType"] = "image/jpeg"

    # Rebuild contiguous BIN with 4-byte alignment per view
    out = bytearray()
    for i, blob in enumerate(view_blobs):
        # align
        while len(out) % 4:
            out.append(0)
        buffer_views[i]["byteOffset"] = len(out)
        buffer_views[i]["byteLength"] = len(blob)
        out.extend(blob)
    while len(out) % 4:
        out.append(0)

    js["buffers"][0]["byteLength"] = len(out)

    json_bytes = json.dumps(js, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    while len(json_bytes) % 4:
        json_bytes += b" "

    total = 12 + 8 + len(json_bytes) + 8 + len(out)
    header = struct.pack("<4sII", b"glTF", 2, total)
    json_chunk = struct.pack("<I4s", len(json_bytes), b"JSON") + json_bytes
    bin_chunk = struct.pack("<I4s", len(out), b"BIN\x00") + out
    return header + json_chunk + bin_chunk


def main():
    if not BACKUP.exists():
        BACKUP.write_bytes(GLB.read_bytes())
        print("backup", BACKUP)

    js, blob, _ = load_glb(GLB if not BACKUP.exists() else BACKUP)
    # Always upgrade from backup original to avoid repeated compounding
    js, blob, _ = load_glb(BACKUP)

    new_images = {}
    for idx, spec in REPLACEMENTS.items():
        jpeg = prepare_image(spec)
        src_name = Path(spec["src"]).name if Path(spec["src"]).exists() else Path(spec.get("fallback", "?")).name
        print(f"image[{idx}] <- {src_name} -> {spec['size'][0]}x{spec['size'][1]}  {len(jpeg)/1024:.1f}KB")
        new_images[idx] = jpeg

    out = rebuild(js, blob, new_images)
    GLB.write_bytes(out)
    print(f"wrote {GLB} ({len(out)/1e6:.2f} MB)")


if __name__ == "__main__":
    main()
