"""Build 1420x1000 'contain' canvases for the dec28-newyear-week pack (posted 2026-12-27)."""
from PIL import Image
import make_contain_dec26 as m  # reuses contain(); re-running its module-level calls is harmless

o = lambda n: Image.open(m.OP / n)
bm = o("windsor-bucketman-xmas-2026.jpg");        m.contain([bm.crop((0, 0, 803, 292))], "windsor-bucketman-contain.jpg", dx=-40, dy=-30)
ab = o("20261201-movie-angrybirds3.jpg");         m.contain([ab.crop((0, 120, 1000, 1400))], "angrybirds3-contain.jpg", dy=-10)
m.contain([o("20261201-greenpower-hike.jpg")], "greenpower-hike-contain.jpg", scale_w=0.62, dx=-40, dy=-30)
m.contain([o("20261130-hkbpe-60th-a.jpg")], "hkbpe-60th-contain.jpg", dx=-50, dy=-30)
sj = o("st-johns-ny-thanksgiving-2027.jpg");      m.contain([sj.crop((0, 0, 993, 900))], "stjohns-ny-contain.jpg", dy=-10)
hk = o("hkfa-start-the-year-camp-2027.jpg");      m.contain([hk.crop((584, 24, 1378, 764))], "hkfa-newyear-contain.jpg", dx=-30, dy=-20)
