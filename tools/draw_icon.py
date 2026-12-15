from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
A = Path(__file__).resolve().parents[1]/'assets'
A.mkdir(exist_ok=True)
S=768
im=Image.new('RGB',(S,S))
px=im.load()
for y in range(S):
    for x in range(S):
        d=max(0,1-((x-370)**2+(y-290)**2)**.5/500)
        px[x,y]=(int(12+24*d),int(18+21*d),int(24+22*d))
filter=Image.new('RGBA',(S,S))
f=ImageDraw.Draw(filter)
f.ellipse((189,205,579,595), fill=(247,123,53,70))
im=Image.alpha_composite(im.convert('RGBA'), filter.filter(ImageFilter.GaussianBlur(52)))
d=ImageDraw.Draw(im)
d.ellipse((150,150,618,618),outline='#31434c',width=4)
d.ellipse((167,167,601,601),outline='#86502d',width=3)
verts=[(384,209),(540,313),(506,461),(385,554),(259,467),(224,313)]
for ids,col in [([0,1,2,3,4,5],'#6b3325'),([0,1,6,5],'#e79043'),([1,2,6],'#cf593c'),([2,3,6],'#82452f'),([3,4,6],'#462e2c'),([4,5,6],'#ac5234'),([0,6,5],'#ffce87')]:
    p=verts+[(367,356)]
    d.polygon([p[i] for i in ids],fill=col)
d.line(verts+[verts[0]],fill='#fbad67',width=4)
d.line([(384,209),(367,356),(506,461)],fill='#ffb775',width=4)
d.line([(225,313),(367,356),(385,554)],fill='#b26346',width=3)
for x,y,l in [(475,208,15),(248,227,11),(540,495,13),(218,494,8)]:
    d.line([(x-l,y),(x+l,y)],fill='#ffbd7b',width=3)
    d.line([(x,y-l),(x,y+l)],fill='#ffbd7b',width=3)
for n in (180,192,512):
    im.convert('RGB').resize((n,n),Image.Resampling.LANCZOS).save(A/f'app-{n}.png',optimize=True)
im.convert('RGB').resize((512,512),Image.Resampling.LANCZOS).save(A/'app-maskable.png',optimize=True)
