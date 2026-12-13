import json
import math
import sys
from PIL import Image, ImageChops

a, b = [Image.open(path).convert("RGBA") for path in sys.argv[1:3]]
assert a.size == b.size
w, h = a.size
channels = ImageChops.difference(a, b).split()
mask = channels[0]
for channel in channels[1:]:
    mask = ImageChops.lighter(mask, channel)
results = []
for left, top, right, bottom in json.loads(sys.argv[3]):
    x, y = max(0, math.floor(left*w)-3), max(0, math.floor(top*h)-3)
    end_x, end_y = min(w, math.ceil(right*w)+3), min(h, math.ceil(bottom*h)+3)
    roi = mask.crop((x, y, end_x, end_y))
    bounds = roi.getbbox()
    assert bounds, (x, y, end_x, end_y)
    l, t, r, btm = bounds
    assert r-l >= 0.65*(right-left)*w and btm-t >= 0.65*(bottom-top)*h
    results.append(dict(count=sum(roi.histogram()[1:]), box=[x+l, y+t, x+r-1, y+btm-1]))
    mask.paste(0, (x, y, end_x, end_y))
assert mask.getbbox() is None, mask.getbbox()
print(json.dumps(results))
