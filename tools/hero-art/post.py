# 後製：把 hero.c 算好的圖加上光效、飛濺、劍光，再做筆觸處理。由 render.sh 呼叫。
import numpy as np,cv2,sys,math,subprocess,random,os,tempfile
import cairocffi as cairo
TH=int(sys.argv[1]);W,H=int(sys.argv[2]),int(sys.argv[3]);raw=sys.argv[4];pts=[tuple(map(float,p.split(','))) for p in open(sys.argv[5]).read().split()];out=sys.argv[6];mode=sys.argv[7] # d or m
a=np.fromfile(raw,np.float32).reshape(H,W,5);c=a[...,:3].copy();mask=np.clip(a[...,3],0,1)
S=H/864.0  # art was tuned at 864 px high
KEY=[(.62,1,.16),(.35,.76,1),(.76,.30,1),(1,.44,.13)][TH];HOT=[(.96,1,.55),(.86,.97,1),(1,.80,1),(1,.82,.48)][TH]
tip,nock,lp,head,foot,s0,s1=pts
rnd=random.Random(5+TH*7)
def layer():
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,W,H);x=cairo.Context(s);return s,x
def arr(s): b=np.frombuffer(s.get_data(),np.uint8).reshape(H,W,4).astype(np.float32)/255;return b[...,2::-1].copy()  # premultiplied rgb
def blur(im,sig):
    k=4 if sig>6 else 1
    if k>1: sm=cv2.resize(im,(W//k,H//k),interpolation=cv2.INTER_AREA);sm=cv2.GaussianBlur(sm,(0,0),sig/k);return cv2.resize(sm,(W,H),interpolation=cv2.INTER_LINEAR)
    return cv2.GaussianBlur(im,(0,0),sig)
def glow(x,px,py,r,col,al=1):
    g=cairo.RadialGradient(px,py,0,px,py,r);g.add_color_stop_rgba(0,*col,al);g.add_color_stop_rgba(.25,*col,al*.45);g.add_color_stop_rgba(1,*col,0);x.set_source(g);x.arc(px,py,r,0,7);x.fill()
def cres(x,cx,cy,rx,ry,rot,a0,a1,th,col,al):
    n=48;x.save();x.translate(cx,cy);x.rotate(rot);P=[];Q=[]
    for i in range(n+1):
        t=i/n;an=a0+(a1-a0)*t;w=th*math.sin(math.pi*t**.75)**1.3;P.append(((rx+w/2)*math.cos(an),(ry+w/2)*math.sin(an)));Q.append(((rx-w/2)*math.cos(an),(ry-w/2)*math.sin(an)))
    x.move_to(*P[0]);[x.line_to(*p) for p in P[1:]];[x.line_to(*p) for p in Q[::-1]];x.close_path();x.set_source_rgba(*col,al);x.fill();x.restore()
def bolt(x,x0,y0,an,L,w,depth=0):
    px,py=x0,y0;n=int(L/(13*S))
    for i in range(n):
        an+=rnd.uniform(-.42,.42);l=rnd.uniform(12,30)*S;nx,ny=px+l*math.cos(an),py+l*math.sin(an);x.set_line_width(max(.6,w*(1-i/n)));x.move_to(px,py);x.line_to(nx,ny);x.stroke();px,py=nx,ny
        if depth<2 and rnd.random()<.13: bolt(x,px,py,an+rnd.choice([-1,1])*rnd.uniform(.5,1),L*(1-i/n)*.5,w*.55,depth+1)
back,bx=layer();front,fx=layer()
bx.set_line_cap(1);fx.set_line_cap(1)
ax=(tip[0]-nock[0],tip[1]-nock[1]);al=math.hypot(*ax) or 1;ux,uy=ax[0]/al,ax[1]/al;nx,ny=-uy,ux
if TH<2:
    glow(fx,tip[0],tip[1],120*S,KEY,.20);glow(fx,tip[0],tip[1],30*S,HOT,.55)
    # energy ribbons winding round the arrow
    for k in range(4):
        fx.set_source_rgba(*(HOT if k%2 else KEY),.62);
        for i in range(90):
            t=i/90;t2=(i+1)/90;amp=(5+19*t**1.6)*S;ph=k*1.57
            def P(t): d=al*(.34+.72*t);o=amp*math.sin(t*13+ph);return nock[0]+ux*d+nx*o,nock[1]+uy*d+ny*o
            fx.set_line_width((.7+2.3*math.sin(math.pi*t))*S);fx.move_to(*P(t));fx.line_to(*P(t2));fx.stroke()
if TH==0:
    for i in range(46): # droplets thrown off the arrowhead
        an=math.atan2(uy,ux)+rnd.gauss(0,1.05);d=(18+rnd.random()**1.4*150)*S;r=(1.6+rnd.random()**3*8.5)*S;px,py=tip[0]+d*math.cos(an),tip[1]+d*math.sin(an)+d*d*.0010/S
        g=cairo.RadialGradient(px-r*.35,py-r*.4,0,px,py,r);g.add_color_stop_rgba(0,.98,1,.75,1);g.add_color_stop_rgba(.45,.66,.95,.12,.95);g.add_color_stop_rgba(1,.18,.36,.02,.95);fx.set_source(g);fx.save();fx.translate(px,py);fx.rotate(an);fx.scale(1.35,1);fx.arc(0,0,r,0,7);fx.restore();fx.fill()
    for i in range(34): # bubbles drifting up
        px=rnd.uniform(.20,1)*W;py=rnd.uniform(.12,.96)*H;r=(3+rnd.random()**2.6*22)*S;L=fx if (rnd.random()<.35 and abs(px-foot[0])>130*S) else bx
        g=cairo.RadialGradient(px,py,r*.55,px,py,r);g.add_color_stop_rgba(0,.6,1,.2,.02);g.add_color_stop_rgba(.8,.62,1,.2,.30);g.add_color_stop_rgba(1,.86,1,.5,.75);L.set_source(g);L.arc(px,py,r,0,7);L.fill();L.set_source_rgba(1,1,.85,.85);L.arc(px-r*.38,py-r*.42,r*.13,0,7);L.fill()
if TH==1:
    for i in range(17): # shards fanning out of the arrowhead
        an=math.atan2(uy,ux)+rnd.gauss(0,.62);d=(20+rnd.random()*125)*S;l=(7+rnd.random()**2*30)*S;w=l*.20;px,py=tip[0]+d*math.cos(an),tip[1]+d*math.sin(an);fx.save();fx.translate(px,py);fx.rotate(an)
        fx.move_to(l,0);fx.line_to(0,w);fx.line_to(-l*.6,0);fx.close_path();fx.set_source_rgba(.52,.86,1,.92);fx.fill();fx.move_to(l,0);fx.line_to(0,-w);fx.line_to(-l*.6,0);fx.close_path();fx.set_source_rgba(.93,.99,1,.98);fx.fill();fx.restore()
    fx.set_source_rgba(1,1,1,.95)
    for k in range(6): # frost star
        an=k*math.pi/3+.2;fx.set_line_width(2.0*S);fx.move_to(*tip);fx.line_to(tip[0]+34*S*math.cos(an),tip[1]+34*S*math.sin(an));fx.stroke()
        for q in (.45,.7):
            for sg in(-1,1):
                bxx,byy=tip[0]+34*S*q*math.cos(an),tip[1]+34*S*q*math.sin(an);fx.set_line_width(1.3*S);fx.move_to(bxx,byy);fx.line_to(bxx+9*S*math.cos(an+sg*.9),byy+9*S*math.sin(an+sg*.9));fx.stroke()
if TH==2:
    rx0=lp[0]-2*S;bx.set_source_rgba(.93,.55,1,.95)
    for i in range(9):
        y0=rnd.uniform(.02,.42)*H;sd=rnd.choice([-1,1]);bolt(bx,rx0+sd*22*S,y0,(0 if sd>0 else math.pi)+rnd.uniform(-.75,.45)*sd,rnd.uniform(90,300)*S,rnd.uniform(1.4,3.2)*S)
    mx,my=(head[0]+foot[0])/2,(head[1]+foot[1])/2
    for i in range(6): # blade arcs
        a0=[-2.9,-1.0,.35,1.5,2.5,-2.1][i];L=fx if i in(3,) else bx;cres(L,mx+rnd.uniform(-10,10)*S,my+rnd.uniform(-60,50)*S,rnd.uniform(250,430)*S,rnd.uniform(110,200)*S,rnd.uniform(-.42,.42),a0,a0+rnd.uniform(1.2,2.1),rnd.uniform(6,17)*S,(.93,.62,1),rnd.uniform(.50,.85))
    for i in range(8): # violet flames
        px=rnd.uniform(.40,1)*W if mode=='d' else rnd.uniform(.04,.96)*W;py=rnd.uniform(.58,.90)*H;s=(8+rnd.random()*13)*S
        if abs(px-foot[0])<95*S: px+=150*S*rnd.choice([-1,1])
        glow(bx,px,py,s*3.6,(.62,.20,1),.26)
        def fl(L,s,col):
            L.move_to(px,py-2.3*s);L.curve_to(px+.3*s,py-1.2*s,px+1.05*s,py-.7*s,px+.92*s,py+.35*s);L.curve_to(px+.8*s,py+1.15*s,px-.8*s,py+1.15*s,px-.92*s,py+.35*s);L.curve_to(px-1.05*s,py-.5*s,px-.4*s,py-.7*s,px,py-2.3*s);L.set_source_rgba(*col);L.fill()
        fl(bx,s,(.40,.09,.74,.95));py+=s*.25;fl(bx,s*.66,(.66,.26,.92,.95));py+=s*.2;fl(bx,s*.34,(.95,.66,.95,1))
if TH==3:
    glow(fx,tip[0],tip[1],150*S,KEY,.30);glow(fx,tip[0],tip[1],44*S,HOT,.70)
    def shard(L,px,py,an,l,al=1): # a sliver of frost, two facets
        w=l*.21;L.save();L.translate(px,py);L.rotate(an)
        L.move_to(l,0);L.line_to(0,w);L.line_to(-l*.6,0);L.close_path();L.set_source_rgba(.42,.78,1,.92*al);L.fill();L.move_to(l,0);L.line_to(0,-w);L.line_to(-l*.6,0);L.close_path();L.set_source_rgba(.93,.99,1,.98*al);L.fill();L.restore()
    cx,cy=(lp[0]+tip[0])/2,H*.30
    for i in range(46): # frost torn loose and carried round the funnel
        t=rnd.uniform(0,6.283);rx=rnd.uniform(200,430)*S;ry=rx*.30;yy=rnd.uniform(.04,.60)*H;px=cx+rx*math.cos(t);py=yy+ry*math.sin(t)*.6;an=math.atan2(ry*math.cos(t)*.6,-rx*math.sin(t))+rnd.uniform(-.25,.25)
        L=fx if math.sin(t)>.35 and abs(px-foot[0])>105*S else bx;shard(L,px,py,an,(6+rnd.random()**2.2*30)*S,rnd.uniform(.7,1))
    for i in range(5): # streaks of wind wrapped round the big funnel
        yy=rnd.uniform(.05,.55)*H;rr=(110+250*(1-yy/H)**1.6)*S;a0=rnd.uniform(-.7,.7)+(0 if i%2 else math.pi);cres(bx,cx+rnd.uniform(-20,20)*S,yy,rr,rr*rnd.uniform(.16,.24),rnd.uniform(-.16,.16),a0,a0+rnd.uniform(.7,1.6),rnd.uniform(2,6)*S,(.80,.94,1) if i%2==0 else (1,.74,.36),rnd.uniform(.30,.55))
    def gale(L,px,py,h,al): # the small twisters the big one keeps throwing out
        lean=rnd.uniform(.10,.24)*rnd.choice([-1,1]);ph=rnd.uniform(0,6)
        cen=lambda t:(px+h*(lean*t**1.4+.035*math.sin(t*7+ph)),py-t*h);rad=lambda t:h*(.030+.235*t**1.5)*(1+.10*math.sin(t*17+ph))
        g=cairo.LinearGradient(0,py,0,py-h);g.add_color_stop_rgba(0,1,.62,.28,.55*al);g.add_color_stop_rgba(.30,.50,.74,.92,.34*al);g.add_color_stop_rgba(.8,.62,.86,1,.20*al);g.add_color_stop_rgba(1,.62,.86,1,0)
        P=[cen(j/30) for j in range(31)];R=[rad(j/30) for j in range(31)]
        L.move_to(P[0][0]-R[0],P[0][1]);[L.line_to(q[0]-w,q[1]) for q,w in zip(P,R)];[L.line_to(q[0]+w,q[1]) for q,w in list(zip(P,R))[::-1]];L.close_path();L.set_source(g);L.fill()
        for j in range(110):
            t=rnd.random()**.85;w=rad(t)*rnd.uniform(.72,1.16);q=cen(t);a0=rnd.uniform(0,6.283);col=rnd.choice([(.90,.98,1),(.62,.88,1),(.62,.88,1),(1,.74,.40)]);L.set_source_rgba(*col,al*rnd.uniform(.16,.62)*min(1,1.25*(1-t)+.35))
            L.save();L.translate(*q);L.rotate(rnd.uniform(-.13,.13)+lean*.5);L.scale(1,.26);L.new_sub_path();L.arc(0,0,w,a0,a0+rnd.uniform(.5,2.4));L.restore();L.set_line_width(max(.6,rnd.uniform(.5,1.9)*h/(170*S)*S));L.stroke()
        for j in range(26): # grit kicked up at the foot
            an=rnd.uniform(-2.9,-.25);d=rnd.uniform(.05,.26)*h;L.set_source_rgba(1,.72,.38,al*rnd.uniform(.3,.9));L.arc(px+d*math.cos(an),py+d*.42*math.sin(an),rnd.uniform(.6,2.0)*S,0,7);L.fill()
        glow(L,px,py,h*.34,KEY,.42*al)
    spots=[(.60,.72,150),(.93,.76,190),(.985,.66,90),(.45,.67,80)] if mode=='d' else [(.10,.80,175),(.90,.80,200),(.235,.69,95),(.80,.68,84)]
    for u0,v0,h0 in spots: gale(bx,u0*W,v0*H,h0*S,.95)
    for i in range(3): # the purple flames he walks over
        px=([.52,.79,.87] if mode=='d' else [.20,.70,.90])[i]*W;py=[.90,.93,.88][i]*H;s=(11+3*(i%2))*S;glow(fx,px,py,s*4.0,(.62,.20,1),.30)
        def fl(L,s,col):
            L.move_to(px,py-2.3*s);L.curve_to(px+.3*s,py-1.2*s,px+1.05*s,py-.7*s,px+.92*s,py+.35*s);L.curve_to(px+.8*s,py+1.15*s,px-.8*s,py+1.15*s,px-.92*s,py+.35*s);L.curve_to(px-1.05*s,py-.5*s,px-.4*s,py-.7*s,px,py-2.3*s);L.set_source_rgba(*col);L.fill()
        fl(fx,s,(.40,.09,.74,.95));py+=s*.25;fl(fx,s*.66,(.66,.26,.92,.95));py+=s*.2;fl(fx,s*.34,(.95,.66,.95,1))
    for i in range(120): # sparks blown sideways
        px=rnd.uniform(.30 if mode=='d' else 0,1)*W;py=rnd.uniform(.05,.92)*H;l=(5+rnd.random()**2*26)*S;an=-.35+rnd.gauss(0,.30)
        fx.set_source_rgba(*(HOT if rnd.random()<.6 else KEY),rnd.uniform(.35,.95));fx.set_line_width(rnd.uniform(.8,2.2)*S);fx.move_to(px,py);fx.line_to(px+l*math.cos(an),py+l*math.sin(an));fx.stroke()
# drifting motes, three depths
for i in range(300):
    z=rnd.random();px=rnd.uniform(0,1)*W;py=rnd.uniform(0,1)*H;r=(.7+2.6*z**4)*S;L=fx if z>.72 else bx;col=HOT if rnd.random()<.6 else KEY
    if TH==1: col=(.92,.97,1);r*=1.35
    aL=rnd.uniform(.25,.95)*(.55 if px<W*.42 and mode=='d' else 1);L.set_source_rgba(*col,aL);L.arc(px,py,r,0,7);L.fill()
near,nxy=layer()
for i in range(16): # big out-of-focus foreground motes
    px=rnd.uniform(0,1)*W;py=rnd.uniform(.35,1)*H;nxy.set_source_rgba(*KEY,rnd.uniform(.20,.5));nxy.arc(px,py,rnd.uniform(5,15)*S,0,7);nxy.fill()
B,Fr,N=arr(back),arr(front),arr(near)
m3=mask[...,None]
bb=B*.85+blur(B,5*S)*.40+blur(B,22*S)*.50;ff=Fr*.9+blur(Fr,6*S)*.32+blur(Fr,26*S)*.45
c=c+bb*(1-m3)*.95+ff*.95+blur(N,7*S)*.5
# bloom
lum=c.max(2,keepdims=True);hi=c*np.clip((lum-.62)/.9,0,1);c=c+blur(hi,9*S)*.20+blur(hi,34*S)*.26+blur(hi,95*S)*.26
# filmic tone + grade
ex=[.78,.95,.95,.92][TH];c=np.maximum(c*ex,0);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=np.clip(c,0,1)**(1/2.2)
L=(c*[.30,.59,.11]).sum(2,keepdims=True).astype(np.float32)
sat=[.86,1.02,1.0,.98][TH];c=L+(c-L)*sat
sh=np.array([[.020,.034,.030],[.010,.020,.040],[.026,.012,.040],[.030,.014,.022]][TH],np.float32);c=c+sh*(1-L)**3
c=np.clip(c,0,1);c=c+(c*c*(3-2*c)-c)*.62  # contrast
yy,xx=np.mgrid[0:H,0:W].astype(np.float32);u=xx/W;v=yy/H
if mode=='d': dk=.36+.64*np.clip((u-.20)/.36,0,1)**1.1;vg=1-.42*np.clip(np.hypot((u-.70)*1.15,(v-.46)*1.05)-.34,0,1)
else: dk=1;vg=1-.55*np.clip(np.hypot((u-.5)*1.15,(v-.44)*.95)-.36,0,1)
bt=1-.55*np.clip((v-.74)/.26,0,1)**1.4
c=c*(dk*vg*bt)[...,None] if mode=='d' else c*(vg*bt)[...,None]
im=(np.clip(c,0,1)*255+.5).astype(np.uint8);TMP=tempfile.mkdtemp();im.tofile(TMP+'/i.raw')
R=max(2,round(3.6*S));subprocess.check_call([os.environ.get('KUWA','./kuwa'),str(W),str(H),str(R),'9',TMP+'/i.raw',TMP+'/o.raw'])
k=np.fromfile(TMP+'/o.raw',np.uint8).reshape(H,W,3).astype(np.float32);i0=im.astype(np.float32)
p=k*.72+i0*.28;p=p+(p-cv2.GaussianBlur(p,(0,0),1.3*S+.4))*.55
g=np.random.default_rng(3).normal(0,1,(H,W,1)).astype(np.float32);p=p+cv2.GaussianBlur(g,(0,0),.6)[...,None]*2.0
cv2.imwrite(out,np.clip(p,0,255).astype(np.uint8)[...,::-1])
