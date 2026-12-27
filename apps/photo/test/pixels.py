# python3 test/pixels.py <picture> [x,y ...]  ->  size and colors, as JSON
import sys, json; from PIL import Image, ImageStat
i = Image.open(sys.argv[1]); r = i.convert('RGBA'); m = ImageStat.Stat(r).mean
print(json.dumps({'w': i.width, 'h': i.height, 'mode': i.mode, 'format': i.format, 'mean': m, 'at': [r.getpixel(tuple(map(int, p.split(',')))) for p in sys.argv[2:]]}))
