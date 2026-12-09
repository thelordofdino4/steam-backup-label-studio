import json
from pathlib import Path
from PIL import Image, ImageChops

root = Path("../evidence/case")
def measured(path, color, side, tolerance):
    im = Image.open(root / path).convert("RGB")
    # Accept the solid marker and its nearest resampling colors on the physical spine.
    masks = [band.point(lambda v, target=t: 255 if abs(v-target)<=tolerance else 0)
             for band,t in zip(im.split(), color)]
    mask = ImageChops.multiply(ImageChops.multiply(masks[0], masks[1]), masks[2])
    x0 = 0 if side == "left" else int(im.width*.85)
    x1 = int(im.width*.15) if side == "left" else im.width
    roi = mask.crop((x0,0,x1,im.height))
    box = roi.getbbox()
    assert box is not None, (path,side,"missing printed marker")
    x,y,r,b = box
    count=roi.histogram()[255]
    assert count>=6, (path,side,count)
    return {"size":im.size, "pixels":count, "bounds":[(x+x0)/im.width,y/im.height,(r+x0)/im.width,b/im.height]}
result = {}
for label,side,color in [("left-text","left",(239,8,175)),("right-text","right",(9,239,113)),
                         ("left-art","left",(248,160,13)),("right-art","right",(4,192,243))]:
    tolerance = 3 if label.endswith("-art") else 15
    preview=measured("tray-preview.png",color,side,tolerance)
    output=measured("export.png",color,side,tolerance)
    delta=[abs(a-b) for a,b in zip(preview["bounds"],output["bounds"])]
    result[label]={"preview":preview,"export":output,"delta":delta}
    print(label,result[label],flush=True)
    # Preview edge quantization, font hinting and border. The baseline error is >25% of tray height.
    assert max(delta)<.015, (side,delta)
(root/"pixel-comparison.json").write_text(json.dumps(result,indent=2))
