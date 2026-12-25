"""Cover the lowest part of a bundled 360-degree photograph with a plain cap, or blur a passer-by's face in it.

Some 360-degree photographs carry, at the very bottom of the view, the photographer's own face, a companion, a tripod or a
signature. Looking at the pictures (see data/photo_review.json) decided which of them keep their place only with that part
covered. The entries under "cover" in data/photo_review.json name the file, where the cap starts ("from": a fraction of the
height, measured from the top), any faces to blur ("blur": boxes as fractions of width and height, [left, top, right, bottom];
used where one passer-by walks close to the camera and everybody else is small), and the note that the viewer shows with the
credit. The licence of these photographs (CC BY-SA) allows
changes as long as they are stated, which the note does.

    python3 tools/pano_cover.py            # applies every entry; safe to run again
    python3 tools/pano_cover.py --check    # only reports what it would do

A changed file is remembered by its checksum in data/pano_cover.done.json, so a second run leaves it alone instead of
saving the JPEG once more. A freshly downloaded file has another checksum and is changed again.

Run it after tools/bake_photos.py has written the files and before tools/clean_photos.mjs.
"""
import hashlib
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def blur(im, boxes):
    """Blur each box beyond recognition: a strong blur of the picture shows through a soft-edged ellipse."""
    w, h = im.size
    soft = im.resize((max(1, w // 24), max(1, h // 24)), Image.BOX).resize((w, h), Image.BILINEAR).filter(ImageFilter.GaussianBlur(6))
    mask = Image.new('L', (w, h), 0)
    draw = ImageDraw.Draw(mask)
    for x0, y0, x1, y1 in boxes:
        draw.ellipse([x0 * w, y0 * h, x1 * w, y1 * h], fill=255)
    return Image.composite(soft, im, mask.filter(ImageFilter.GaussianBlur(3)))


def cover(path, start, boxes=(), feather=0.02):
    im = Image.open(path).convert('RGB')
    w, h = im.size
    if boxes:
        im = blur(im, boxes)
    if start is None or start >= 1:
        im.save(path, quality=86, optimize=True, progressive=True)
        return w, h, h
    y0 = int(h * start)
    f = max(2, int(h * feather))
    # the ground just above the cap, averaged, is the colour of the cap; it darkens a little towards the lowest point
    r, g, b = im.crop((0, max(0, y0 - int(h * 0.05)), w, y0)).resize((1, 1), Image.BOX).getpixel((0, 0))
    column = Image.new('RGB', (1, h))
    alpha = Image.new('L', (1, h), 0)
    cp, ap = column.load(), alpha.load()
    for y in range(h):
        k = 1 - 0.35 * max(0.0, (y - y0) / max(1, h - y0))
        cp[0, y] = (int(r * k), int(g * k), int(b * k))
        ap[0, y] = 0 if y < y0 - f else 255 if y >= y0 else int(255 * (y - (y0 - f)) / f)
    out = Image.composite(column.resize((w, h)), im, alpha.resize((w, h)))
    out.save(path, quality=86, optimize=True, progressive=True)
    return w, h, y0


def main():
    check = '--check' in sys.argv
    with open(os.path.join(ROOT, 'data', 'photo_review.json'), encoding='utf-8') as fh:
        review = json.load(fh)
    todo = review.get('cover', [])
    if not todo:
        print('nothing to cover')
        return
    done_file = os.path.join(ROOT, 'data', 'pano_cover.done.json')
    done = json.load(open(done_file, encoding='utf-8')) if os.path.isfile(done_file) else {}
    sha = lambda p: hashlib.sha1(open(p, 'rb').read()).hexdigest()
    for e in todo:
        path = os.path.join(ROOT, e['f'])
        if not os.path.isfile(path):
            print('not bundled, skipped:', e['f'])
            continue
        start, boxes = e.get('from'), e.get('blur', [])
        if done.get(e['f']) == sha(path):
            print('already changed, left alone:', e['f'])
            continue
        if check:
            print('would change', e['f'], '| cap from', start, '| faces blurred', len(boxes))
            continue
        w, h, y0 = cover(path, None if start is None else float(start), boxes)
        done[e['f']] = sha(path)
        with open(done_file, 'w', encoding='utf-8') as fh:
            json.dump(done, fh, indent=1)
        print('%s: %s%d face(s) blurred' % (e['f'], '' if start is None else 'covered below row %d of %d (%.0f degrees below the horizon), ' % (y0, h, (float(start) - 0.5) * 180), len(boxes)))


if __name__ == '__main__':
    main()
