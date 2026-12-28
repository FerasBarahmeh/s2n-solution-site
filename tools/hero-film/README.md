# Hero film

`source.png` (the owner's picture) → `plate.png` (text removed, canvas extended to 2:1) → 15 s loop.

    pip install numpy opencv-python-headless pillow      # and ffmpeg on the PATH
    python plate.py
    python film.py en.mp4
    python film.py --mirror ar.mp4                       # Arabic page: building on the left, sign readable
    python film.py --still 0                             # first frame = src/assets/images/hero-building.webp
    python film.py --mirror --still 0                    # = hero-building-rtl.webp

Encoding (`addroi` spends more quality on the sign; x is 1150 for en, 494 for ar):

    ffmpeg -i en.mp4 -vf "addroi=x=1150:y=240:w=340:h=280:qoffset=-1/6" -c:v libx264 -preset medium -crf 26 -pix_fmt yuv420p -movflags +faststart -g 60 ../../src/assets/video/hero-lg.mp4
    ffmpeg -i en.mp4 -vf "scale=1280:-2:flags=lanczos,addroi=x=740:y=152:w=224:h=184:qoffset=-1/6" (same options) ../../src/assets/video/hero-sm.mp4      # x is 316 for ar

What is written on the sign and when: `sign()` in `film.py`; its glow: `add_sign()`. `sora600.ttf` is Sora SemiBold (OFL, see src/fonts).
`lake.mjs` makes the sky for the background of the project pages (`tools/project-stage/city.mjs`). `mirror.mjs` mirrors an existing film without Python, less sharp than `film.py --mirror`.
