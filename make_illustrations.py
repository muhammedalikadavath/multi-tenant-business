from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
OUT=Path(__file__).resolve().parent.parent/'screenshots'
OUT.mkdir(exist_ok=True)
regular='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
font=lambda n=16,b=False:ImageFont.truetype(bold if b else regular,n)
navy='#111f34'; pale='#f6f8fb'; line='#e5e9ef'; green='#168d79'; dark='#1d2c3e';muted='#8795a6'
def txt(d,pos,s,size=16,color=dark,b=False):d.text(pos,s,font=font(size,b),fill=color)
def rounded(d,box,fill,rad=10,outline=None):d.rounded_rectangle(box,radius=rad,fill=fill,outline=outline)
def base(title,active='Overview'):
 im=Image.new('RGB',(1440,900),pale);d=ImageDraw.Draw(im);d.rectangle((0,0,255,900),fill=navy);d.rectangle((255,0,1440,75),fill='white');d.line((255,75,1440,75),fill=line,width=2)
 rounded(d,(24,29,60,65),green,8);txt(d,(34,32),'◇',22,'white',True);txt(d,(73,32),'TenantGuard',21,'white',True)
 txt(d,(28,133),'WORKSPACE',11,'#8090a9',True);rounded(d,(20,161,233,220),'#1c2e46',8);rounded(d,(31,176,64,209),'#327f83',8);txt(d,(42,182),'N',16,'white',True);txt(d,(74,174),'Northstar Consulting',12,'white',True);txt(d,(74,194),'tenant administrator',10,'#adb9cb')
 txt(d,(28,255),'MANAGEMENT',11,'#8090a9',True)
 menu=['Overview','Users','Employees','Customers','Tasks','Documents','Audit Log']
 for i,n in enumerate(menu):
  y=284+i*52
  if n==active:rounded(d,(19,y,236,y+42),'#254657',8);d.rectangle((19,y,23,y+42),fill='#34bda4')
  txt(d,(37,y+10),['▦','●','●','▤','✓','▧','≡'][i],16,'#e3f6f0');txt(d,(72,y+12),n,14,'white' if n==active else '#bac7d8',n==active)
 rounded(d,(19,751,235,812),'#19323c',8);txt(d,(30,761),'✓  Tenant-aware access',12,'#8fdcc0',True);txt(d,(53,784),'Protected by server policies',10,'#91aeac')
 txt(d,(40,848),'↪ Sign out',14,'#bac7d8')
 txt(d,(292,28),'Workspace   ›   '+active,13,'#6b778a');rounded(d,(1200,20,1234,54),'#dbeee6',17);txt(d,(1211,26),'A',15,green,True);txt(d,(1243,22),'Administrator',12,dark,True);txt(d,(1243,42),'Northstar tenant',10,muted)
 txt(d,(295,116),'FRIDAY, NOVEMBER 20, 2026',11,green,True);txt(d,(295,151),title,31,dark,True)
 txt(d,(296,202),"Northstar Consulting  •  Synthetic demonstration data",13,muted)
 rounded(d,(1095,155,1202,199),'white',8,line);txt(d,(1110,168),'↻ Refresh',13,'#526076',True)
 rounded(d,(1218,155,1412,199),green,8);txt(d,(1233,168),'+ Add record',13,'white',True)
 rounded(d,(1150,863,1424,889),'#213e50',7);txt(d,(1162,870),'ILLUSTRATIVE PREVIEW — NOT LIVE EVIDENCE',10,'white',True)
 return im,d
def card(d,x,y,name,value,symbol):
 rounded(d,(x,y,x+260,y+163),'white',12,line);txt(d,(x+22,y+27),name,14,'#657389',True);rounded(d,(x+199,y+21,x+236,y+58),'#e9f6f2',10);txt(d,(x+209,y+25),symbol,19,green,True);txt(d,(x+22,y+64),value,35,dark,True);txt(d,(x+22,y+120),'Current workspace',11,'#9ba7b4')
im,d=base('Business overview');d.rectangle((1218,155,1412,199),fill=pale)
for x,v in zip([292,574,856,1138],[('Customers','03','C'),('Employees','02','E'),('Active tasks','02','T'),('Documents','01','D')]):card(d,x,267,*v)
rounded(d,(292,452,814,815),'white',12,line);rounded(d,(835,452,1412,815),'white',12,line)
txt(d,(320,477),'Recent tasks',19,dark,True);txt(d,(320,510),'Assigned and tracked work items',12,muted)
for i,(a,b,status) in enumerate([('Follow up customer','Contact assigned customer','To do'),('Review service request','Check open operational requests','In progress'),('Update contact details','Customer record maintenance','Done')]):
 y=552+i*82;rounded(d,(317,y,354,y+38),'#e8f5f9',9);txt(d,(328,y+5),'✓',20,'#38829e');txt(d,(368,y),a,14,dark,True);txt(d,(368,y+25),b,11,muted);rounded(d,(695,y+5,790,y+30),'#edf6ee',13);txt(d,(708,y+12),status,10,green,True)
txt(d,(861,477),'Security and access',19,dark,True);txt(d,(861,510),'Protective controls in this workspace',12,muted)
for i,(a,b) in enumerate([('Organisation isolation','Separate data boundary per tenant'),('Role permissions','Signed in as tenant administrator'),('Audit events','Changes recorded by actor and time')]):
 y=550+i*81;txt(d,(863,y),'✓',19,green,True);txt(d,(900,y),a,14,dark,True);txt(d,(900,y+26),b,11,muted)
im.save(OUT/'preview_overview.png')
for section,heads,rows in [
 ('Customers',['CUSTOMER','EMAIL','PHONE','CREATED'],[['Orion Supplies','hello@orion.example.test','000-100-200','20 Nov 2026'],['Summit Partners','office@summit.example.test','000-300-400','19 Nov 2026'],['Lakeside Commerce','client@lakeside.example.test','000-220-340','18 Nov 2026']]),
 ('Users',['NAME','EMAIL','ROLE','STATUS'],[['Northstar Administrator','tenant_admin.northstar@example.test','tenant_admin','Active'],['Northstar Manager','manager.northstar@example.test','manager','Active'],['Northstar Staff','staff.northstar@example.test','staff','Active']]),
 ('Tasks',['TASK','STATUS','ASSIGNED USER','CREATED'],[['Follow up customer','To do','Northstar Staff','20 Nov 2026'],['Review service request','In progress','Northstar Manager','19 Nov 2026'],['Update contact details','Done','Northstar Staff','18 Nov 2026']])]:
 im,d=base(section,section);rounded(d,(292,257,1412,702),'white',12,line);txt(d,(319,287),section+' directory',20,dark,True);txt(d,(319,321),str(len(rows))+' synthetic records',12,muted);rounded(d,(1140,282,1380,327),'white',8,line);txt(d,(1160,296),'⌕ Search '+section.lower(),12,muted)
 d.rectangle((293,357,1411,417),fill='#f9fafc');x=[318,605,920,1190]
 for xx,t in zip(x,heads):txt(d,(xx,378),t,11,'#8793a4',True)
 for i,row in enumerate(rows):
  y=445+i*76;d.line((310,y+59,1395,y+59),fill=line,width=2)
  for xx,t in zip(x,row):txt(d,(xx,y),t[:28],12,dark if xx==318 else '#586777',xx==318)
 im.save(OUT/('preview_'+section.lower()+'.png'))
im=Image.new('RGB',(1440,900),'white');d=ImageDraw.Draw(im);d.rectangle((0,0,710,900),fill='#173248');rounded(d,(56,46,96,86),green,10);txt(d,(69,54),'◇',21,'white',True);txt(d,(109,54),'TenantGuard',24,'white',True);txt(d,(76,293),'SECURE MULTI-TENANT BUSINESS SOFTWARE',12,'#85d5bb',True);txt(d,(76,337),'One platform.',48,'white',True);txt(d,(76,409),'Clear boundaries.',48,'#75d6b7',True);txt(d,(76,518),'Manage customers, staff, tasks and documents from',15,'#adc1d1');txt(d,(76,545),'a shared workspace with role-specific permissions.',15,'#adc1d1');txt(d,(76,632),'●  Tenant isolation       ●  Role-based access',12,'#bde4d5')
rounded(d,(854,210,912,268),'#e2f4ed',13);txt(d,(872,225),'◇',25,green,True);txt(d,(854,300),'Welcome back',33,dark,True);txt(d,(854,359),'Sign in to your company workspace.',14,muted)
for y,label,value in [(425,'Email address','tenant_admin.northstar@example.test'),(544,'Password','••••••••••••')]:
 txt(d,(854,y),14*' ' + label,13,dark,True);rounded(d,(854,y+34,1307,y+94),'white',8,'#d8e1ea');txt(d,(873,y+54),value,14,'#5a6778')
rounded(d,(854,701,1307,753),green,8);txt(d,(1040,716),'Sign in  ›',16,'white',True);txt(d,(844,820),'ILLUSTRATIVE UI PREVIEW — NOT LIVE APP EVIDENCE',12,muted,True)
im.save(OUT/'preview_login.png')
print('Saved',len(list(OUT.glob('*.png'))),'illustrative PNGs')
