"""Reproducibly package the three 6-bit palette slides as a VM-only floppy."""
from hashlib import sha256
from pathlib import Path
from subprocess import run
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parent
IMAGE = ROOT / 'ScreenOS.img'
CYLINDER = 512 * 18 * 2
LENGTH = 768 + 320 * 200


def assemble():
    with TemporaryDirectory(dir=ROOT) as temp:
        obj = Path(temp) / 'screen.o'
        binary = Path(temp) / 'sector.bin'
        run(['as', '--32', '-o', obj, ROOT / 'screen.S'], check=True)
        run(['ld', '-m', 'elf_i386', '-Ttext', '0x7c00', '-e', '_start',
             '--oformat', 'binary', '-o', binary, obj], check=True)
        sector = binary.read_bytes()
    if len(sector) != 512 or sector[510:] != b'\x55\xaa':
        raise ValueError('Bad boot sector')
    return sector


def frame(number):
    name = f'frame{number}.bin'
    path = ROOT / name
    if not path.is_file():
        path = ROOT.parent / name
    data = path.read_bytes()
    if len(data) != LENGTH or max(data[:768]) > 63:
        raise ValueError(f'Invalid VGA frame {name}')
    return data


def package():
    image = bytearray(CYLINDER * 80)
    image[:512] = assemble()
    for i in range(3):
        at = CYLINDER * (1 + 4*i)
        image[at:at + LENGTH] = frame(i)
    return bytes(image)


if __name__ == '__main__':
    data = package()
    IMAGE.write_bytes(data)
    print(f'{IMAGE.name}  {len(data):,} bytes  SHA256 {sha256(data).hexdigest()}')
