// gcc -O3 -shared -fPIC raster.c -o raster.so : fills triangles given in pixels with interpolated values.
#include <math.h>
void raster(const float*uv,const float*at,int n,int k,int W,int H,float*out,int*id){
 for(int t=0;t<n;t++){const float*p=uv+t*6;const float*a=at+(long)t*3*k;float x0=p[0],y0=p[1],x1=p[2],y1=p[3],x2=p[4],y2=p[5];float d=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(fabsf(d)<1e-9f)continue;
  int ax=(int)floorf(fminf(x0,fminf(x1,x2))-.6f),bx=(int)ceilf(fmaxf(x0,fmaxf(x1,x2))+.6f),ay=(int)floorf(fminf(y0,fminf(y1,y2))-.6f),by=(int)ceilf(fmaxf(y0,fmaxf(y1,y2))+.6f);if(ax<0)ax=0;if(ay<0)ay=0;if(bx>W)bx=W;if(by>H)by=H;
  for(int y=ay;y<by;y++)for(int x=ax;x<bx;x++){float X=x+.5f,Y=y+.5f;float u=((X-x0)*(y2-y0)-(x2-x0)*(Y-y0))/d,v=((x1-x0)*(Y-y0)-(X-x0)*(y1-y0))/d,w=1-u-v;const float e=-1e-4f;if(u<e||v<e||w<e)continue;long i=(long)y*W+x;id[i]=t;float*o=out+i*k;for(int j=0;j<k;j++)o[j]=w*a[j]+u*a[k+j]+v*a[2*k+j];}}}
// Smooth value noise on a 64^3 random lattice, several octaves.
void vnoise(const float*p,long n,const float*r,int oct,float*o){
 for(long i=0;i<n;i++){float s=0,a=1,t=0,m=1;for(int k=0;k<oct;k++){float x=p[i*3]*m+17.3f*k,y=p[i*3+1]*m+17.3f*k,z=p[i*3+2]*m+17.3f*k;float X=floorf(x),Y=floorf(y),Z=floorf(z);int a0=((int)X)&63,b0=((int)Y)&63,c0=((int)Z)&63,a1=(a0+1)&63,b1=(b0+1)&63,c1=(c0+1)&63;x-=X;y-=Y;z-=Z;x=x*x*(3-2*x);y=y*y*(3-2*y);z=z*z*(3-2*z);
#define R(a,b,c) r[((a)*64+(b))*64+(c)]
  float v=(R(a0,b0,c0)*(1-z)+R(a0,b0,c1)*z)*(1-y)+(R(a0,b1,c0)*(1-z)+R(a0,b1,c1)*z)*y,w=(R(a1,b0,c0)*(1-z)+R(a1,b0,c1)*z)*(1-y)+(R(a1,b1,c0)*(1-z)+R(a1,b1,c1)*z)*y;s+=(v*(1-x)+w*x)*a;t+=a;a*=.5f;m*=2;}o[i]=s/t;}}
