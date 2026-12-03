from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
D=Path(__file__).resolve().parent.parent/'screenshots'
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'; bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def ft(n,b=False):return ImageFont.truetype(bold if b else font,n)
def box(d,xy,name,subtitle,fill='#eef5f3'):
 d.rounded_rectangle(xy,16,fill=fill,outline='#396f77',width=2);x1,y1,x2,y2=xy;d.text((x1+22,y1+22),name,font=ft(18,True),fill='#132a3c');d.text((x1+22,y1+57),subtitle,font=ft(12),fill='#466174')
def arrow(d,start,end):d.line([start,end],fill='#526c7a',width=4);x,y=end;d.polygon([(x-9,y-10),(x-9,y+10),(x+4,y)],fill='#526c7a')
im=Image.new('RGB',(1400,680),'white');d=ImageDraw.Draw(im)
d.text((75,42),'Figure 4.1: Three-tier system architecture',font=ft(28,True),fill='#152a40')
box(d,(80,180,380,310),'React client','Company dashboards, forms');box(d,(535,180,875,310),'Express API','Authentication, RBAC, auditing');box(d,(1020,180,1320,310),'PostgreSQL','Shared tables and RLS')
arrow(d,(390,245),(520,245));arrow(d,(885,245),(1005,245))
box(d,(480,400,920,525),'Security boundary','Server-trusted tenant + permission checks','#f2f5fa');d.line((690,310,690,395),fill='#526c7a',width=3)
d.text((81,617),'Source: Author-developed design. Illustrative architecture, not an execution screenshot.',font=ft(14),fill='#617181');im.save(D/'figure_4_1_architecture.png')
im=Image.new('RGB',(1400,900),'white');d=ImageDraw.Draw(im);d.text((65,37),'Figure 4.2: Logical database entity relationships',font=ft(27,True),fill='#152a40')
positions=[(530,120,840,215,'TENANTS','id  •  name  •  slug'),(60,330,400,425,'USERS','id  •  tenant_id  •  role'),(510,330,850,425,'CUSTOMERS','id  •  tenant_id'),(1010,330,1350,425,'EMPLOYEES','id  •  tenant_id'),(60,585,400,680,'SESSIONS','token_hash  •  user_id'),(510,585,850,680,'TASKS','id  •  tenant_id  •  assignee_id'),(1010,585,1350,680,'DOCUMENTS','id  •  tenant_id')]
for x1,y1,x2,y2,a,b in positions:box(d,(x1,y1,x2,y2),a,b)
for p,q in [((685,215),(220,330)),((685,215),(680,330)),((685,215),(1170,330)),((220,425),(220,585)),((680,425),(680,585)),((1170,425),(1170,585))]:d.line([p,q],fill='#7e919a',width=3)
box(d,(510,755,850,840),'AUDIT LOGS','actor_id  •  tenant_id  •  action','#f2f5fa')
d.text((65,866),'Source: Author-developed design. Tenant foreign keys and PostgreSQL row-level security.',font=ft(13),fill='#617181')
im.save(D/'figure_4_2_erd.png')
