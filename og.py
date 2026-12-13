import sys
from PIL import Image, ImageDraw, ImageFont
icon_path,bold,reg,out=sys.argv[1:5]
W,H=1200,630
bg=Image.new('RGB',(W,H),(10,10,12))
icon=Image.open(icon_path).convert('RGB').resize((260,260),Image.LANCZOS)
m=Image.new('L',(260,260),0);ImageDraw.Draw(m).rounded_rectangle([0,0,259,259],60,fill=255)
bg.paste(icon,(110,185),m)
d=ImageDraw.Draw(bg)
fb=ImageFont.truetype(bold,116);fr=ImageFont.truetype(reg,42)
d.text((420,200),'Lumora',font=fb,fill=(255,255,255))
d.text((424,352),'Новая социальная сеть',font=fr,fill=(200,200,205))
d.text((424,410),'Посты, рилсы, ауры и чаты',font=fr,fill=(140,140,150))
bg.save(out,optimize=True)
print('og ok')
