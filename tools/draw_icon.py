from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
A = Path(__file__).resolve().parents[1]/'assets'
A.mkdir(exist_ok=True)
S=768
im=Image.new('RGB',(S,S))
px=im.load()
for y in range(S):
    for x in range(S):
        d=max(0,1-((x-315)**2+(y-236)**2)**.5/620)
        px[x,y]=(int(59+142*d),int(173+73*d),int(183+65*d))
filter=Image.new('RGBA',(S,S))
f=ImageDraw.Draw(filter)
f.ellipse((189,205,579,595), fill=(255,235,153,155))
im=Image.alpha_composite(im.convert('RGBA'), filter.filter(ImageFilter.GaussianBlur(52)))
d=ImageDraw.Draw(im)
d.ellipse((150,150,618,618),outline='#b7f4e3',width=4)
d.ellipse((167,167,601,601),outline='#f7ffde',width=3)
verts=[(384,209),(540,313),(506,461),(385,554),(259,467),(224,313)]
for ids,col in [([0,1,2,3,4,5],'#e78036'),([0,1,6,5],'#ffb530'),([1,2,6],'#ff8c43'),([2,3,6],'#ed683c'),([3,4,6],'#b64f43'),([4,5,6],'#ed7937'),([0,6,5],'#fff4ae')]:
    p=verts+[(367,356)]
    d.polygon([p[i] for i in ids],fill=col)
d.line(verts+[verts[0]],fill='#fff1ac',width=4)
d.line([(384,209),(367,356),(506,461)],fill='#fff1b1',width=4)
d.line([(225,313),(367,356),(385,554)],fill='#fca155',width=3)
for x,y,l in [(475,208,15),(248,227,11),(540,495,13),(218,494,8)]:
    d.line([(x-l,y),(x+l,y)],fill='#fff8d4',width=3)
    d.line([(x,y-l),(x,y+l)],fill='#fff8d4',width=3)
for n in (180,192,512):
    im.convert('RGB').resize((n,n),Image.Resampling.LANCZOS).save(A/f'app-{n}.png',optimize=True)
im.convert('RGB').resize((512,512),Image.Resampling.LANCZOS).save(A/'app-maskable.png',optimize=True)
