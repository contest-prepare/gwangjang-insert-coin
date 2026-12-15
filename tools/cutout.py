"""Gemini가 마젠타 배경으로 그린 인물 그림에서 배경을 지우고 크기를 줄인다.
사용: python tools/cutout.py <입력.png> <출력.png> <최대높이> [hue_shift_deg]
hue_shift_deg를 주면 색상을 돌려 다른 색 진영 그림을 만든다(빨강 -> 파랑은 약 215).
"""
import sys, colorsys
from PIL import Image

src, dst, max_h = sys.argv[1], sys.argv[2], int(sys.argv[3])
shift = float(sys.argv[4]) if len(sys.argv) > 4 else 0.0

im = Image.open(src).convert('RGBA')
px = im.load()
w, h = im.size
for y in range(h):
    for x in range(w):
        r, g, b, a = px[x, y]
        # 마젠타 계열(빨강과 파랑이 높고 초록이 낮음)은 투명으로
        if r > 150 and b > 150 and g < 120 and abs(r - b) < 90:
            px[x, y] = (0, 0, 0, 0)
            continue
        if shift:
            hh, ll, ss = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
            if ss > 0.45 and (hh < 0.035 or hh > 0.95):  # 빨간 옷 부분만 돌린다
                hh = (hh + shift / 360.0) % 1.0
                r2, g2, b2 = colorsys.hls_to_rgb(hh, ll, ss)
                px[x, y] = (int(r2 * 255), int(g2 * 255), int(b2 * 255), a)
bbox = im.getbbox()
if bbox:
    im = im.crop(bbox)
ratio = max_h / im.size[1]
im = im.resize((max(1, round(im.size[0] * ratio)), max_h), Image.LANCZOS)
im.save(dst, optimize=True)
print(dst, im.size)
