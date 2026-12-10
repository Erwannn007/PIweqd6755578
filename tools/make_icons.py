"""Génère les icônes PNG (pixel art 32x32 agrandi) sans dépendance externe."""
import zlib, struct, os, math

N = 32
SKY, SEA, SEA2 = (27, 42, 62), (59, 127, 192), (106, 168, 222)
G, G2, SAND, DIRT = (100, 165, 67), (74, 133, 48), (229, 208, 152), (125, 92, 58)
WALL, BEAM, ROOF, ROOF2, WIN, OUT = (236, 223, 189), (110, 74, 44), (168, 73, 58), (130, 52, 42), (255, 208, 96), (36, 24, 42)

def grid(pad):
    px = [[SEA for _ in range(N)] for _ in range(N)]
    for y in range(N):
        for x in range(N):
            if (x * 3 + y * 7) % 23 == 0: px[y][x] = SEA2
    cx, cy = 16, 18
    def diamond(r, col, oy=0):
        for y in range(N):
            for x in range(N):
                if abs(x - cx + 0.5) / 2 + abs(y - cy - oy + 0.5) <= r: px[y][x] = col
    s = 1 - pad
    diamond(9 * s + 1, DIRT, 2); diamond(9 * s + 1, SAND); diamond(7.5 * s, G)
    for (x, y) in [(9, 18), (22, 20), (13, 23), (20, 15)]: px[y][x] = G2
    # maison
    for y in range(13, 21):
        for x in range(12, 21): px[y][x] = WALL
    for x in range(12, 21): px[20][x] = BEAM; px[16][x] = BEAM
    for y in range(13, 21): px[y][12] = BEAM; px[y][20] = BEAM
    for y in range(17, 21):
        for x in range(15, 18): px[y][x] = BEAM
    px[14][14] = WIN; px[14][18] = WIN; px[15][14] = WIN; px[15][18] = WIN
    for i in range(6):
        for x in range(11 + i, 22 - i): px[12 - i][x] = ROOF if i % 2 == 0 else ROOF2
    # arbre
    for (x, y) in [(6, 15), (7, 15), (5, 16), (6, 16), (7, 16), (8, 16), (6, 17), (7, 17)]: px[y][x] = G2
    px[18][6] = BEAM; px[19][6] = BEAM
    return px

def png(path, size, pad=0.0):
    px = grid(pad)
    rows = b''
    for y in range(size):
        rows += b'\x00' + b''.join(bytes(px[y * N // size][x * N // size]) for x in range(size))
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(rows, 9)) + chunk(b'IEND', b'')
    open(path, 'wb').write(data)

out = os.path.join(os.path.dirname(__file__), '..', 'icons')
png(os.path.join(out, 'icon-192.png'), 192)
png(os.path.join(out, 'icon-512.png'), 512)
png(os.path.join(out, 'icon-maskable-512.png'), 512, 0.2)
png(os.path.join(out, 'apple-touch-icon.png'), 180)
print('ok')
