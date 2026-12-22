"""Build a QA contact sheet from actual offline screenshots; never retouch game frames.

Run check-chrono-exposure.mjs on the old and new standalone builds first.
Usage: python scripts/make-chrono-comparison.py [old-folder] [new-folder] [output.png]
Requires Pillow. Windows fonts are supported.
"""
from pathlib import Path
import json
import sys
from PIL import Image, ImageDraw, ImageFont


def font(size, bold=False, mono=False):
    choices = (
        ["DejaVuSansMono.ttf", "consola.ttf"] if mono else
        ["DejaVuSans-Bold.ttf", "segoeuib.ttf"] if bold else
        ["DejaVuSans.ttf", "segoeui.ttf"]
    )
    for name in choices:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    raise RuntimeError("Install DejaVu Sans, or use Segoe UI and Consolas on Windows.")


root = Path(__file__).resolve().parents[1]
old = Path(sys.argv[1]) if len(sys.argv) > 1 else root / "evidence/chrono-overhaul-baseline"
new = Path(sys.argv[2]) if len(sys.argv) > 2 else root / "evidence/chrono-overhaul"
out = Path(sys.argv[3]) if len(sys.argv) > 3 else new / "chrono-comparison.png"
version = json.loads((root / "package.json").read_text())["version"]
bg, ink, muted, cyan, lilac = "#080c16", "#ebf0f4", "#a8b6c8", "#63e4ee", "#a997f1"
w, h = 1600, 786
sheet = Image.new("RGB", (w, h), bg)
d = ImageDraw.Draw(sheet)
f_tag, f_meta = font(17, mono=True), font(15, mono=True)
f_head, f_sub, f_label = font(41, bold=True), font(23, bold=True), font(19)


def label(x, y, value, face, color=ink):
    d.text((x, y), value, font=face, fill=color, anchor="lt")


def still(folder, name):
    with Image.open(folder / (name + ".png")) as src:
        return src.convert("RGB")


def mount(src, box, size):
    raster = src.crop(box) if box else src
    return raster.resize(size, Image.Resampling.NEAREST)


def low_pass(folder):
    stats = json.loads((folder / "chrono-fx-proof.json").read_text())
    return stats["filters"][0]


label(24, 24, "JUDGEMENT DAY   /   КАССЕТА I", f_tag, cyan)
label(24, 52, "Как изменился Хроно", f_head)
label(1154, 32, "СРАВНЕНИЕ  /  01", f_tag, muted)
label(1154, 60, "Коридор наблюдения", f_sub)
d.line((24, 110, w - 24, 110), fill="#344252")
for i, (folder, name, color, build) in enumerate([
    (old, "До", lilac, "0.8.3"), (new, "После", cyan, version)
]):
    x = 24 + 784 * i
    d.rectangle((x, 128, x + 3, 147), fill=color)
    label(x + 12, 128, name, f_sub)
    label(x + 102, 132, "v" + build + "  •  ФНЧ " + str(low_pass(folder)) + " Гц", f_meta, muted)
    shot = still(folder, "03-exposure")
    sheet.paste(mount(shot, None, (768, 432)), (x, 162))
    d.line((x, 594, x + 767, 594), fill=color)

label(24, 618, "В НОВОЙ СБОРКЕ", f_tag, cyan)
label(24, 655, "Нажать K", f_sub)
label(24, 691, "Удерживать", f_sub)
label(24, 727, "Отпустить", f_sub)
for y, text in [(660, "От Марата расходится кольцо."), (696, "Мир идёт вчетверо медленнее; силуэты отмечают пройденный путь."),
                (732, "Обычный свет и темп возвращаются.")]:
    label(210, y, text, f_label, muted)
d.line((1118, 620, 1118, 752), fill="#344252")
label(1142, 641, "ИСТОЧНИК", f_tag, muted)
label(1142, 675, "Кадры из автономных сборок.", f_label)
label(1142, 708, "Один чекпойнт, одинаковый ввод.", f_label)
out.parent.mkdir(parents=True, exist_ok=True)
sheet.save(out, optimize=True)
print(out)
