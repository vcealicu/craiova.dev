"""Writes public/img/logo.svg and logo-dark.svg, the mark beside the name as outlines.
Only needed when the logo changes: pip install fonttools brotli skia-pathops && python3 tools/logo.py"""
import pathlib, re
import pathops
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

root = pathlib.Path(__file__).resolve().parent.parent / "public"
font = TTFont(root / "fonts" / "handjet-latin-full-normal.woff2")
font = instantiateVariableFont(font, {"wght": 700, "ELSH": 2, "ELGR": 1})
glyphs, cmap, upm = font.getGlyphSet(), font.getBestCmap(), font["head"].unitsPerEm
size, x, d = 17 / upm * 1.32, 21.5, []
for ch in "craiova.dev":
    name = cmap[ord(ch)]
    # the typeface builds a letter from hundreds of little shapes, so merge them into one outline
    shape = pathops.Path()
    glyphs[name].draw(shape.getPen(glyphSet=glyphs))
    shape.simplify(fix_winding=True)
    pen = SVGPathPen(glyphs, ntos=lambda v: f"{v:.2f}".rstrip("0").rstrip("."))
    shape.draw(TransformPen(pen, (size, 0, 0, -size, x, 13.6)))
    d.append(pen.getCommands())
    x += glyphs[name].width * size
mark = re.search(r"<path.*(?=</svg>)", (root / "img" / "mark.svg").read_text()).group(0)
for file, ink in (("logo.svg", "#f0b32e"), ("logo-dark.svg", "#141a4a")):
    body = mark if file == "logo.svg" else mark.replace("#f0b32e", "#b3203c").replace("#d63a4c", "#f0b32e").replace("#f1f2f7", "#141a4a")
    (root / "img" / file).write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {x:.2f} 17" role="img" aria-label="craiova.dev">'
        f'<g shape-rendering="crispEdges">{body}</g><path fill="{ink}" d="{"".join(d)}"/></svg>\n')
