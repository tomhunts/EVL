"""Regression tests using invented text, no media download or model execution."""
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from types import SimpleNamespace
from build import build, parse, validate_notes
from checkpoint import init, record, status, merge
from validate import validate_bundle
import transcribe
import verify_online


VIDEO = 'FakeDemo123'
SRC = '1\n00:00:01,001 --> 00:00:02,009\nThe ordinary example.\n\n2\n00:00:01,900 --> 00:00:03,042\nWe can test this.\n'
NOTES = [{'id': 1,'zh':'普通例子。','note':'形容词修饰名词。','vocabs':[{'word':'ordinary example','meaning':'普通例子','example':'An ordinary example helps.'}]},{'id':2,'zh':'我们可以测试这个。','note':'can 表示能力。','vocabs':[{'word':'can test','meaning':'可以测试','example':'We can test another case.'}]}]


class WorkflowTests(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.root = Path(self.t.name)
        self.source = self.root/'source.srt'; self.source.write_text(SRC)
        self.notes = self.root/'notes.json'; self.notes.write_text(json.dumps(NOTES))

    def tearDown(self): self.t.cleanup()

    def test_checkpoint_resume_and_source_hash(self):
        c = self.root/'checkpoint'; init(c,VIDEO,self.source,'asr')
        a = self.root/'a.json';a.write_text(json.dumps(NOTES[:1]))
        b = self.root/'b.json';b.write_text(json.dumps(NOTES[1:]))
        record(c,a); record(c,a)
        self.assertEqual(status(c)['missingRanges'],[[2,2]])
        with self.assertRaises(ValueError): merge(c,self.root/'merged.json')
        record(c,b); merge(c,self.root/'merged.json')
        self.assertEqual(json.loads((self.root/'merged.json').read_text()),NOTES)
        (c/'source.en.srt').write_text(SRC+'\n')
        with self.assertRaises(ValueError): status(c)

    def test_vocab_boundary(self):
        wrong = json.loads(json.dumps(NOTES)); wrong[0]['vocabs'][0]['word']='he'
        with self.assertRaises(ValueError): validate_notes(parse(self.source),wrong)

    def test_bundle_validation(self):
        out = self.root/VIDEO;build('https://www.youtube.com/watch?v='+VIDEO,self.source,self.notes,'Synthetic',out)
        m = {'url':'https://www.youtube.com/watch?v='+VIDEO,'titleEn':'Synthetic','titleZh':'示例','publisher':'Test','category':'测试','subject':'语言与阅读','publishedAt':'2026-01-01','uploadedAt':'2026-01-02T00:00:00+00:00','cueCount':2}
        (out/'metadata.json').write_text(json.dumps(m))
        self.assertEqual(validate_bundle(out,m,strict=True),(1,0))
        srt = out/(VIDEO+'.en-zh.srt'); saved=srt.read_text();srt.write_text(saved.replace('00:00:02,009','00:00:02,010'))
        with self.assertRaises(ValueError): validate_bundle(out,m)
        srt.write_text(saved.replace('普通例子。','错误译文。'))
        with self.assertRaises(ValueError): validate_bundle(out,m)
        srt.write_text(saved);wrong=dict(m,cueCount=3)
        with self.assertRaises(ValueError): validate_bundle(out,wrong)

    def test_online_comparison(self):
        from io import BytesIO
        paths=verify_online.checks([VIDEO,VIDEO])
        self.assertEqual(len(paths),5)
        f=self.root/'videos.json'; f.write_bytes(b'fixture')
        with patch.object(verify_online,'ROOT',self.root),patch.object(verify_online,'urlopen',return_value=BytesIO(b'fixture')):
            self.assertEqual(verify_online.compare(['videos.json']),[])
        with patch.object(verify_online,'ROOT',self.root),patch.object(verify_online,'urlopen',return_value=BytesIO(b'different')):
            self.assertEqual(len(verify_online.compare(['videos.json'])),1)

    def test_transcribe_original_settings_and_no_overwrite(self):
        # Mock the recognizer; this is an opaque input sentinel, not real/generated audio.
        audio = self.root/'sentinel.m4a';audio.touch()
        out = self.root/'speech.srt'
        calls=[]
        class Model:
            def __init__(self,*a,**k): calls.append((a,k))
            def transcribe(self,*a,**k):
                calls.append((a,k));return iter([SimpleNamespace(start=1.0,end=2.0,text=' Test phrase. ')]),None
        with patch.dict(sys.modules,{'faster_whisper':SimpleNamespace(WhisperModel=Model)}),patch.object(sys,'argv',['transcribe',str(audio),'--output',str(out)]):
            transcribe.main()
            self.assertEqual(calls[0],(('medium',),{'device':'cpu','compute_type':'int8'}))
            self.assertEqual(calls[1][1],{'language':'en','beam_size':5})
            self.assertIn('Test phrase.',out.read_text())
            self.assertFalse(out.with_name(out.name+'.partial').exists())
            with self.assertRaises(SystemExit): transcribe.main()


if __name__=='__main__':unittest.main()
