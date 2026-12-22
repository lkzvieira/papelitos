"""Finish check for the art: flags any light (gloss, cheek, shine) painted over an ink outline.

Run after every change to a drawing, from app/:
  npx esbuild art/check/render.tsx --bundle --platform=node --format=cjs --jsx=automatic --loader:.woff2=empty --outfile=/tmp/render.cjs
  cd /tmp && node render.cjs && python3 <repo>/app/art/check/finish.py
Then look at sheet.png at full size too: the check finds overlaps, not ugly shapes.
On purpose (ignore): the shine on the pineapple's sunglasses, Santa's glasses over his eyes.
"""
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage
from playwright.sync_api import sync_playwright
D=json.load(open('check.json')); Z=900; hits=[]
with sync_playwright() as p:
  b=p.chromium.launch(); pg=b.new_page(viewport={"width":Z,"height":Z})
  pg.set_content(f'<style>body{{margin:0;background:#5b4bc4}}.r{{stroke-linejoin:round;stroke-linecap:round}}#x svg.art-shadow{{display:none}}#x span{{display:block}}#x svg{{width:{Z}px;height:{Z}px;display:block}}</style>{D["defs"]}<div id=x></div>')
  shot=lambda: np.asarray(Image.open(io.BytesIO(pg.screenshot())).convert("RGB")).astype(int)
  for k,h in D["o"].items():
    pg.evaluate("h=>{x.innerHTML=h}",h); a=shot()
    n=pg.evaluate("""()=>{const lum=c=>{if(!/^#/.test(c||''))return 0;c=c.length==4?'#'+[...c.slice(1)].map(q=>q+q).join(''):c;return [1,3,5].map(i=>parseInt(c.substr(i,2),16)).reduce((p,q)=>p+q)/3};let n=0;
      for(const e of x.querySelectorAll('svg *')){const o=Math.min(...['opacity','stroke-opacity','fill-opacity'].map(q=>parseFloat(e.getAttribute(q)||1)));if(o<1&&!(e.tagName==='circle'&&+e.getAttribute('r')<2.6)&&Math.max(lum(e.getAttribute('stroke')),lum(e.getAttribute('fill')))>170){e.style.display='none';n++}}return n}""")
    if not n: continue
    c=shot(); ink=np.abs(c-np.array([43,29,58])).max(axis=2)<10; m=ink&(np.abs(a-c).max(axis=2)>30)
    m=ndimage.binary_opening(m,iterations=2)
    if m.sum()<30: continue
    ys,xs=np.where(m); hits.append((int(m.sum()),k,a,m))
  b.close()
hits.sort(key=lambda t:-t[0]); print([(h[0],h[1]) for h in hits])
S=Image.new("RGB",(5*310,max(1,-(-len(hits)//5))*330),"#fff"); d=ImageDraw.Draw(S)
for i,(n,k,a,m) in enumerate(hits[:30]):
  im=a.astype('uint8').copy(); e=ndimage.binary_dilation(m,iterations=9)^ndimage.binary_dilation(m,iterations=6); im[e]=[255,0,0]
  S.paste(Image.fromarray(im).resize((300,300)),((i%5)*310,(i//5)*330)); d.text(((i%5)*310+5,(i//5)*330+305),f"{k} {n}",fill="black")
S.save("sheet.png")
