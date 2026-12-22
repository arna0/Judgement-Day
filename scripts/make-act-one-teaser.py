"""Assemble the deterministic Act I capture without resampling its pixel art.

Run capture-act-one-teaser.mjs first. Pillow and FFmpeg are optional tooling for releases,
not dependencies of the game. A genuine game frame is always full-screen in a shot;
only the alternate-implant identifier and a typographic title card are added.
"""
import argparse
from array import array
import hashlib
import json
from pathlib import Path
import math
import os
import shutil
import random
import subprocess
import tempfile
import wave

from PIL import Image, ImageDraw, ImageFont

STORY_ORDER = [
    "archive", "tape", "wide", "eye", "medical", "street", "kiosk", "ada-in", "ada-need",
    "threshold", "airlock", "watch", "catwalk", "return", "warden", "blast", "runout",
]
# All dialogue comes from the live client. Only the alternate implant take is labeled.
CAPTIONS = {"return": ("КОНТУР Б", "БЕРСЕРК-М2")}
WIDTH, HEIGHT, SCALE, AUDIO_RATE = 384, 216, 3, 48000
INK = (222, 226, 226)
COOL = (152, 211, 225)
AMBER = (226, 164, 119)
def local_font(bold):
    override = os.environ.get("JD_TEASER_FONT_BOLD" if bold else "JD_TEASER_FONT")
    candidates = [override, "/usr/share/fonts/truetype/dejavu/" + ("DejaVuSansMono-Bold.ttf" if bold else "DejaVuSansMono.ttf"),
                  str(Path(os.environ.get("WINDIR","C:/Windows"))/"Fonts"/("consolab.ttf" if bold else "consola.ttf")),
                  "/System/Library/Fonts/Menlo.ttc"]
    return next((v for v in candidates if v and Path(v).is_file()), "DejaVuSansMono-Bold.ttf" if bold else "DejaVuSansMono.ttf")
BOLD, BOOK = local_font(True), local_font(False)


def pixel_font(size, bold=False):
    return ImageFont.truetype(BOLD if bold else BOOK, size)


def flash_cap(tag, tick, count):
    name, line = CAPTIONS[tag]
    op = max(0, min(1, tick / 7, (count - tick - 1) / 9))
    layer = Image.new("RGBA", (WIDTH, HEIGHT), (0, 0, 0, 0))
    ink = ImageDraw.Draw(layer)
    w = int(max(ink.textlength(name, font=pixel_font(8, True)), ink.textlength(line, font=pixel_font(6))) + 14)
    x, y = (WIDTH-w)//2, 5  # between REC and the case button; never hide the held item
    ink.rectangle((x, y, x + w, y + 22), fill=(8, 14, 23, int(215 * op)))
    ink.line((x, y, x, y + 22), fill=(*AMBER, int(247 * op)), width=1)
    ink.text((x + 6, y + 2), name, font=pixel_font(8, True), fill=(*INK, int(245 * op)))
    ink.text((x + 6, y + 13), line, font=pixel_font(6), fill=(*COOL, int(240 * op)))
    return layer.resize((WIDTH * SCALE, HEIGHT * SCALE), resample=Image.Resampling.NEAREST)


def title_card(n, total, cursor):
    base = Image.new("RGB", (WIDTH, HEIGHT), (7, 9, 17))
    ink = ImageDraw.Draw(base)
    strength = min(1, n / 9, max(0, (total - n + 6) / 17))
    def tone(c, weight=1):
        return tuple(max(0, min(255, round(x * weight * strength + 10))) for x in c)
    rng = random.Random(93515)
    for i in range(176):
        x, y = rng.randrange(11, 370), rng.randrange(18, 196)
        if i % 5:
            ink.line((x, y, x+rng.randrange(1, 4), y), fill=tone((31, 40, 50), 0.52))
    for y in range(18, 203, 3):
        ink.line((0, y, 383, y), fill=(9, 12, 21))
    ink.rectangle((15, 19, 368, 195), outline=tone((47, 62, 77), .9), width=1)
    for a, b, dx, dy in [(15, 19, 1, 1), (368, 19, -1, 1), (15, 195, 1, -1), (368, 195, -1, -1)]:
        ink.line((a, b, a+dx*10, b), fill=tone(COOL, .53))
        ink.line((a, b, a, b+dy*5), fill=tone(COOL, .53))
    ink.rectangle((26, 29, 29, 32), fill=tone(AMBER, .88))
    ink.text((34, 26), "TAPE 01   /   STOP", font=pixel_font(6, True), fill=tone((130, 164, 176)))
    ink.text((356, 26), "ДЕЛО 04-16", anchor="ra", font=pixel_font(6), fill=tone((130, 164, 176)))
    ink.text((194, 101), "JUDGEMENT DAY", anchor="mm", font=pixel_font(29, True), fill=tone((45, 101, 132), .66))
    ink.text((192, 100), "JUDGEMENT DAY", anchor="mm", font=pixel_font(29, True), fill=tone(INK))
    ink.line((93, 125, 291, 125), fill=tone((94, 139, 162), .70), width=1)
    ink.line((167, 125, 216, 125), fill=tone(AMBER, .8), width=1)
    ink.text((192, 144), "КАССЕТА I  /  ФИЛЬТР", anchor="mm", font=pixel_font(12, True), fill=tone(COOL))
    ink.text((192, 173), cursor, anchor="mm", font=pixel_font(6), fill=tone((120, 148, 161), .80))
    if n < 10:
        # A single restrained tape join, not flashing the full display.
        for j in range(4):
            y = 50 + ((9-n)*13+j*27) % 111
            x = 21+j*18+2*n
            ink.line((x, y, x+33+j*39, y), fill=tone((136, 133, 152), .23))
    return base.resize((WIDTH*SCALE, HEIGHT*SCALE), resample=Image.Resampling.NEAREST)


def read_wave(path):
    with wave.open(str(path), "rb") as inp:
        assert (inp.getframerate(), inp.getsampwidth(), inp.getnchannels()) == (AUDIO_RATE, 2, 1), path
        a = array("h")
        a.frombytes(inp.readframes(inp.getnframes()))
        return a


def audio_slice(source, start, length, edge=340):
    output = array("h")
    start = max(0, round(start * AUDIO_RATE))
    min_end = min(len(source), start+length)
    for i in range(start, min_end):
        a = min(1, (i-start)/edge, (start+length-i-1)/edge)
        sample = source[i]*a
        # Boost gentle original Foley, with a limit; no music or effects get inserted over the game sound.
        output.append(round(math.tanh(sample/5000)*18800))
    if len(output) < length:
        output.extend(array("h", [0]) * (length - len(output)))
    return output


def assemble(source, dest):
    manifest = json.loads((source/"capture.json").read_text())
    checksum = hashlib.sha256(Path(manifest["source"]).read_bytes()).hexdigest()
    assert checksum == manifest["sourceHash"], "captured game build changed"
    fps = manifest["rate"]
    assert fps == 30
    clips = manifest["clips"]
    assert manifest.get("caseId") == "filter-04-16" and not manifest.get("quick"), "must use a genuine Filter capture"
    order = STORY_ORDER
    missing = set(order) - {c["tag"] for c in clips}
    assert not missing, f"missing live shots: {sorted(missing)}"
    total_frame_count = 0
    title_frames = 79
    montage_sound = array("h")
    sound = {take: read_wave(source/(take+".wav")) for take in set(c["take"] for c in clips)}
    with tempfile.TemporaryDirectory(prefix="jd-teaser-mux-") as tmp:
        tmp = Path(tmp)
        for tag in order:
            for c in [one for one in clips if one["tag"] == tag]:
                for frame in range(c["frames"]):
                    origin = source/c["directory"]/f"{frame:05d}.png"
                    final = tmp/f"{total_frame_count:05d}.png"
                    if tag in CAPTIONS and 4 <= frame <= 78:
                        im = Image.open(origin).convert("RGBA")
                        im.alpha_composite(flash_cap(tag,frame-4,min(c["frames"],79)-4))
                        im.convert("RGB").save(final)
                    else:
                        try:
                            os.link(origin, final)
                        except OSError:
                            shutil.copyfile(origin, final)
                    total_frame_count += 1
                montage_sound.extend(audio_slice(sound[c["take"]], c["first"], c["frames"]*AUDIO_RATE//fps))

        # Let the final real VHS/stop transient resolve and keep the title quiet:
        # a second synthetic REC click would misrepresent the game's ending.
        montage_sound.extend(array("h",[0])*(title_frames*AUDIO_RATE//fps))
        for i in range(title_frames):
            title_card(i, title_frames, "АРХИВ 04-16  /  АКТ I").save(tmp/f"{total_frame_count:05d}.png")
            total_frame_count += 1
        runtime = total_frame_count / fps
        assert 32 <= runtime <= 45, runtime
        assert max(abs(x) for x in montage_sound) > 1100, "no original WebAudio in the mix"
        with wave.open(str(tmp/"mix.wav"), "wb") as f:
            f.setnchannels(1)
            f.setsampwidth(2)
            f.setframerate(AUDIO_RATE)
            f.writeframes(montage_sound.tobytes())

        dest.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run([
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "warning", "-framerate", str(fps), "-i", str(tmp/"%05d.png"),
            "-i", str(tmp/"mix.wav"), "-map", "0:v:0", "-map", "1:a:0", "-c:v", "libx264",
            "-preset", "fast", "-threads", "4", "-crf", "17", "-maxrate", "2250k", "-bufsize", "4500k",
            "-vf", "format=yuv420p", "-af", "volume=3.6,alimiter=limit=0.84:level=0:latency=1", "-ar", "48000", "-c:a", "aac", "-b:a", "112k", "-movflags", "+faststart",
            "-metadata", "title=Judgement Day — Кассета I: Фильтр", "-metadata", "comment=Live offline game capture, original procedural audio",
            str(dest)
        ], check=True)
        print(f"{runtime:.2f} seconds, {total_frame_count} frames, {dest.stat().st_size:,} bytes, build {checksum}")
        timestamp = 0
        for tag in order:
            frames = sum(c["frames"] for c in clips if c["tag"] == tag)
            print(f"{timestamp:05.2f}s {tag} {frames/fps:04.2f}s")
            timestamp += frames/fps


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    a = parser.parse_args()
    assemble(a.source.resolve(), a.output.resolve())
