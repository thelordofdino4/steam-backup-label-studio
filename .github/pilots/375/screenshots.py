from pathlib import Path
import os
from PIL import Image

assert os.environ['PILOT_HOST_TYPE'] == 'github-hosted'
folder = Path(os.environ['ProgramFiles(x86)']) / 'Steam/userdata/sbls-test-309/760/remote/2099309/screenshots'
folder.mkdir(parents=True, exist_ok=False)
for name, color in [('alpha', '#72a043'), ('beta', '#7531b8')]:
    Image.new('RGB', (64, 40), color).save(folder / f'309-{name}.png')
