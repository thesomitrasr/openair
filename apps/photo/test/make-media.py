# python3 test/make-media.py <folder>  ->  the pictures the tests use. Needs Pillow.
import sys, math, random; from PIL import Image, ImageDraw, ImageFilter
o = sys.argv[1] + '/'; random.seed(3); W, H = 1600, 1200
im = Image.new('RGB', (W, H)); d = ImageDraw.Draw(im)
for y in range(H):
    t = y / H; d.line([(0, y), (W, y)], fill=(int(70+110*t), int(110+60*t), int(150+5*t)) if y < 720 else (int(52+30*(t-.6)), int(78+45*(t-.6)), 60))
d.ellipse((1120, 170, 1300, 350), fill=(236, 214, 150))
for k, (b, col) in enumerate([(640, (74, 98, 112)), (700, (48, 80, 82))]):
    d.polygon([(0, 760)] + [(x, b - 120*abs(math.sin(x/(230+60*k)+k)) - 20*math.sin(x/37)) for x in range(0, W+1, 10)] + [(W, 760)], fill=col)
for i in range(500):
    x = random.randrange(W); y = random.randrange(760, H); d.line([(x, y), (x+random.randrange(-6, 6), y-random.randrange(8, 30))], fill=(60+random.randrange(40), 100+random.randrange(40), 62), width=2)
im = im.filter(ImageFilter.GaussianBlur(1.2)); ImageDraw.Draw(im).ellipse((480, 250, 512, 282), fill=(20, 20, 20)); im.save(o + 'Hills.jpg', quality=92)
c = Image.new('RGB', (900, 900), (245, 245, 243)); d = ImageDraw.Draw(c); d.ellipse((250, 250, 650, 650), fill=(200, 60, 50)); d.rectangle((420, 150, 470, 270), fill=(80, 60, 30)); c.filter(ImageFilter.GaussianBlur(1)).save(o + 'Apple.png')
Image.effect_noise((6000, 4000), 60).convert('RGB').save(o + 'Big.jpg', quality=80)
Image.merge('RGB', [Image.effect_noise((900, 600), 160) for _ in range(3)]).save(o + 'Confetti.png')
