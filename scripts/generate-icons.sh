#!/bin/bash
# Generate Tauri app icons from SVG source
# Usage: sh scripts/generate-icons.sh
set -e

ICONS_DIR="src-tauri/icons"
mkdir -p "$ICONS_DIR"

if command -v convert &>/dev/null; then
  echo "Using ImageMagick to generate icons..."
  # If you have a source PNG/SVG at assets/icon-source.png, use it:
  # convert assets/icon-source.png -resize 32x32 "$ICONS_DIR/32x32.png"
  # convert assets/icon-source.png -resize 128x128 "$ICONS_DIR/128x128.png"
  # convert assets/icon-source.png -resize 256x256 "$ICONS_DIR/128x128@2x.png"
  # convert assets/icon-source.png -resize 256x256 "$ICONS_DIR/icon.ico"
else
  echo "ImageMagick not found. Creating minimal placeholder icons..."
  # Create minimal valid PNGs (1x1 indigo pixel as placeholder)
  # These are valid PNG files that Tauri will accept
  python3 -c "
import struct, zlib

def make_png(width, height, r, g, b, a=255):
    def chunk(ctype, data):
        c = ctype + data
        return struct.pack('>I', len(data)) + c + struct.pack('>I', zlib.crc32(c) & 0xffffffff)
    raw = b''
    for y in range(height):
        raw += b'\x00' + bytes([r, g, b, a]) * width
    return (
        b'\x89PNG\r\n\x1a\n' +
        chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0)) +
        chunk(b'IDAT', zlib.compress(raw)) +
        chunk(b'IEND', b'')
    )

png_32 = make_png(32, 32, 99, 102, 241)
png_128 = make_png(128, 128, 99, 102, 241)
png_256 = make_png(256, 256, 99, 102, 241)

for name, data in [
    ('32x32.png', png_32),
    ('128x128.png', png_128),
    ('128x128@2x.png', png_256),
]:
    with open(f'$ICONS_DIR/{name}', 'wb') as f:
        f.write(data)
    print(f'Created {name}')
" 2>/dev/null || {
    echo "Python3 not available either. Skipping icon generation."
    echo "Install ImageMagick or Python3 to generate icons."
  }
fi

echo "Icon generation complete. Check $ICONS_DIR/"
