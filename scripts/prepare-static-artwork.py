"""Generate reviewable WebP variants of known local decorative artwork.

Requires Pillow with WebP support. Never modifies originals or product media.
Run from any directory: python scripts/prepare-static-artwork.py
"""
import argparse
import base64
import hashlib
import json
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
ASSETS = {
    "images/home/categories/game-covers.png": (640, 360, 88),
    "images/home/categories/gaming-headset.png": (640, 360, 88),
    "images/home/categories/curved-gaming-monitor.png": (640, 360, 88),
    "images/home/categories/rgb-gaming-pc.png": (640, 360, 88),
    "images/home/categories/playstation-plus.png": (640, 360, 88),
    "images/home/categories/steam-badge.png": (640, 360, 88),
    "images/cart/cart-showcase.png": (960, 960, 88),
    "images/auth/gaming-bg.jpg": (1920, 1920, 88),
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def git_blob_sha(data):
    return hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--emit-base64", action="store_true",
                        help="Emit chunks of public generated artwork for manual Git import")
    args = parser.parse_args()
    output = ROOT / ".asset-preview"
    report = []
    for path, (width, height, quality) in ASSETS.items():
        source = ROOT / "public" / path
        original = source.read_bytes()
        dest = output / Path(path).with_suffix(".webp")
        dest.parent.mkdir(parents=True, exist_ok=True)
        with Image.open(source) as decoded:
            image = ImageOps.exif_transpose(decoded)
            source_size = image.size
            has_alpha = "A" in image.getbands() or "transparency" in image.info
            icc = image.info.get("icc_profile")
            image = image.convert("RGBA" if has_alpha else "RGB")
            image.thumbnail((width, height), Image.Resampling.LANCZOS)
            options = {"format": "WEBP", "quality": quality, "method": 6,
                       "exact": True}
            if icc:
                options["icc_profile"] = icc
            image.save(dest, **options)
        encoded = dest.read_bytes()
        with Image.open(dest) as check:
            check.load()
            if check.format != "WEBP" or check.size != image.size:
                raise RuntimeError(f"Invalid WebP: {path}")
            if has_alpha and image.getextrema()[-1][0] < 255:
                if "A" not in check.getbands() or check.getextrema()[-1][0] == 255:
                    raise RuntimeError(f"Lost transparency: {path}")
        item = {
            "source": "public/" + path,
            "target": "public/" + Path(path).with_suffix(".webp").as_posix(),
            "before_bytes": len(original),
            "after_bytes": len(encoded),
            "source_dimensions": list(source_size),
            "target_dimensions": list(image.size),
            "source_sha256": digest(original),
            "target_sha256": digest(encoded),
            "target_blob_sha": git_blob_sha(encoded),
            "smaller": len(encoded) < len(original),
        }
        report.append(item)
        print("DZ_ASSET_REPORT " + json.dumps(item), flush=True)
        if args.emit_base64 and item["smaller"]:
            payload = base64.b64encode(encoded).decode("ascii")
            chunks = [payload[i:i + 3072] for i in range(0, len(payload), 3072)]
            for index, chunk in enumerate(chunks):
                print(f"DZ_ASSET_CHUNK {item['target']} {index} {len(chunks)} {chunk}", flush=True)
    (output / "manifest.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print("Original bytes:", sum(x["before_bytes"] for x in report))
    print("Candidate bytes:", sum(x["after_bytes"] for x in report))


if __name__ == "__main__":
    main()
