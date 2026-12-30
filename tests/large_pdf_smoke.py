"""Synthetic 40+ MiB PDF, selective page extraction. Does not retain generated noise."""
import sys,tempfile,io,json,time
from pathlib import Path
from PIL import Image
import numpy as np
import fitz
root=Path(__file__).resolve().parents[1];sys.path.insert(0,str(root/'tools'))
from pdf_candidates import review
with tempfile.TemporaryDirectory() as td:
 p=Path(td)/'large-original-test.pdf';out=Path(td)/'review.json'
 doc=fitz.open();src=fitz.open(root/'tests/fixtures/clockwork-workshop.pdf');doc.insert_pdf(src);src.close()
 # Random RGB raster gives actual 45+ MiB embedded data, not trailing dummy padding.
 a=np.random.default_rng(81).integers(0,256,(4000,4000,3),dtype=np.uint8)
 bio=io.BytesIO();Image.fromarray(a).save(bio,format='PNG');del a
 page=doc.new_page();page.insert_image(page.rect,stream=bio.getvalue());doc.save(p,deflate=True);doc.close()
 size=p.stat().st_size;assert 40*1024**2<size<128*1024**2
 start=time.monotonic();review(p,'1-2',out);r=json.loads(out.read_text());elapsed=time.monotonic()-start
 assert r['totalPages']==3 and r['pages'][1]['grid']['cols']==10
 print(f'PASS: real synthetic {size/1024**2:.2f} MiB PDF, selected pages 1–2/3 in {elapsed:.2f}s; review {out.stat().st_size/1024:.1f} KiB; no network')
