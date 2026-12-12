"""Regenerate the checked-in OFL subsets after upgrading @expo-google-fonts/noto-sans."""
import subprocess
from pathlib import Path
from fontTools.ttLib import TTFont

root = Path('node_modules/@expo-google-fonts/noto-sans')
target = Path('assets/fonts')
target.mkdir(exist_ok=True)
Path('public/NotoSans-OFL.txt').write_text(''.join(line.rstrip() + '\n' for line in (root / 'LICENSE_FONT').read_text().splitlines()))
for face in ['400Regular', '500Medium', '600SemiBold', '700Bold']:
    filename = 'NotoSans_' + face + '.ttf'
    path = target / filename
    subprocess.run(['pyftsubset', str(root / face / filename),
                    '--unicodes=U+0000-00FF,U+0300-036F,U+0400-052F,U+2000-206F,U+20BD,U+2116,U+2190-21FF',
                    '--layout-features=*', '--output-file=' + str(path)], check=True)
    with TTFont(path) as font:
        assert all(ord(c) in font.getBestCmap() for c in 'ҮүӨөҺһЁёБуряад')
