"""Draws the share image for every page into public/img/og/, from tools/og.html.
Run it after adding a skill or a cookbook, with the local server up:
  (cd server && go run . -static ../public) &  python3 tools/og.py [CHROME]
Needs: pip install playwright pillow, and Chrome or Chromium."""
import io, pathlib, shutil, sys
from PIL import Image
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
out = root / "public" / "img" / "og"
site = "http://127.0.0.1:48820"
chrome = sys.argv[1] if len(sys.argv) > 1 else next(filter(None, map(shutil.which, ("google-chrome", "chromium", "chromium-browser"))), None)
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=chrome, args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 1240, "height": 700})
    page.on("pageerror", lambda e: sys.exit(f"og.html: {e}"))
    page.route("**/_og", lambda r: r.fulfill(content_type="text/html", body=(root / "tools" / "og.html").read_text()))
    page.goto(site + "/_og")
    page.wait_for_function("document.title === 'ready'")
    names = set()
    for card in page.query_selector_all(".card"):
        name = card.get_attribute("id") + ".png"
        names.add(name)
        # flat colours, so a palette is a third of the size and looks the same
        Image.open(io.BytesIO(card.screenshot())).convert("RGB").quantize(128, dither=Image.Dither.NONE).save(out / name)
    for old in out.glob("*.png"):
        if old.name not in names:
            old.unlink()
    print(len(names), "share images,", sum(f.stat().st_size for f in out.glob("*.png")) // 1024, "KB")
    browser.close()
