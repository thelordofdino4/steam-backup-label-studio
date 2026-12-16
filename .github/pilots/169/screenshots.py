from pathlib import Path
import os, sys
from PIL import Image

assert os.environ['PILOT_HOST_TYPE'] == 'github-hosted'
folder = Path(os.environ['ProgramFiles(x86)']) / 'Steam/userdata/sbls-test-169/760/remote/2099169/screenshots'
folder.mkdir(parents=True, exist_ok=False)
Image.new('RGB', (1920, 1080), '#72a043').save(folder / '169-wide.png')
Image.new('RGBA', (360, 800), (128, 48, 82, 127)).save(folder / '169-tall.png')
Image.new('RGB', (640, 480), '#505ea8').save(Path(os.environ['RUNNER_TEMP']) / '169-custom.png')
