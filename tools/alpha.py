"""which pictures have see-through parts: those are not packed on headsets. Run after adding pictures: python3 tools/alpha.py"""
from PIL import Image;import glob,os,json
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));S=set()
for d,p in (('tex',''),('props','@'),('wear','%')):
    for f in glob.glob(f'{R}/assets/{d}/**/*.webp',recursive=True):
        I=Image.open(f)
        if I.mode=='RGBA' and I.getchannel('A').getextrema()[0]<255: S.add(p+os.path.basename(f)[:-5])
open(R+'/src/alpha.js','w').write('// made by tools/alpha.py: pictures with see-through parts\nexport const ALPHA=new Set('+json.dumps(' '.join(sorted(S)))+".split(' '));\n");print(len(S),sorted(S))
