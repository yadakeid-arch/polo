// 毛の流れ(三角形ごとのUVと方向)から毛並み画像を作る
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
int S;float*fx,*fy;unsigned char*m;
static float smp(float*a,float x,float y){int i=(int)floorf(x),j=(int)floorf(y);float u=x-i,v=y-j;i&=S-1;j&=S-1;int i1=(i+1)&(S-1),j1=(j+1)&(S-1);return (a[j*S+i]*(1-u)+a[j*S+i1]*u)*(1-v)+(a[j1*S+i]*(1-u)+a[j1*S+i1]*u)*v;}
static void lic(float*n,float*o,int L){for(int y=0;y<S;y++)for(int x=0;x<S;x++){int k=y*S+x;if(!m[k]){o[k]=0;continue;}float s=0,w=0;for(int d=-1;d<=1;d+=2){float px=x,py=y,a=fx[k]*d,b=fy[k]*d;for(int i=(d>0);i<L;i++){int q=((int)(py+.5f)&(S-1))*S+((int)(px+.5f)&(S-1));if(!m[q])break;float c=fx[q]*d,e=fy[q]*d;a=c;b=e;float W=.5f+.5f*cosf(3.14159f*i/L);s+=W*smp(n,px,py);w+=W;px+=a;py+=b;}}o[k]=w>0?s/w:0;}}
static void norm(float*o,float t){double a=0,b=0;long c=0;for(long i=0;i<(long)S*S;i++)if(m[i]){a+=o[i];b+=o[i]*o[i];c++;}a/=c;b=sqrt(b/c-a*a)+1e-9;for(long i=0;i<(long)S*S;i++)if(m[i])o[i]=(o[i]-a)/b*t;}
int main(int c,char**v){S=atoi(v[3]);long N=(long)S*S;fx=calloc(N,4);fy=calloc(N,4);m=calloc(N,1);FILE*f=fopen(v[1],"rb");float t[12];
 while(fread(t,4,12,f)==12){float X[3],Y[3];for(int i=0;i<3;i++){X[i]=t[i*4]*S-.5f;Y[i]=t[i*4+1]*S-.5f;}float A=(X[1]-X[0])*(Y[2]-Y[0])-(X[2]-X[0])*(Y[1]-Y[0]);if(fabsf(A)<1e-9)continue;int x0=floorf(fminf(X[0],fminf(X[1],X[2])))-1,x1=ceilf(fmaxf(X[0],fmaxf(X[1],X[2])))+1,y0=floorf(fminf(Y[0],fminf(Y[1],Y[2])))-1,y1=ceilf(fmaxf(Y[0],fmaxf(Y[1],Y[2])))+1;
  for(int y=y0;y<=y1;y++)for(int x=x0;x<=x1;x++){if(x<0||y<0||x>=S||y>=S)continue;float b=((x-X[0])*(Y[2]-Y[0])-(X[2]-X[0])*(y-Y[0]))/A,g=((X[1]-X[0])*(y-Y[0])-(x-X[0])*(Y[1]-Y[0]))/A,a=1-b-g;float e=-.04f;if(a<e||b<e||g<e)continue;float p=a*t[2]+b*t[6]+g*t[10],q=a*t[3]+b*t[7]+g*t[11],l=sqrtf(p*p+q*q)+1e-9f;long k=(long)y*S+x;fx[k]=p/l;fy[k]=q/l;m[k]=1;}}
 float*n=malloc(N*4),*n2=malloc(N*4),*o=malloc(N*4),*o2=malloc(N*4),*o3=malloc(N*4);srand(5);for(long i=0;i<N;i++)n[i]=rand()/(float)RAND_MAX;
 for(int R=2;R<=5;R+=3){for(int y=0;y<S;y++)for(int x=0;x<S;x++){float s=0;for(int j=-R;j<=R;j++)for(int i=-R;i<=R;i++)s+=n[((y+j)&(S-1))*S+((x+i)&(S-1))];n2[(long)y*S+x]=s;}lic(n2,R==2?o2:o3,R==2?18:40);}
 lic(n,o,9);norm(o,1.25f);norm(o2,.45f);norm(o3,.22f);unsigned char*r=malloc(N);for(long i=0;i<N;i++){float q=128+30*(o[i]+o2[i]+o3[i]);r[i]=m[i]?(q<0?0:q>255?255:q):0;}
 for(int it=0;it<10;it++){unsigned char*mm=malloc(N);memcpy(mm,m,N);for(int y=1;y<S-1;y++)for(int x=1;x<S-1;x++){long k=(long)y*S+x;if(m[k])continue;int s=0,w=0;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){long q=k+j*S+i;if(m[q]){s+=r[q];w++;}}if(w){r[k]=s/w;mm[k]=1;}}free(m);m=mm;}
 for(long i=0;i<N;i++)if(!m[i])r[i]=128;f=fopen(v[2],"wb");fprintf(f,"P5\n%d %d\n255\n",S,S);for(int y=S-1;y>=0;y--)fwrite(r+(long)y*S,1,S,f);fclose(f);return 0;}
