import sys, tempfile, unittest,json,subprocess
from pathlib import Path
from PIL import Image, ImageDraw,ImageFont
import numpy as np
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'tools'))
from pdf_candidates import detect_grid,text_candidates,review,selected
class Tests(unittest.TestCase):
    def test_grid_pdf(self):
        with Image.open(root/'examples/pdf-extraction/page-0002.png') as im:g=detect_grid(im)
        self.assertEqual((g['cols'],g['rows']),(10,8))
        self.assertEqual(g['darkCells'],[dict(x=4,y=y) for y in (1,2,4,5,6,7)])
        for got,want in zip(g['crop'],[72/612,216/792,552/612,600/792]):self.assertAlmostEqual(got,want,places=4)
    def test_abstain(self):
        with Image.open(root/'examples/pdf-extraction/page-0001.png') as im:self.assertIsNone(detect_grid(im))
        self.assertIsNone(detect_grid(Image.new('RGB',(800,1000),'white')))
    def test_grid_shift(self):
        im=Image.new('RGB',(800,700),'white');d=ImageDraw.Draw(im)
        for x in range(9):d.line((95+50*x,120,95+50*x,420),fill='black',width=2)
        for y in range(7):d.line((95,120+50*y,495,120+50*y),fill='black',width=2)
        g=detect_grid(im);self.assertIsNotNone(g);self.assertEqual((g['cols'],g['rows']),(8,6))
    def test_text(self):
        rows=text_candidates('Scene: Dock\nNPC: Hana — keeper\nSentry: HP 8, AC 12, speed 30 ft. Attack +3, 1d6+2.\nWolf: HP 7 AC 11\nNot a monster: a tree',2,'pdf-text')
        self.assertEqual([r['kind'] for r in rows],['scene','npc','monster','monster'])
        self.assertEqual(rows[2]['stats']['attack']['damageBonus'],2)
        self.assertEqual(rows[3]['stats']['speed'],None);self.assertEqual(rows[3]['stats']['initiative'],None);self.assertEqual(rows[3]['stats']['attack'],None);self.assertEqual(rows[2]['evidence']['line'],3)
    def test_multiline(self):
        rows=text_candidates('Monster: Copper Rat\nAC 13 Initiative +2\nHit Points 8 (2d6+1)\nSpeed 25 ft.\nAttack: +4, 1d4+2\nNPC: Guard\nScene: Workshop',3,'pdf-text')
        m=next(x for x in rows if x['kind']=='monster');self.assertEqual(m['stats']['initiative'],2);self.assertEqual(m['stats']['hp'],8);self.assertEqual(m['stats']['attack']['bonus'],4);self.assertEqual(m['evidence']['line'],1)
        self.assertEqual(text_candidates('Monster: Uncertain\nAC 13\nNPC: Guard\nHP 12',1,'pdf-text')[0]['kind'],'npc')
    def test_range(self):
        self.assertEqual(selected('1-3,2,5',10),[1,2,3,5])
        for bad in ['0','3-1','11','1-3-4','0-500000000']: 
            with self.assertRaises(ValueError):selected(bad,10)
    def test_review(self):
        with tempfile.TemporaryDirectory() as td:
            f=Path(td)/'r.json'; review(root/'tests/fixtures/clockwork-workshop.pdf','1-2',f)
            p=json.loads(f.read_text()); self.assertEqual(p['pages'][1]['grid']['cols'],10);self.assertEqual(p['pages'][0]['candidates'][0]['stats']['hp'],9)
    def test_ocr(self):
        with tempfile.TemporaryDirectory() as td:
            f=Path(td)/'scan.pdf';o=Path(td)/'review.json'
            im=Image.new('RGB',(1400,1000),'white');d=ImageDraw.Draw(im)
            font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',43)
            d.text((65,80),'Scene: The North Dock\nNPC: Hana - keeper\nSentry: HP 8, AC 12, speed 30 ft.',font=font,fill='black',spacing=18)
            im.save(f,'PDF',resolution=120)
            review(f,'1',o,ocr=True);p=json.loads(o.read_text())['pages'][0]
            self.assertEqual(p['method'],'ocr');self.assertIn('Sentry',p['text']);self.assertTrue(any(c['kind']=='monster' for c in p['candidates']))
if __name__=='__main__':unittest.main()
