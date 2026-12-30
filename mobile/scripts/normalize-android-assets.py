#!/usr/bin/env python3
"""Normalize Expo icon PNG for jimp-compact, keeping the original artwork."""
from pathlib import Path
from PIL import Image, ImageFile
import os

# The checked-in legacy icon contains malformed PNG scanline metadata. Decode
# permissively, but reject significant black-fill corruption before publishing.
ImageFile.LOAD_TRUNCATED_IMAGES = True
for path in [Path('assets/logo.png')]:
    with Image.open(path) as src:
        src.load()
        if src.width != src.height or src.width < 512 or src.height < 512:
            raise SystemExit(f'Android icon must be square and >=512 pixels: {path}')
        img = src.convert('RGBA' if 'A' in src.getbands() else 'RGB')
        sample = img.convert('RGB').resize((64,64), Image.Resampling.BILINEAR)
        black = sum(1 for pixel in sample.getdata() if max(pixel) < 3)
        if black > 82:
            raise SystemExit(f'Icon source is damaged: {black}/4096 black sample pixels')
        if img.width > 1024:
            img = img.resize((1024, 1024), Image.Resampling.LANCZOS)
        output = path.with_suffix('.normalized.png')
        img.save(output, 'PNG', optimize=True)
    with Image.open(output) as verified:
        verified.verify()
    os.replace(output, path)
    print(f'Normalized {path} to standard PNG: {img.width}x{img.height}')
