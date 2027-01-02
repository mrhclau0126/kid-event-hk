"""Build 1420x1000 'contain' canvases for the jan03-sun pack (posted 2027-01-02)."""
from PIL import Image
import make_contain_dec26 as m  # reuses contain(); re-running its module-level calls is harmless

o = lambda n: Image.open(m.OP / n)
d2 = o("20261228-d2place-snow-2026.jpg");         m.contain([d2.crop((0, 0, 1081, 625))], "d2place-snow-contain.jpg", dx=-40, dy=-20)
m.contain([o("20261201-kfbg-winter.jpg")], "kfbg-winter-contain.jpg", dx=-40, dy=-20)
m.contain([o("20261228-central-market-ice-2026.jpg")], "central-market-ice-contain.jpg", scale_w=0.62, dx=-40, dy=-20)
m.contain([o("20261201-taitong-ecopark.jpg")], "taitong-ecopark-contain.jpg", dx=-50, dy=-30)
