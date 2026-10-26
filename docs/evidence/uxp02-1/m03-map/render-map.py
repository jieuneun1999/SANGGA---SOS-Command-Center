"""Render the public demo-area vector geometry into an attributed offline basemap."""
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

data = json.loads(Path('tmp/m03-map/geometry.json').read_text(encoding='utf-8'))
scale = 2
size = data['size']
image = Image.new('RGB', (size * scale, size * scale), '#071521')
draw = ImageDraw.Draw(image)
features = data['features']

def points(ring):
    return [(round(x * scale), round(y * scale)) for x, y in ring]

for layer, fill in [('landcover', '#0A1C29'), ('landuse', '#0C2130'), ('water', '#092D44'), ('building', '#142E40')]:
    for feature in features:
        if feature['layer'] != layer or feature['type'] != 3:
            continue
        for ring in feature['geometry']:
            if len(ring) >= 3:
                draw.polygon(points(ring), fill=fill)

for feature in features:
    if feature['layer'] == 'waterway':
        for ring in feature['geometry']:
            if len(ring) >= 2:
                draw.line(points(ring), fill='#15415A', width=2 * scale)

roads = [feature for feature in features if feature['layer'] == 'transportation' and feature['type'] == 2]
for casing in [True, False]:
    for feature in roads:
        kind = feature['properties'].get('class', '')
        if kind in ['rail', 'transit', 'aerialway', 'ferry']:
            continue
        width = 5 if kind in ['motorway', 'trunk'] else 4 if kind in ['primary', 'secondary'] else 2 if kind in ['tertiary', 'minor'] else 1
        color = '#315A73' if width >= 4 else '#24475D' if width == 2 else '#1A3548'
        for ring in feature['geometry']:
            if len(ring) >= 2:
                draw.line(points(ring), fill='#06101B' if casing else color,
                          width=(width + 3 if casing else width) * scale, joint='curve')

font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 12 * scale)
used = []
names = set()
for feature in features:
    if feature['layer'] not in ['transportation_name', 'place']:
        continue
    name = feature['properties'].get('name:en') or feature['properties'].get('name')
    if not name or name in names or len(name) > 34:
        continue
    ring = feature['geometry'][0]
    x, y = ring[len(ring) // 2]
    if not (45 < x < size - 140 and 30 < y < size - 30):
        continue
    if any(abs(x - px) < 145 and abs(y - py) < 65 for px, py in used):
        continue
    names.add(name)
    used.append((x, y))
    draw.text((x * scale, y * scale), name, font=font, fill='#7F9AAF', stroke_width=2 * scale, stroke_fill='#071521')

image = image.resize((size, size), Image.Resampling.LANCZOS)
image.quantize(colors=128, dither=Image.Dither.NONE).save(
    'apps/mobile/src/theme/assets/quezon-city-location-preview.png', optimize=True)
print(f'Rendered {size} × {size}; {len(roads)} road features, {len(used)} geographic labels')
