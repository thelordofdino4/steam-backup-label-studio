from pathlib import Path
from PIL import Image, ImageDraw
import hashlib, json, sys, zipfile, struct

mode, fn = sys.argv[1:3]
digest = lambda data: hashlib.sha256(data).hexdigest()
if mode == 'create':
    im = Image.new('RGBA', (1400, 1200))
    ImageDraw.Draw(im).rectangle((220, 330, 1079, 859), fill=(39, 184, 113, 255))
    im.save(fn)
elif mode == 'png':
    im = Image.open(fn).convert('RGBA')
    pixels = im.tobytes()
    print(json.dumps(dict(width=im.width, height=im.height, rgba=digest(pixels), markerPixels=sum(n for n, c in im.getcolors(im.width*im.height) if c == (39, 184, 113, 255)))))
elif mode == 'package':
    with zipfile.ZipFile(fn) as archive:
        assert archive.testzip() is None
        project = json.loads(archive.read('project.json'))
        manifest = json.loads(archive.read('manifest.json'))
        is_case = project.get('projectType') == 'caseInsert'
        cover = project['caseInsert']['templates']['cover'] if is_case else project
        size = cover['titleArtwork']['imageSize']
        assert (size['width'],size['height']) == (1400,1200), size
        assert size['contentBounds'] == dict(x=220,y=330,width=860,height=530), size
        marker = digest(Path(sys.argv[3]).read_bytes())
        pointer = ('/caseInsert/templates/cover' if is_case else '') + '/titleArtwork/imageDataUrl'
        assert any(b['pointer'] == pointer and b['assetId'] == 'sha256:'+marker for b in manifest['bindings'])
        assert any(digest(archive.read(n)) == marker for n in archive.namelist() if n.startswith('assets/'))
        print(json.dumps(dict(asset=marker, pointer=pointer, size=size, sha256=digest(Path(fn).read_bytes()))))

elif mode == 'damage':
    data = bytearray(Path(fn).read_bytes())
    with zipfile.ZipFile(fn) as archive:
        asset = next(i for i in archive.infolist() if i.filename.startswith('assets/'))
        name, extra = struct.unpack_from('<HH', data, asset.header_offset + 26)
        offset = asset.header_offset + 30 + name + extra + asset.compress_size // 2
        data[offset] ^= 1
    assert not Path(sys.argv[3]).exists()
    Path(sys.argv[3]).write_bytes(data)
