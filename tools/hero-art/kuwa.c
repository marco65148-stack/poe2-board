// anisotropic-free generalized Kuwahara: turns the clean render into brushy paint. in/out: raw rgb24
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
int main(int c,char**v){int W=atoi(v[1]),H=atoi(v[2]);int R=atoi(v[3]);float q=atof(v[4]);unsigned char*a=malloc(W*H*3),*o=malloc(W*H*3);FILE*f=fopen(v[5],"rb");if(fread(a,1,W*H*3,f)!=(size_t)W*H*3)return 1;fclose(f);
 int n=0;static int ox[400],oy[400];static float w[400][8];for(int y=-R;y<=R;y++)for(int x=-R;x<=R;x++){float r=sqrtf(x*x+y*y);if(r>R+.3f)continue;ox[n]=x;oy[n]=y;float g=expf(-r*r/(R*R*.45f)),an=atan2f(y,x);for(int k=0;k<8;k++){float d=an-k*.785398f;while(d>3.14159f)d-=6.28318f;while(d<-3.14159f)d+=6.28318f;float s=fmaxf(0,1-fabsf(d)/.785398f);w[n][k]=g*(r<.5f?.125f:s);}n++;}
 #pragma omp parallel for schedule(static)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){float m[8][3]={{0}},s2[8]={0},sw[8]={0};for(int i=0;i<n;i++){int X=x+ox[i],Y=y+oy[i];X=X<0?0:X>=W?W-1:X;Y=Y<0?0:Y>=H?H-1:Y;unsigned char*p=a+(Y*W+X)*3;float r=p[0],g=p[1],b=p[2],l=r*r+g*g+b*b;for(int k=0;k<8;k++){float u=w[i][k];sw[k]+=u;m[k][0]+=u*r;m[k][1]+=u*g;m[k][2]+=u*b;s2[k]+=u*l;}}
  float O[3]={0},T=0;for(int k=0;k<8;k++){float iw=1/(sw[k]+1e-6f),r=m[k][0]*iw,g=m[k][1]*iw,b=m[k][2]*iw;float va=fmaxf(s2[k]*iw-(r*r+g*g+b*b),0)/(255*255);float t=1/(1+powf(1000*va,.5f*q));O[0]+=t*r;O[1]+=t*g;O[2]+=t*b;T+=t;}
  unsigned char*p=o+(y*W+x)*3;for(int j=0;j<3;j++)p[j]=(unsigned char)fminf(255,O[j]/T+.5f);}
 f=fopen(v[6],"wb");fwrite(o,1,W*H*3,f);fclose(f);return 0;}
