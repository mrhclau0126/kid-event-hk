"""Build 1420x1000 'contain' canvases for the jan02-sat pack (posted 2027-01-01)."""
from PIL import Image
import make_contain_dec26 as m  # reuses contain(); re-running its module-level calls is harmless

o = lambda n: Image.open(m.OP / n)
dn = o("20261228-amo-dino-exhibition-2026.jpg");  m.contain([dn.crop((0, 0, 933, 1290))], "amo-dino-contain.jpg", dx=-40, dy=-20)
lt = o("20261230-hkmh-lantau-exh.jpg");           m.contain([lt.crop((0, 0, 990, 1300))], "hkmh-lantau-contain.jpg", dx=-40, dy=-20)
m.contain([o("20270101-hkfa-25a-exhib.jpg")], "hkfa-25a-contain.jpg", dx=-40, dy=-30)
cc = o("20270101-cheungchau-detective.jpg");      m.contain([cc.crop((0, 0, 724, 930))], "cheungchau-detective-contain.jpg", dx=-40, dy=-20)
