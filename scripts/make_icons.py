import subprocess
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "icons"
ICON_SVG = ROOT / "vendor" / "ionic" / "svg" / "restaurant.svg"
EDGE = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")
BLUE = (56, 128, 255, 255)


def render_mark(size):
    html = f"""<!DOCTYPE html>
<html>
  <body style="margin:0;width:{size}px;height:{size}px;background:#fff;display:grid;place-items:center">
    <img src="{ICON_SVG.as_uri()}" width="{size}" height="{size}" />
  </body>
</html>
"""
    with tempfile.TemporaryDirectory() as tmp:
        page = Path(tmp) / "icon.html"
        shot = Path(tmp) / "icon.png"
        page.write_text(html, encoding="utf-8")
        subprocess.run(
            [
                str(EDGE),
                "--headless=new",
                "--disable-gpu",
                "--hide-scrollbars",
                f"--window-size={size},{size}",
                f"--screenshot={shot}",
                page.as_uri(),
            ],
            check=True,
            capture_output=True,
        )
        shot_image = Image.open(shot).convert("RGBA")
        white = Image.new("RGBA", shot_image.size, (255, 255, 255, 0))
        pixels = shot_image.load()
        out = white.load()
        for y in range(shot_image.size[1]):
            for x in range(shot_image.size[0]):
                red, green, blue, alpha = pixels[x, y]
                darkness = 255 - min(red, green, blue)
                if darkness > 20 and alpha > 0:
                    out[x, y] = (255, 255, 255, darkness)
        if white.size != (size, size):
            white = white.resize((size, size), Image.Resampling.LANCZOS)
        return white


def rounded(image, radius):
    mask = Image.new("L", image.size, 0)
    draw = ImageDraw.Draw(mask)
    draw.rounded_rectangle((0, 0, image.size[0] - 1, image.size[1] - 1), radius=radius, fill=255)
    out = image.copy()
    out.putalpha(mask)
    return out


def compose(size, mark_ratio, maskable):
    canvas = Image.new("RGBA", (size, size), BLUE)
    mark_size = int(size * mark_ratio)
    mark = render_mark(mark_size)
    offset = ((size - mark_size) // 2, (size - mark_size) // 2)
    canvas.alpha_composite(mark, offset)
    if maskable:
        return canvas
    return rounded(canvas, int(size * 0.22))


def main():
    if not ICON_SVG.exists():
        raise SystemExit(f"missing {ICON_SVG}")
    if not EDGE.exists():
        raise SystemExit(f"missing {EDGE}")
    OUT.mkdir(exist_ok=True)
    compose(192, 0.62, False).save(OUT / "icon-192.png")
    compose(512, 0.62, False).save(OUT / "icon-512.png")
    compose(180, 0.62, False).save(OUT / "icon-180.png")
    compose(512, 0.46, True).save(OUT / "icon-maskable-512.png")
    print("wrote icons")


if __name__ == "__main__":
    main()
