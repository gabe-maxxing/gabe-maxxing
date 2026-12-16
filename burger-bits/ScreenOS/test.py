"""Static checks, including a model of the BIOS track reads and VGA writes."""
import sys
sys.dont_write_bytecode = True
from build import IMAGE, package, frame

disk = IMAGE.read_bytes()
assert disk == package(), 'Build differs from source'
assert len(disk) == 1_474_560
assert disk[:5] == bytes.fromhex('ea 05 7c 00 00')
assert disk[510:512] == bytes.fromhex('55 aa')
assert disk[:512].count(b'\xcd\x13') == 2  # read and reset
assert bytes.fromhex('b8 12 02') in disk[:512]  # 18 sectors
assert bytes.fromhex('b8 13 00 cd 10') in disk[:512]  # mode 13h
assert bytes.fromhex('b9 00 03 f3 6e') in disk[:512]  # 768 DAC bytes
assert bytes.fromhex('b9 00 7d f3 a5') in disk[:512]  # 32000 words
assert bytes.fromhex('3d 92 00') in disk[:512]  # 146 ticks

ch, head, reads = 1, 0, 0
for slot in range(3):
    page = bytearray(65536)
    offset = 0
    while True:
        size = 512 if offset == 64512 else 18*512
        start = (ch * 2 + head) * 18 * 512
        assert offset + size <= 65536, 'DMA boundary crossed'
        page[offset:offset+size] = disk[start:start+size]
        reads += 1
        head ^= 1
        if not head:
            ch += 1
            if offset == 64512:
                break
        offset += 18*512
    art = frame(slot)
    assert page[:768] == art[:768] and max(page[:768]) <= 63
    assert page[768:64768] == art[768:]
    assert len(set(art[768:])) > 1, 'Slide has no contrast'
    assert not any(page[64768:])
assert len(set(frame(i) for i in range(3))) == 3
assert (ch, head, reads) == (13, 0, 24)
print('PASS: reproducible build, boot header, 24 simulated track reads, 3 VGA frames.')
