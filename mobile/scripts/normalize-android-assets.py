#!/usr/bin/env python3
"""Normalize Expo icon PNG for jimp-compact, keeping the original artwork."""
from pathlib import Path
from PIL import Image, ImageFile
import os

# Reject truncated or corrupted images instead of silently publishing broken assets.
ImageFile.LOAD_TRUNCATED_IMAGES = False
for path in [Path('assets/logo.png')]:
    with Image.open(path) as src:
        src.load()
        if src.width != src.height or src.width < 512 or src.height < 512:
            raise SystemExit(f'Android icon must be square and >=512 pixels: {path}')
        img = src.convert('RGBA' if 'A' in src.getbands() else 'RGB')
        if img.width > 1024:
            img = img.resize((1024, 1024), Image.Resampling.LANCZOS)
        output = path.with_suffix('.normalized.png')
        img.save(output, 'PNG', optimize=True)
    with Image.open(output) as verified:
        verified.verify()
    os.replace(output, path)
    print(f'Normalized {path} to standard PNG: {img.width}x{img.height}')
