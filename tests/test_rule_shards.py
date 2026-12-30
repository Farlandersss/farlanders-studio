import sys,unittest,tempfile,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from rule_library import parse_document
from shard_rule_library import split_pack,encode,write_shards
class Shards(unittest.TestCase):
    def test_duplicate_source_anchor(self):
        raw=b'<html><body><h2 id="same">One</h2><p>alpha</p><h2 id="same">Two</h2><p>beta</p></body></html>'
        diag={};rows=parse_document(raw,'original.htm','unknown',diagnostics=diag)
        self.assertEqual(len(rows),2);self.assertEqual(len({e['id'] for e in rows}),2)
        self.assertEqual(rows[0]['source']['anchor'],'same');self.assertIn('~occurrence-',rows[1]['source']['anchor']);self.assertEqual(diag['anchor_collisions'],1)
        self.assertEqual(rows,parse_document(raw,'original.htm','unknown'))
    def pack(self):
        return {'format':'farlanders-rule-library','schema':1,'id':'pack-'+'a'*32,'label':'原创测试','origin':'local','entries':[{'id':str(i),'text':'测'*150,'edition':'unknown'} for i in range(10)]}
    def test_bytes_and_count_and_order(self):
        p=self.pack();parts=split_pack(p,2000,3)
        self.assertGreater(len(parts),1);self.assertTrue(all(len(encode(x))<=2000 and len(x['entries'])<=3 for x in parts))
        self.assertEqual([e for x in parts for e in x['entries']],p['entries']);self.assertEqual(len({x['id'] for x in parts}),len(parts))
        self.assertEqual(parts,split_pack(p,2000,3))
    def test_manifest_and_nonempty_output(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t);m=write_shards(self.pack(),p)
            self.assertEqual(m['entries'],10);self.assertEqual(json.loads((p/'manifest.json').read_text()),m)
            with self.assertRaises(ValueError):write_shards(self.pack(),p)
if __name__=='__main__':unittest.main()
