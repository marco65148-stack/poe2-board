// Original scene renderer for the build heroes: same monk, same light rig, different weapon/element.
// gcc -O3 -march=native -ffast-math -fopenmp hero.c -o hero -lm
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
typedef struct{float x,y,z;}v3; typedef struct{float d;int m;}hit;
#define V(a,b,c) ((v3){a,b,c})
static inline v3 add(v3 a,v3 b){return V(a.x+b.x,a.y+b.y,a.z+b.z);}
static inline v3 sub(v3 a,v3 b){return V(a.x-b.x,a.y-b.y,a.z-b.z);}
static inline v3 mul(v3 a,float s){return V(a.x*s,a.y*s,a.z*s);}
static inline v3 mulv(v3 a,v3 b){return V(a.x*b.x,a.y*b.y,a.z*b.z);}
static inline float dot(v3 a,v3 b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline v3 cross(v3 a,v3 b){return V(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
static inline float len(v3 a){return sqrtf(dot(a,a));}
static inline v3 norm(v3 a){return mul(a,1.f/(len(a)+1e-9f));}
static inline float cl(float x,float a,float b){return x<a?a:x>b?b:x;}
static inline float mix(float a,float b,float t){return a+(b-a)*t;}
static inline v3 mixv(v3 a,v3 b,float t){return add(mul(a,1-t),mul(b,t));}
static inline float ss(float a,float b,float x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);}
static inline float smin(float a,float b,float k){float h=cl(.5f+.5f*(b-a)/k,0,1);return mix(b,a,h)-k*h*(1-h);}
static inline float smax(float a,float b,float k){return -smin(-a,-b,k);}
/* ---- noise ---- */
static float NT[64*64*64];
static inline float nt(int x,int y,int z){return NT[((z&63)<<12)|((y&63)<<6)|(x&63)];}
static float noise(v3 p){float fx=floorf(p.x),fy=floorf(p.y),fz=floorf(p.z);int x=(int)fx,y=(int)fy,z=(int)fz;float u=p.x-fx,v=p.y-fy,w=p.z-fz;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);
 float a=mix(mix(nt(x,y,z),nt(x+1,y,z),u),mix(nt(x,y+1,z),nt(x+1,y+1,z),u),v),b=mix(mix(nt(x,y,z+1),nt(x+1,y,z+1),u),mix(nt(x,y+1,z+1),nt(x+1,y+1,z+1),u),v);return mix(a,b,w);}
static float fbm(v3 p,int o){float s=0,a=.5f;for(int i=0;i<o;i++){s+=a*noise(p);p=add(mul(V(.80f*p.x+.60f*p.y,-.60f*p.x+.80f*p.y,p.z),2.03f),V(17.1f,9.2f,3.7f));a*=.5f;}return s;}
static float ridged(v3 p,int o){float s=0,a=.5f;for(int i=0;i<o;i++){float n=1-fabsf(2*noise(p)-1);s+=a*n*n;p=add(mul(p,2.1f),V(5.1f,19.2f,7.7f));a*=.5f;}return s;}
/* ---- primitives ---- */
static inline float sdCap(v3 p,v3 a,v3 b,float ra,float rb){v3 pa=sub(p,a),ba=sub(b,a);float h=cl(dot(pa,ba)/dot(ba,ba),0,1);return len(sub(pa,mul(ba,h)))-mix(ra,rb,h);}
static inline float sdEll(v3 p,v3 c,v3 r){v3 q=sub(p,c);v3 a=V(q.x/r.x,q.y/r.y,q.z/r.z);float k0=len(a);v3 b=V(q.x/(r.x*r.x),q.y/(r.y*r.y),q.z/(r.z*r.z));float k1=len(b)+1e-6f;return k0*(k0-1)/k1;}
static inline float sdBox(v3 p,v3 b){v3 q=V(fabsf(p.x)-b.x,fabsf(p.y)-b.y,fabsf(p.z)-b.z);v3 m=V(fmaxf(q.x,0),fmaxf(q.y,0),fmaxf(q.z,0));return len(m)+fminf(fmaxf(q.x,fmaxf(q.y,q.z)),0);}
static inline v3 rotY(v3 p,float a){float c=cosf(a),s=sinf(a);return V(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
static inline v3 rotZ(v3 p,float a){float c=cosf(a),s=sinf(a);return V(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
/* ---- scene globals ---- */
static int TH;              // 0 poison 1 ice 2 chaos 3 storm
#define T4(a,b,c,d) (TH==0?(a):TH==1?(b):TH==2?(c):(d))
static v3 SHL,ELL,WRL,HDL,SHR,ELR,WRR,HDR; // arms
static v3 BOW[25]; static float BOWR[25]; static v3 NOCK,TIP;
typedef struct{v3 g,dir,side,nrm;}sword; static sword SW[2];
typedef struct{v3 c;v3 ax[3];v3 r;float br;}shard; static shard SHD[160];static int NSH;
typedef struct{v3 a,dir,u,w;float L,R;}cry; static cry CR[60];static int NCR;
static v3 WDIR,SHN,SHU,SHV; // wand direction; shield facing, up, side
static float HR; // hood yaw
static float rnd(unsigned*s){*s=*s*1664525u+1013904223u;return ((*s>>8)&0xffffff)/16777216.f;}
static void basis(v3 n,v3*u,v3*w){v3 t=fabsf(n.y)<.95f?V(0,1,0):V(1,0,0);*u=norm(cross(t,n));*w=cross(n,*u);}
static void setup(){unsigned s=1234;for(int i=0;i<64*64*64;i++)NT[i]=rnd(&s);
 if(TH<2){ // archer, aiming to the right and up
  float a=.20f;v3 C=V(0,1.44f,0);
  #define RT(P) add(C,rotZ(sub(P,C),a))
  SHL=V(.17f,1.42f,.0f);ELL=RT(V(.45f,1.455f,.05f));WRL=RT(V(.69f,1.49f,.06f));HDL=RT(V(.755f,1.495f,.06f));
  SHR=V(-.17f,1.43f,0);ELR=RT(V(-.47f,1.53f,-.02f));WRR=RT(V(-.17f,1.52f,.07f));HDR=RT(V(-.10f,1.515f,.09f));
  NOCK=RT(V(-.06f,1.515f,.09f));TIP=RT(V(1.02f,1.515f,.06f));
  for(int i=0;i<25;i++){float t=-1+2*i/24.f,k=fabsf(t);float x=-.40f*k*k+.17f*powf(k,7)+.02f;float y=t*.86f*(1-.05f*k*k);BOW[i]=RT(V(.755f+x,1.495f+y,.06f));BOWR[i]=.027f*(1-.72f*k)+.005f+.012f*expf(-90*(k-.16f)*(k-.16f));}
  HR=-1.15f;
 }else if(TH==3){ // caster: wand raised into the storm, shield held low on the other side
  SHL=V(.18f,1.43f,0);ELL=V(.42f,1.50f,.02f);WRL=V(.56f,1.73f,.02f);HDL=V(.585f,1.785f,.02f);
  SHR=V(-.19f,1.42f,0);ELR=V(-.40f,1.20f,-.05f);WRR=V(-.50f,1.02f,-.14f);HDR=V(-.525f,.985f,-.155f);
  WDIR=norm(V(.36f,1.f,-.02f));TIP=add(HDL,mul(WDIR,.50f));NOCK=add(HDL,mul(WDIR,-.16f));HR=-.38f;
  SHN=norm(V(-.42f,.06f,-1.f));SHU=norm(sub(V(.10f,1.f,0),mul(SHN,dot(V(.10f,1.f,0),SHN))));SHV=cross(SHU,SHN);
 }else{
  SHL=V(.19f,1.42f,0);ELL=V(.36f,1.17f,-.03f);WRL=V(.45f,.96f,-.10f);HDL=V(.475f,.90f,-.12f);
  SHR=V(-.19f,1.42f,0);ELR=V(-.37f,1.18f,-.03f);WRR=V(-.47f,.98f,-.10f);HDR=V(-.495f,.92f,-.12f);
  float an[2]={1.02f,-1.12f};v3 H[2]={HDL,HDR};
  for(int i=0;i<2;i++){v3 d=norm(V(sinf(an[i]),-cosf(an[i]),-.10f));SW[i].g=H[i];SW[i].dir=d;v3 n=norm(V(.12f*(i?1:-1),.25f,-1));n=norm(sub(n,mul(d,dot(n,d))));SW[i].nrm=n;SW[i].side=cross(d,n);}
  HR=0;
 }
 s=77+TH*13;
 if(TH==2){NSH=120;for(int i=0;i<NSH;i++){float an=rnd(&s)*6.2832f,r=.9f+2.6f*powf(rnd(&s),.8f),z=1.2f+3.2f*rnd(&s);float sz=.03f+.13f*powf(rnd(&s),2.2f);SHD[i].c=V(r*cosf(an)*1.05f,1.75f+r*sinf(an)*.72f,z);if(SHD[i].c.y<.35f)SHD[i].c.y=.35f+rnd(&s);
   v3 n=norm(V(rnd(&s)-.5f,rnd(&s)-.5f,rnd(&s)-.5f)),u,w;basis(n,&u,&w);SHD[i].ax[0]=n;SHD[i].ax[1]=u;SHD[i].ax[2]=w;SHD[i].r=V(sz*(1.4f+1.2f*rnd(&s)),sz*(.5f+.4f*rnd(&s)),sz*(.25f+.3f*rnd(&s)));SHD[i].br=len(SHD[i].r)*1.05f;}}
 if(TH==1){NCR=0;struct{float x,z,h,r;int n;}G[]={{-1.75f,1.7f,1.75f,.17f,6},{1.95f,1.5f,2.25f,.21f,7},{-3.0f,2.9f,2.3f,.25f,6},{3.35f,3.0f,2.7f,.27f,6},{-.95f,.55f,.55f,.07f,6},{1.15f,.2f,.62f,.075f,6},{.3f,3.9f,2.2f,.24f,5},{-1.25f,-.75f,.34f,.05f,5}};
   for(int g=0;g<8;g++)for(int i=0;i<G[g].n;i++){float an=rnd(&s)*6.2832f,t=i?(.25f+.5f*rnd(&s)):.05f;cry*c=&CR[NCR++];c->a=V(G[g].x+cosf(an)*G[g].r*1.1f*(i>0),-.15f,G[g].z+sinf(an)*G[g].r*1.1f*(i>0));c->dir=norm(V(cosf(an)*t,1,sinf(an)*t));c->L=G[g].h*(i?.35f+.5f*rnd(&s):1);c->R=G[g].r*(i?.45f+.4f*rnd(&s):1);basis(c->dir,&c->u,&c->w);}}
}
static float hexCry(v3 p,cry*c){v3 q=sub(p,c->a);float y=dot(q,c->dir),x=dot(q,c->u),z=dot(q,c->w);float ax=fabsf(x),az=fabsf(z);float h=fmaxf(ax*.8660254f+az*.5f,az);float tip=c->L-c->R*2.1f;float rr=c->R*(1-.10f*y/c->L);float d1=h-rr;float d2=(h*.9f+(y-c->L)*.43f);float d=fmaxf(d1,y>tip?d2:d2);d=fmaxf(d,-y);return d*.95f;}
/* ground: shattered slabs */
static float VE; // edge distance of the last lookup
static float gh2(float x,float z,float*edge){float sx=x*1.55f,sz=z*1.15f;float wob=noise(V(x*2.3f,5,z*2.3f))-.5f;sx+=wob*.35f;sz+=wob*.35f;int ix=(int)floorf(sx),iz=(int)floorf(sz);float f1=9,f2=9;int cx=0,cz=0;float ox=0,oz=0;
 for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){int a=ix+i,b=iz+j;float px=a+.12f+.76f*nt(a,3,b),pz=b+.12f+.76f*nt(a,9,b);float dx=sx-px,dz=sz-pz,d=dx*dx+dz*dz;if(d<f1){f2=f1;f1=d;cx=a;cz=b;ox=dx;oz=dz;}else if(d<f2)f2=d;}
 float e=sqrtf(f2)-sqrtf(f1);*edge=e;float hr=nt(cx,17,cz),tx=nt(cx,21,cz)-.5f,tz=nt(cx,25,cz)-.5f;
 float amp=TH==1?.6f:1.f;float pl=(hr*hr*.24f-.10f+(ox*tx+oz*tz)*.26f)*amp;float n=(fbm(V(x*5.1f,4.2f,z*5.1f),4)-.47f)*.085f;float big=(ridged(V(x*.42f+3,1.7f,z*.42f),3)-.30f)*.30f;
 float plat=ss(1.05f,.45f,sqrtf(x*x*.55f+z*z));float h=mix(pl+big-.10f,.03f+.25f*pl,plat);float gap=ss(.17f,.0f,e);float bot=mix(big-.33f,-.03f,plat);h=mix(h,bot,gap);return h+n*(1-gap*.7f);}
static float gh(float x,float z){float e;return gh2(x,z,&e);}
static float cloth(float a,float y,float k){return .5f*sinf(a*7+1.7f*sinf(y*2.1f)+k)+.32f*sinf(a*13-2.3f*y+k*2.1f)+.18f*sinf(a*23+4*y+k);}
static hit figure(v3 p){hit H={1e9f,0};
 #define ADD(dd,mm) {float _d=(dd);if(_d<H.d){H.d=_d;H.m=mm;}}
 float lean=(TH<2)?.05f:0;
 /* robe */
 {float y=p.y;float t=cl((1.46f-y)/1.46f,0,1.05f);float cx=-.16f*t*t*t+lean*(1-t);float cz=-.10f*t*t;float qx=p.x-cx,qz=p.z-cz;float a=atan2f(qz,qx);float w=t<.33f?mix(.205f,.155f,ss(0,.33f,t)):mix(.155f,.50f,powf((t-.33f)/.67f,1.15f));float rz=w*mix(.66f,.80f,t);float f=cloth(a,y,.3f);float am=mix(.004f,.105f,t*t);float R=sqrtf(qx*qx/(w*w)+qz*qz/(rz*rz));float d=(R-1)*rz*.92f-f*am*.55f;float hem=.035f+.05f*sinf(a*5+1)+.03f*sinf(a*11);d=smax(d,hem-y,.02f);d=fmaxf(d,y-1.47f);d*=.62f;
  float wr=fbm(V(p.x*7,p.y*3.2f,p.z*7),3)-.44f;d-=wr*.018f;ADD(d,1);}
 /* front tabard slit -> gold trimmed back panel */
 {v3 q=V(p.x-(-.16f*powf(cl((1.46f-p.y)/1.46f,0,1),3)),p.y,p.z);float t=cl((1.02f-p.y)/.95f,0,1);float zc=-(mix(.10f,.42f,powf(t,1.1f)))-.10f*t*t;float d=sdBox(V(q.x,q.y-.60f,q.z-zc),V(.075f+.03f*t,.42f,.012f));d-=.006f*sinf(q.y*17+q.x*6);ADD(d*.7f,2);float e=fabsf(fabsf(q.x)-(.075f+.03f*t))-.006f;e=fmaxf(e,fmaxf(fabsf(q.y-.60f)-.42f,fabsf(q.z-zc)-.02f));ADD(e*.7f,3);}
 /* mantle / short cape */
 {float y=p.y;float t=cl((1.55f-y)/.52f,0,1.1f);float a=atan2f(p.z,p.x-lean);float w=mix(.10f,(TH<2)?.30f:.33f,powf(t,.62f));float rz=w*.74f;float f=cloth(a,y*2,1.9f);float R=sqrtf((p.x-lean)*(p.x-lean)/(w*w)+p.z*p.z/(rz*rz));float d=(R-1)*rz*.9f-f*mix(.003f,.026f,t);float hem=1.05f+.035f*sinf(a*6+.7f)+.022f*sinf(a*15)+(p.z>0?.1f:0);d=smax(d,hem-y,.012f);d=fmaxf(d,y-1.56f);d*=.66f;float wr=fbm(V(p.x*9,p.y*5,p.z*9+4),3)-.44f;d-=wr*.012f;if(d<H.d){H.d=smin(H.d,d,.012f);H.m=2;}
  float tr=fabsf(y-hem-.012f)-.007f;tr=fmaxf(tr,fabsf(d+.002f)-.007f);ADD(tr*.7f,3);}
 /* hood */
 {v3 c=V(lean,1.655f,0);v3 q=rotY(sub(p,c),HR);float d=sdEll(q,V(0,0,0),V(.128f,.158f,.150f));d=smin(d,sdCap(q,V(0,.10f,-.05f),V(0,.165f,-.155f),.062f,.022f),.075f);d=smin(d,sdCap(q,V(0,-.05f,-.02f),V(0,-.17f,-.01f),.115f,.175f),.07f);
  d+=.0045f*sinf(q.y*46+q.x*9+3*sinf(q.z*12))*ss(.10f,-.02f,q.y);d+=.006f*sinf(q.z*30+q.y*18);
  float op=sdEll(q,V(0,-.012f,.135f),V(.084f,.118f,.115f));float dd=smax(d,-op,.014f);if(dd<H.d+.02f){float s=smin(H.d,dd,.025f);if(dd<H.d)H.m=2;H.d=s;}
  float in=sdEll(q,V(0,-.01f,.03f),V(.095f,.125f,.115f));if(in<H.d){H.d=in;H.m=10;}
  float rim=fmaxf(fabsf(op)-.006f,fabsf(d)-.006f);ADD(rim*.8f,3);}
 /* belt */
 {float a=atan2f(p.z,p.x);float R=sqrtf(p.x*p.x/(.172f*.172f)+p.z*p.z/(.122f*.122f));float d=fmaxf(fabsf((R-1)*.122f)-.012f,fabsf(p.y-1.005f-.01f*sinf(a*2))-.028f);ADD(d*.8f,3);}
 /* arms */
 {float d=sdCap(p,SHL,ELL,.078f,.066f);d=smin(d,sdCap(p,ELL,WRL,.066f,.047f),.03f);d-=.006f*sinf(dot(p,V(60,38,20))+4*sinf(p.y*30));float e=sdCap(p,SHR,ELR,.080f,.068f);e=smin(e,sdCap(p,ELR,WRR,.068f,.046f),.03f);e-=.006f*sinf(dot(p,V(-60,38,20))+4*sinf(p.y*28));float m=fminf(d,e)*.85f;if(m<H.d+.04f){float s=smin(H.d,m,.03f);if(m<H.d)H.m=1;H.d=s;}
  v3 b0=add(WRL,mul(sub(ELL,WRL),.62f)),b1=add(WRR,mul(sub(ELR,WRR),.62f));float g=fminf(sdCap(p,b0,WRL,.060f,.050f),sdCap(p,b1,WRR,.060f,.049f));ADD(g,4);
  v3 u=norm(sub(ELL,WRL));float r1=fabsf(dot(sub(p,WRL),u)-.012f)-.008f;ADD(fmaxf(r1,sdCap(p,b0,WRL,.066f,.057f)),3);u=norm(sub(ELR,WRR));r1=fabsf(dot(sub(p,WRR),u)-.012f)-.008f;ADD(fmaxf(r1,sdCap(p,b1,WRR,.066f,.056f)),3);
  ADD(sdEll(p,HDL,V(.043f,.047f,.040f)),5);ADD(sdEll(p,HDR,V(.043f,.045f,.040f)),5);}
 /* long cape blown to the left */
 {float y=p.y;if(y<1.56f&&y>-.05f){float t=cl((1.50f-y)/1.32f,0,1);float sw=TH<2?.50f:TH==3?.46f:.34f;float cx=lean-.02f-sw*powf(t,1.7f)-.05f*sinf(t*5)*t;float hw=mix(.17f,.33f,powf(t,.8f));float u=(p.x-cx)/hw;float zc=-(mix(.085f,.30f,powf(t,.75f)))-.05f*cosf(u*1.4f)*(1-t)-.03f+(.020f+.055f*t)*sinf(u*8.5f+t*3.2f+1.1f*sinf(t*6))+.016f*t*sinf(u*19-t*7);zc+=.09f*u*u*(1-t*.6f);
   float d=fabsf(p.z-zc)-.007f;float ex=(fabsf(u)-1)*hw;float hemy=.20f+.10f*sinf(u*4+1)+.05f*sinf(u*13)+(u<0?.16f*u*u:.02f);d=smax(d,ex,.01f);d=fmaxf(d,hemy-y);d=fmaxf(d,y-1.50f);d*=.46f;float wr=fbm(V(p.x*8,p.y*4,2),3)-.44f;d-=wr*.008f;ADD(d,14);
   float tr=fmaxf(fabsf(p.z-zc)-.012f,fminf(fabsf(fabsf(u)-1+.035f)*hw-.0065f,fabsf(y-hemy-.02f)-.0065f));tr=fmaxf(tr,fmaxf(ex-.004f,fmaxf(hemy-.004f-y,y-1.47f)));ADD(tr*.46f,3);}}
 /* scarf ribbons blown to the left */
 for(int i=0;i<2;i++){float x0=-.10f+.02f*i,L=(TH<2?.85f:.80f)-.22f*i;float s=cl((x0-p.x)/L,0,1);float yc=1.50f-.035f*i+(TH<2?.34f:.20f)*s*(1-.25f*i)+.070f*sinf(s*7.0f+i*1.7f)*s;float zc=-.10f-.10f*s+.05f*sinf(s*9+i);float hw=mix(.055f,.030f,s)*(1-ss(.92f,1.f,s)*.8f);v3 q=V(p.x-(x0-s*L),p.y-yc,p.z-zc);float d=sdBox(V(q.x,q.y,q.z-.02f*sinf(p.y*40+s*20)),V(.004f,hw,.004f))-.004f;ADD(d*.55f,6);}
 return H;}
static float claw(v3 l,float a){float c=cosf(a),s=sinf(a);v3 A=V(.020f*c,.300f,.020f*s),B=V(.062f*c,.360f,.062f*s),C=V(.052f*c,.440f,.052f*s),D=V(.016f*c,.500f,.016f*s);return fminf(sdCap(l,A,B,.013f,.013f),fminf(sdCap(l,B,C,.013f,.009f),sdCap(l,C,D,.009f,.002f)));}
/* heater shield: l = side, up, facing */
static float heater(v3 l,float g){float y=l.y,ax=fabsf(l.x);float w=y>-.02f?.215f:.215f*sqrtf(cl(1-powf((-.02f-y)/.37f,1.55f),0,1));float top=.235f-.050f*cl(1-ax/.12f,0,1)*.0f+.028f*cl(ax/.21f,0,1);float d=fmaxf(ax-w,y-top);d=fmaxf(d,-.40f-y);return d+g;}
static hit weapon(v3 p){hit H={1e9f,0};
 if(TH==3){v3 q=sub(p,HDL);v3 u=norm(cross(WDIR,V(0,0,1))),w=cross(u,WDIR);v3 l=V(dot(q,u),dot(q,WDIR),dot(q,w));float wb=len(sub(l,V(0,.17f,0)))-.46f;if(wb>.1f){ADD(wb,7);}else{
  float tw=.004f*sinf(l.y*95+atan2f(l.z,l.x)*2);ADD((sdCap(l,V(0,-.19f,0),V(0,.31f,0),.013f,.019f)-tw)*.8f,7);ADD(sdEll(l,V(0,-.20f,0),V(.022f,.032f,.022f)),3);
  for(int k=0;k<3;k++){float y=k==0?.055f:k==1?.085f:.292f;ADD(fmaxf(sdCap(l,V(0,y-.012f,0),V(0,y+.012f,0),.025f+.004f*(k==2),.025f+.004f*(k==2)),fabsf(l.y-y)-.010f),3);}
  for(int k=0;k<4;k++)ADD(claw(l,.6f+k*1.5708f)*.85f,3);ADD(sdEll(l,V(0,.405f,0),V(.034f,.052f,.034f)),9);}
  q=sub(p,add(HDR,add(mul(SHN,.055f),mul(SHU,-.045f))));l=V(dot(q,SHV),dot(q,SHU),dot(q,SHN));wb=len(l)-.52f;if(wb>.1f){ADD(wb,4);return H;}
  float bow=.055f-.95f*l.x*l.x-.28f*l.y*l.y;float z=l.z-bow; // curved face
  float dent=.004f*noise(mul(l,34));ADD(fmaxf(heater(l,0),fabsf(z)-.012f+dent)*.62f,4);ADD(fmaxf(fabsf(heater(l,.014f))-.014f,fabsf(z-.006f)-.017f)*.62f,3);
  float cr=fmaxf(fminf(fabsf(l.x)-.011f,fabsf(l.y-.055f)-.011f),heater(l,.03f));ADD(fmaxf(cr,fabsf(z-.010f)-.011f)*.62f,3);
  ADD(sdEll(V(l.x,l.y-.055f,z-.016f),V(0,0,0),V(.046f,.046f,.034f))*.8f,3);ADD(sdEll(V(l.x,l.y-.055f,z-.040f),V(0,0,0),V(.021f,.021f,.018f)),9);return H;}
 if(TH<2){ if(len(sub(p,HDL))<1.35f){float d=1e9f;for(int i=0;i<24;i++){float e=sdCap(p,BOW[i],BOW[i+1],BOWR[i],BOWR[i+1]);if(e<d)d=e;}ADD(d,7);
   /* gold fittings */ ADD(sdCap(p,BOW[8],BOW[9],.034f,.030f),3);ADD(sdCap(p,BOW[15],BOW[16],.030f,.034f),3);ADD(sdCap(p,BOW[0],add(BOW[0],mul(norm(sub(BOW[0],BOW[2])),.05f)),.012f,.002f),3);ADD(sdCap(p,BOW[24],add(BOW[24],mul(norm(sub(BOW[24],BOW[22])),.05f)),.012f,.002f),3);
   /* barbs */ v3 ax=norm(sub(TIP,NOCK)),up=norm(sub(BOW[24],BOW[0]));for(int k=-1;k<=1;k+=2){v3 b=BOW[k<0?6:18];ADD(sdCap(p,b,add(b,add(mul(ax,.13f),mul(up,.10f*k))),.016f,.002f),7);b=BOW[k<0?3:21];ADD(sdCap(p,b,add(b,add(mul(ax,.10f),mul(up,.09f*k))),.012f,.002f),7);}
   ADD(sdCap(p,BOW[0],NOCK,.0028f,.0028f),9);ADD(sdCap(p,BOW[24],NOCK,.0028f,.0028f),9);
   ADD(sdCap(p,NOCK,TIP,.0065f,.0065f),8);v3 bk=add(TIP,mul(ax,-.10f));ADD(sdCap(p,bk,add(TIP,mul(ax,.05f)),.030f,.001f),9);
   for(int k=0;k<3;k++){v3 f=add(NOCK,mul(ax,.03f+.03f*k));ADD(sdCap(p,add(f,mul(up,.022f)),add(f,mul(up,-.022f)),.003f,.003f),3);}
  }else{float d=len(sub(p,HDL))-1.2f;ADD(d,7);}
 }else for(int i=0;i<2;i++){sword*s=&SW[i];v3 q=sub(p,s->g);v3 l=V(dot(q,s->side),dot(q,s->dir),dot(q,s->nrm));if(fabsf(l.x)>.4f||l.y<-.5f||l.y>1.8f||fabsf(l.z)>.3f){float d=sdBox(sub(l,V(0,.65f,0)),V(.25f,1.05f,.1f));ADD(d+.02f,4);continue;}
   float L=1.42f;float y=l.y;float w=.088f*(1-.18f*cl(y/L,0,1));w*=y>L-.30f?cl((L-y)/.30f,0,1):1;float nt1=.020f*ss(.03f,0,fabsf(y-.38f)-.02f)+.016f*ss(.03f,0,fabsf(y-.62f)-.015f);w+=nt1*.8f;
   float ex=fabsf(l.x),th=.020f*(1-ex/(w+.0001f));th=fmaxf(th,0);float fl=ex<.020f&&y>.16f&&y<1.05f?.009f:0;float d=fmaxf(ex-w,fabsf(l.z)-th-.0015f+fl);d=fmaxf(d,fmaxf(.10f-y,y-L));ADD(d*.62f,4);
   float rn=fmaxf(ex-.007f,fabsf(l.z)-.017f);rn=fmaxf(rn,fmaxf(.20f-y,y-1.02f));ADD(rn*.7f,9);
   float cg=1e9f;for(int k=-1;k<=1;k+=2){float e=sdCap(l,V(0,.09f,0),V(.17f*k,.065f,0),.028f,.020f);e=smin(e,sdCap(l,V(.17f*k,.065f,0),V(.235f*k,.135f,0),.020f,.004f),.02f);cg=fminf(cg,e);}ADD(cg,3);ADD(len(sub(l,V(0,.09f,-.025f)))-.026f,9);
   ADD(sdCap(l,V(0,.07f,0),V(0,-.26f,0),.017f,.017f)+.002f*sinf(y*150),7);ADD(sdEll(l,V(0,-.29f,0),V(.032f,.040f,.028f)),3);}
 return H;}
static hit map(v3 p,int cheap){hit H={1e9f,0};
 float fb=len(V(p.x*.9f,p.y-.9f,p.z))-1.05f;if(fb<.15f){hit f=figure(p);H=f;}else ADD(fb,1);
 float wb=TH==3?fminf(len(sub(p,add(HDL,mul(WDIR,.17f))))-.45f,len(sub(p,HDR))-.55f):TH<2?len(sub(p,HDL))-1.05f:len(V(p.x*.62f,(p.y-.55f)*.9f,p.z))-1.15f;if(wb<.1f){hit w=weapon(p);if(w.d<H.d)H=w;}else ADD(wb,7);
 if(p.y<.95f){float h=gh(p.x,p.z);float d=(p.y-h)*.34f;ADD(d,11);}else ADD((p.y-.62f)*.6f,11);
 if(TH==1)for(int i=0;i<NCR;i++){cry*c=&CR[i];v3 m=add(c->a,mul(c->dir,c->L*.5f));float b=len(sub(p,m))-(c->L*.55f+c->R);if(b>H.d)continue;if(b>.2f){ADD(b,12);}else ADD(hexCry(p,c),12);}
 if(TH==2)for(int i=0;i<NSH;i++){shard*c=&SHD[i];v3 q=sub(p,c->c);float b=len(q)-c->br;if(b>H.d)continue;if(b>.1f){ADD(b+.02f,13);continue;}v3 l=V(dot(q,c->ax[0]),dot(q,c->ax[1]),dot(q,c->ax[2]));float tp=1-.75f*cl(fabsf(l.x)/c->r.x,0,1);float d=fmaxf(fmaxf(fabsf(l.x)-c->r.x,(fabsf(l.y)-c->r.y*tp)),(fabsf(l.z)-c->r.z*tp));ADD(d*.7f,13);}
 (void)cheap;return H;}
static v3 nrm(v3 p,float e){float a=map(V(p.x+e,p.y-e,p.z-e),0).d,b=map(V(p.x-e,p.y-e,p.z+e),0).d,c=map(V(p.x-e,p.y+e,p.z-e),0).d,d=map(V(p.x+e,p.y+e,p.z+e),0).d;return norm(V(a-b-c+d,-a-b+c+d,-a+b-c+d));}
static float shadow(v3 p,v3 l,float mx,float k,int n){float t=.03f,r=1;for(int i=0;i<n&&t<mx;i++){float d=map(add(p,mul(l,t)),1).d;if(d<.0012f)return 0;r=fminf(r,k*d/t);t+=cl(d,.015f,.35f);}return cl(r,0,1);}
static float ao(v3 p,v3 n){float o=0,s=1;for(int i=1;i<=5;i++){float h=.012f+.075f*i;float d=map(add(p,mul(n,h)),1).d;o+=(h-d)*s;s*=.72f;}return cl(1-1.5f*o,0,1);}
/* ---- palette ---- */
static v3 KEY,KEY2,AMB,FOG,WARM; static v3 LP; // light pos
static void pal(){WARM=V(1.0f,.78f,.50f);
 if(TH==0){KEY=V(.62f,1.0f,.16f);KEY2=V(.92f,1.f,.45f);AMB=V(.030f,.048f,.026f);FOG=V(.030f,.062f,.020f);}
 if(TH==1){KEY=V(.30f,.72f,1.0f);KEY2=V(.75f,.94f,1.f);AMB=V(.022f,.045f,.075f);FOG=V(.020f,.052f,.098f);}
 if(TH==3){KEY=V(1.0f,.42f,.12f);KEY2=V(1.f,.80f,.46f);AMB=V(.040f,.034f,.046f);FOG=V(.070f,.030f,.018f);}
 if(TH==2){KEY=V(.74f,.26f,1.0f);KEY2=V(1.f,.62f,.95f);AMB=V(.040f,.022f,.062f);FOG=V(.050f,.018f,.085f);}
 LP=V(.05f,1.95f,2.6f);}
/* background: element-coloured storm around a bright core */
static float billow(v3 p,int o){float r=0,a=.5f;for(int i=0;i<o;i++){r+=a*fabsf(2*noise(p)-1);p=add(mul(V(.80f*p.x+.60f*p.y,-.60f*p.x+.80f*p.y,p.z),2.07f),V(11.3f,4.1f,8.8f));a*=.52f;}return r;}
/* one tall twister: fire on the outside, frost running through it */
static v3 funnel(v3 c,float x,float y,float r,float w1,float w2,float bl){float h=y+.215f;if(h<0)h=0; // 0 at the horizon
 float ax=.020f+.050f*sinf(h*8.2f+.5f)*ss(.0f,.22f,h)+.050f*h;float R=.040f+.40f*powf(h,1.42f);R*=1+.16f*(noise(V(h*16,3,1))-.5f)+.05f*sinf(h*34.f);
 float dx=x-ax,q=dx/R,aq=fabsf(q);float yy=h+.16f*R*q*q*.0f-.20f*R*sqrtf(cl(1-q*q,0,1)); // rings seen from below: sag in the middle
 float a=asinf(cl(q,-1,1));float tw=19.f*h/(.30f+h);
 float s1=fbm(V(a*.62f+tw,yy*44.f-a*1.9f,2),5),s2=fbm(V(a*.85f+tw*1.4f+4,yy*92.f-a*3.4f,6),4),s3=noise(V(a*1.3f+tw*1.8f,yy*190.f-a*6.f,9));
 float band=ss(.36f,.66f,s1*.66f+s2*.36f);float fine=.55f+.9f*(s2-.5f)+.5f*(s3-.5f);
 float soft=.03f+.10f*h;float rag=.34f*(s1-.5f)+.20f*(w2-.5f);float in=ss(1+soft,1-soft-.05f,aq+rag*ss(.02f,.3f,h));
 float round=sqrtf(cl(1-q*q,0,1));float lit=.34f+.66f*round;
 v3 dark=mul(V(.150f,.034f,.016f),.5f+fine);v3 hot=mixv(V(.86f,.20f,.035f),V(1.f,.62f,.22f),cl(fine*.95f-.10f,0,1));
 v3 fire=mixv(dark,mul(hot,.40f+.75f*fine),band*lit);
 float cs=fbm(V(a*.55f+tw+9,yy*30.f-a*2.4f,21),4);float fr=ss(.535f,.66f,cs)*ss(.02f,.12f,h);
 v3 ice=mul(mixv(V(.05f,.20f,.40f),V(.62f,.90f,1.f),cl(fine*1.25f-.22f,0,1)),(.40f+.85f*fine)*(.45f+.65f*round));
 v3 t=mixv(fire,ice,fr*.92f);t=add(t,mul(V(1.f,.46f,.15f),powf(cl(aq,0,1),6)*.35f*(.4f+fine)));
 c=add(c,mul(KEY,expf(-fmaxf(aq-1,0)*R*13.f)*(.20f+.16f*bl)*(1-in)));c=mixv(c,t,in*.98f);
 float base=expf(-powf((h-.012f)/.030f,2))*expf(-powf(dx/.17f,2));c=add(c,mul(V(1.f,.46f,.17f),base*(.35f+.9f*w1))); // dust ring where it touches down
 float deb=ss(.71f,.77f,noise(V(x*95+tw,y*70,5)))*expf(-powf((aq-1.14f)*3.0f,2))*ss(.05f,.2f,h);c=mul(c,1-.7f*deb);
 (void)r;(void)s3;return c;}
static v3 sky(v3 d){float u=d.x/d.z,v=d.y/d.z;
 float x=u-.015f,y=v-.115f;float r=sqrtf(x*x+y*y*1.1f);v3 q=V(x*4.6f,y*5.2f,TH*7.f);
 float w1=fbm(add(q,V(0,0,2)),5),w2=fbm(add(V(q.x*1.75f+1.5f*w1,q.y*1.75f-1.3f*w1,q.z),V(3,1,5)),6);float bl=billow(V(q.x*2.5f+w2*1.4f,q.y*2.7f-w1,q.z+3),6);
 float cloud=ss(.40f,.80f,w2*.80f+bl*.42f),dk=ss(.53f,.36f,w1);float core=expf(-r*r*120),halo=expf(-r*9.5f),wide=expf(-r*3.2f);
 v3 c=mul(FOG,.13f+.85f*wide);c=add(c,mul(KEY,cloud*(.012f+.50f*halo+.115f*wide)));c=mul(c,1-.72f*dk*(1-core));
 if(TH==0){ // one big toxic burst with a crisp cauliflower rim, small puffs around it
  float R=r*(1.f+.10f*x/(r+.01f))+.30f*(.36f-bl)+.10f*(.47f-w2);float B=ss(.225f,.150f,R);float b2=billow(V((x+.012f)*11.5f+w2*1.4f,(y-.012f)*14.f-w1,q.z+3),6);float sh=cl((bl-b2)*3.2f+.5f,0,1.4f);float hot=expf(-r*r*44);
  v3 in=add(mul(V(.16f,.30f,.03f),.55f+.6f*sh),mul(mixv(V(.42f,.72f,.06f),V(.95f,1.f,.36f),hot),(.10f+1.05f*hot)*(.25f+.95f*sh)));float rim=ss(.255f,.205f,R)*(1-ss(.205f,.150f,R));
  c=mixv(c,in,B);c=add(c,mul(V(.55f,.95f,.10f),rim*(.10f+.35f*halo)));c=add(c,mul(KEY,halo*.10f));}
 if(TH==1){float mx=x+.000f,my=y+.005f;float rm=sqrtf(mx*mx+my*my);float disc=ss(.1285f,.1255f,rm);float tex=fbm(V(mx*16,my*16,3),5);float lim=sqrtf(cl(1-rm*rm/(.127f*.127f),0,1));v3 mc=mul(V(.62f,.88f,1.f),(.36f+.52f*ss(.30f,.72f,tex))*(.55f+.45f*lim));c=mixv(c,add(mc,mul(c,.25f)),disc*(1-.55f*cloud*ss(-.02f,-.10f,my)));c=add(c,mul(V(.35f,.78f,1.f),(1-disc)*expf(-fmaxf(rm-.127f,0)*17)*.36f));
  float au=expf(-powf((y-.155f-.045f*sinf(x*8+1.2f)-.05f*(w1-.5f))*17,2));au+=.7f*expf(-powf((y-.235f-.040f*sinf(x*6-1))*19,2));float st=.35f+.65f*noise(V(x*80,y*1.8f,3));c=add(c,mul(V(.10f,.85f,.72f),au*.20f*st*ss(.85f,.10f,fabsf(x))));}
 if(TH==2){float yy=y+.03f;float env=powf(cl(1-powf(fabsf(yy-.045f)/.265f,2),0,1),.6f);float jx=.030f*(noise(V(yy*22,1,1))-.5f)+.018f*(noise(V(yy*66,4,1))-.5f)+.012f*sinf(yy*13);float ww=(.026f+.024f*(noise(V(yy*34,x>jx?7:2,3))-.5f)*2+.010f*(noise(V(yy*95,x>jx?5:9,3))-.5f)*2)*env;float dx=fabsf(x-jx);float in=ss(ww,ww-.006f,dx)*(env>0);float ed=expf(-powf((dx-ww)*150,2))*env;float vein=ss(.40f,.75f,fbm(V(x*46,y*15,5),4));
  c=add(c,mul(KEY,.16f*expf(-dx*9)*env));c=mixv(c,mixv(V(.42f,.10f,.80f),V(1.35f,1.05f,1.35f),vein*.75f+.45f*ss(ww,.0f,dx)),in);c=add(c,mul(V(.95f,.45f,1.f),ed*1.3f+expf(-dx*30)*env*.45f));}
 /* far ridges */
 for(int k=0;k<3;k++){float s=7.5f-1.8f*k;float hh=-.035f-.022f*k+(.150f-.040f*k)*(ridged(V(u*s+k*9.3f,k*3.1f+TH*5,1.5f),5)-.28f)*(.50f+.85f*ss(.04f,.42f,fabsf(u)));float m=ss(hh+.004f,hh-.004f,v);v3 rc=mul(add(mul(FOG,.8f),mul(KEY,.12f*wide)),(.50f-.15f*k)*(.7f+1.1f*ss(-.06f,.06f,v)));c=mixv(c,rc,m*(.80f+.07f*k));}
 if(TH==3)c=funnel(c,x,y,r,w1,w2,bl);
 return c;}
typedef struct{v3 c;float t;int m;}res;
static float fogd(v3 p){float h=expf(-fmaxf(p.y+.1f,0)*1.25f);float n=fbm(V(p.x*.75f+3,p.y*1.3f,p.z*.75f+TH),4);return h*ss(.28f,.75f,n)*.30f+.010f;}
static res shade(v3 ro,v3 rd){res R;float t=.0f;hit h={0,0};int hitf=0;float mx=15;
 t=2.6f;for(int i=0;i<300;i++){v3 p=add(ro,mul(rd,t));h=map(p,0);if(h.d<.0007f*t*.35f+.0002f){hitf=1;break;}t+=h.d*.92f;if(t>mx)break;}
 v3 col;R.m=0;R.t=mx;
 if(!hitf)col=sky(rd);else{v3 p=add(ro,mul(rd,t));R.t=t;R.m=h.m;v3 n=nrm(p,h.m==11?.0045f:.0011f+.0002f*t);v3 v=mul(rd,-1);
  v3 L=sub(LP,p);float ld=len(L);L=mul(L,1/ld);float att=9.0f/(1+.55f*ld*ld);float sh=h.m==12?1:shadow(add(p,mul(n,.010f+.002f*t)),L,ld,14,42);
  v3 K=norm(V(-.62f,.72f,-.80f));v3 pk=add(p,mul(n,.012f+.003f*t));float shk=shadow(pk,K,4,9,26);float oc=ao(p,n);
  float ndl=cl(dot(n,L),0,1),ndk=cl(dot(n,K),0,1),fr=powf(1-cl(dot(n,v),0,1),3.2f);v3 H1=norm(add(L,v)),H2=norm(add(K,v));
  float wrap=cl((dot(n,L)+.35f)/1.35f,0,1);v3 alb=V(.1f,.1f,.1f);float spec=.1f,gl=18,met=0;v3 em=V(0,0,0);float sheen=.4f;
  v3 kc=WARM;float kI=.42f;
  switch(h.m){
   case 1:{float n1=fbm(V(p.x*26,p.y*9,p.z*26),4);alb=mul(T4(V(.115f,.120f,.080f),V(.085f,.105f,.140f),V(.110f,.078f,.135f),V(.112f,.092f,.092f)),.55f+.95f*n1);spec=.05f;sheen=.55f;}break;
   case 2:{float n1=fbm(V(p.x*30,p.y*14,p.z*30),4);alb=mul(T4(V(.150f,.165f,.090f),V(.120f,.155f,.205f),V(.155f,.095f,.190f),V(.190f,.120f,.080f)),.55f+.95f*n1);spec=.06f;sheen=.65f;}break;
   case 14:{float n1=fbm(V(p.x*22,p.y*9,p.z*22),4);alb=mul(T4(V(.105f,.120f,.065f),V(.080f,.110f,.165f),V(.120f,.060f,.150f),V(.165f,.070f,.036f)),.55f+.95f*n1);spec=.06f;sheen=.75f;}break;
   case 3:alb=V(.95f,.62f,.24f);met=1;spec=.9f;gl=42;break;
   case 4:{float n1=fbm(V(p.x*20,p.y*20,p.z*20),4);alb=mul(TH==2?V(.62f,.50f,.74f):V(.42f,.44f,.46f),.55f+.7f*n1);met=1;spec=1.1f;gl=60;}break;
   case 5:alb=V(.20f,.13f,.09f);spec=.1f;break;
   case 6:alb=T4(V(.42f,.20f,.05f),V(.48f,.52f,.60f),V(.44f,.07f,.24f),V(.07f,.30f,.46f));sheen=.8f;break;
   case 7:alb=T4(V(.16f,.12f,.055f),V(.40f,.55f,.68f),V(.10f,.06f,.08f),V(.20f,.12f,.06f));spec=.55f;gl=46;break;
   case 8:alb=V(.3f,.25f,.2f);em=mul(KEY2,.9f);break;
   case 9:alb=V(0,0,0);em=mul(TH==2?mixv(KEY,KEY2,.6f):KEY2,TH==2?1.25f:3.0f);break;
   case 10:alb=V(.004f,.004f,.005f);sheen=0;spec=0;kI=0;break;
   case 11:{float e;gh2(p.x,p.z,&e);float n1=fbm(V(p.x*8,p.y*9,p.z*8),5);float up=ss(.45f,.92f,n.y);v3 bn=norm(add(n,mul(V(noise(mul(p,30))-.5f,.1f,noise(add(mul(p,30),V(9,3,1)))-.5f),.65f)));n=bn;ndl=cl(dot(n,L),0,1);ndk=cl(dot(n,K),0,1);H1=norm(add(L,v));float far=ss(.5f,1.6f,len(V(p.x*.8f,0,p.z)));float gap=ss(.115f,.02f,e);
     if(TH==0){alb=mul(V(.085f,.082f,.060f),.35f+1.3f*n1);alb=mixv(alb,V(.050f,.085f,.022f),up*n1*.8f);spec=.45f;gl=30;float l=ss(-.13f,-.24f,p.y);l=fmaxf(l,gap*far*.9f);em=mul(mixv(KEY,KEY2,.25f),l*(.20f+.95f*fbm(V(p.x*4,2,p.z*4),4)));if(l>.4f){spec=1.4f;gl=70;}}
     else if(TH==1){alb=mixv(mul(V(.085f,.115f,.150f),.45f+n1),V(.50f,.62f,.74f),up*ss(.30f,.62f,n1+.12f)*(1-gap));spec=.7f;gl=52;em=mul(V(.10f,.42f,.70f),gap*far*.45f);}
     else if(TH==3){alb=mixv(mul(V(.095f,.078f,.070f),.35f+1.35f*n1),V(.34f,.44f,.54f),up*ss(.50f,.74f,n1+.10f)*(1-gap)*.55f);spec=.55f;gl=34;em=mul(V(1.f,.30f,.07f),gap*far*(.16f+1.5f*powf(noise(V(p.x*1.3f,7,p.z*1.3f)),2)));}
     else{alb=mul(V(.080f,.070f,.092f),.35f+1.35f*n1);spec=.42f;gl=28;em=mul(V(.86f,.24f,1.f),gap*far*(.25f+1.6f*powf(noise(V(p.x*1.3f,7,p.z*1.3f)),2)));}
     sheen=.10f;}break;
   case 12:{alb=V(.10f,.24f,.36f);float in=0;for(int i=1;i<=6;i++){float d=map(add(p,mul(rd,.045f*i)),1).d;in+=cl(-d,0,.12f);}float thin=expf(-in*5.5f);v3 bk=sky(norm(V(rd.x+n.x*.22f,rd.y+n.y*.16f,rd.z)));em=add(mul(mulv(bk,V(.55f,.85f,1.f)),.50f*thin+.10f),mul(V(.10f,.32f,.52f),.16f+.25f*thin));em=add(em,mul(V(.8f,.95f,1),fr*.55f));spec=1.6f;gl=110;sheen=.3f;float fl=ss(.60f,.72f,fbm(V(p.x*9,p.y*5,p.z*9),4));em=add(em,mul(V(.6f,.85f,1.f),fl*.12f));}break;
   case 13:{float n1=fbm(mul(p,8),4);alb=mul(V(.10f,.085f,.115f),.4f+1.3f*n1);spec=.5f;gl=30;sheen=.9f;}break;
  }
  col=V(0,0,0);v3 dif=mul(alb,1-met*.75f);
  col=add(col,mulv(dif,mul(KEY,(h.m<=2||h.m==6||h.m==14?wrap*.35f+ndl*.65f:ndl)*att*mix(sh,1,h.m<=2||h.m==14?.12f:0))));
  col=add(col,mulv(dif,mul(kc,ndk*mix(.25f,1,shk)*kI)));
  v3 hemi=mixv(mul(AMB,.35f),add(AMB,mul(KEY,.05f)),.5f+.5f*n.y);col=add(col,mulv(alb,mul(hemi,3.2f*oc)));
  float s1=powf(cl(dot(n,H1),0,1),gl)*spec*(gl+8)/40.f,s2=powf(cl(dot(n,H2),0,1),gl)*spec*(gl+8)/40.f;v3 sc=met>0?alb:V(1,1,1);
  col=add(col,mulv(sc,mul(KEY2,s1*att*sh*.55f)));col=add(col,mulv(sc,mul(kc,s2*shk*.55f)));
  if(met>0){v3 r=sub(rd,mul(n,2*dot(rd,n)));float e=ss(-.2f,.9f,r.z)*ss(-.5f,.6f,r.y+.2f);col=add(col,mulv(alb,add(mul(KEY,e*.55f*oc),mul(kc,.10f*ss(0,1,r.y)*oc))));}
  if(h.m==14||h.m==6){float tl=cl(dot(n,mul(L,-1)),0,1);col=add(col,mulv(mul(alb,3.2f),mul(KEY,tl*att*.11f)));}
  float back=ss(-.35f,.55f,dot(n,norm(V(0,.25f,1)))*1.f+fr);col=add(col,mul(mixv(KEY,KEY2,.45f),fr*sheen*back*mix(.45f,1,sh)*3.8f*(.30f+.70f*oc)));
  col=mul(col,mix(.35f,1,oc));col=add(col,em);
  float fg=1-expf(-fmaxf(t-5.2f,0)*.115f);col=mixv(col,mul(add(mul(FOG,.6f),mul(KEY,.035f)),.85f),fg*(h.m==12?.45f:.85f));
 }
 /* volume */
 {float T=1;v3 acc=V(0,0,0);float t0=3.0f,t1=fminf(R.t,9.5f);int N=26;float dt=(t1-t0)/N;float j=noise(V(rd.x*900,rd.y*900,1))*.9f;if(dt>0)for(int i=0;i<N;i++){float tt=t0+(i+j)*dt;v3 p=add(ro,mul(rd,tt));float d=fogd(p);if(d<.002f)continue;v3 L=sub(LP,p);float ld=len(L);L=mul(L,1/ld);float sh=1;if(fabsf(p.x)<2.2f&&p.z<2.4f){float s=.05f;for(int k=0;k<9;k++){float q=map(add(p,mul(L,s)),1).d;if(q<.01f){sh=0;break;}s+=fmaxf(q,.09f);if(s>ld)break;}}
   float ph=.35f+.9f*powf(cl(dot(rd,L)*.5f+.5f,0,1),6);v3 li=mul(KEY,sh*ph*3.4f/(1+.95f*ld*ld));li=add(li,mul(FOG,.55f));float a=1-expf(-d*dt*1.05f);acc=add(acc,mul(li,a*T));T*=1-a;}
  col=add(mul(col,T),acc);}
 R.c=col;return R;}
int main(int c,char**v){TH=atoi(v[1]);int W=atoi(v[2]),Hh=atoi(v[3]);int cam=atoi(v[4]);int spp=atoi(v[5]);setup();pal();
 float *o=malloc(sizeof(float)*W*Hh*5);
 v3 ro,ta;float f;float shx; // principal shift moves the figure off-centre without tilting the lens
 if(cam==0){ro=V(-.10f,.86f,-6.4f);ta=V(0,1.06f,0);f=4.05f;shx=1.02f;}else{ro=V(-.05f,.86f,-6.4f);ta=V(0,1.00f,0);f=4.25f;shx=.0f;}
 if(TH==3&&cam==1)shx=-.02f; if(TH==3&&cam==0)shx=.98f;
 if(TH<2&&cam==1)shx=-.10f; if(TH<2&&cam==0)shx=.90f;
 v3 F=norm(sub(ta,ro)),Rr=norm(cross(V(0,1,0),F)),U=cross(F,Rr);
 #pragma omp parallel for schedule(dynamic,4)
 for(int y=0;y<Hh;y++)for(int x=0;x<W;x++){v3 a=V(0,0,0);float al=0,md=0;for(int s=0;s<spp;s++){float jx=((s*2+1)%(2*spp))/(2.f*spp),jy=(((s*7+3)*2+1)%(2*spp))/(2.f*spp);if(spp==1)jx=jy=.5f;float px=(2*(x+jx)-W)/Hh-shx,py=(Hh-2*(y+jy))/Hh;v3 rd=norm(add(add(mul(Rr,px),mul(U,py)),mul(F,f)));res r=shade(ro,rd);float m=fmaxf(r.c.x,fmaxf(r.c.y,r.c.z));r.c=mul(r.c,1/(1+m*.18f));a=add(a,r.c);al+=(r.m>=1&&r.m<=10)||r.m==14;md+=r.t;}
  a=mul(a,1.f/spp);float m=fmaxf(a.x,fmaxf(a.y,a.z));a=mul(a,1/(1-fminf(m*.18f,.95f)));float*q=o+(y*W+x)*5;q[0]=a.x;q[1]=a.y;q[2]=a.z;q[3]=al/spp;q[4]=md/spp;}
 FILE*fp=fopen(v[6],"wb");fwrite(o,sizeof(float),W*Hh*5,fp);fclose(fp);
 /* projected key points for the 2D overlay pass */
 int hand=TH<2||TH==3;v3 P[]={hand?TIP:SW[0].g,hand?NOCK:SW[1].g,LP,V(0,1.65f,0),V(0,0,0),TH==3?HDR:TH<2?BOW[0]:add(SW[0].g,mul(SW[0].dir,1.42f)),TH==3?HDL:TH<2?BOW[24]:add(SW[1].g,mul(SW[1].dir,1.42f))};
 for(int i=0;i<7;i++){v3 q=sub(P[i],ro);float z=dot(q,F);float px=dot(q,Rr)/z*f+shx,py=dot(q,U)/z*f;printf("%.1f,%.1f ",(px*Hh+W)/2,(Hh-py*Hh)/2);}printf("\n");return 0;}
