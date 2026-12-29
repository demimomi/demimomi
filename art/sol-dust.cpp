// Fold the light of logarithmic spirals into a small, reusable sky layer.
// c++ -O3 -o dust art/sol-dust.cpp
// ./dust | convert ppm:- -resize 1280 -quality 86 assets/sol/dust.webp
#include <cmath>
#include <cstdio>
#include <algorithm>
#include <random>
using namespace std;
constexpr int N=1440;
constexpr double pi=3.14159265;
struct RGB { float r,g,b; } frame[N][N];
mt19937 engine(137035999);
double u(){return engine()*(1./4294967296.);}
double normal(){static normal_distribution<double> z;return z(engine);}
void light(double x,double y,double a,RGB c) {
  // Soft shear shared by every generation, like currents in the same fluid.
  double k=sin(13*y+2*cos(x*7))*.019+cos(29*x-9*y)*.006+cos(57*x+43*y)*.0017;
  y+=.023*cos(x*12-y*7)+sin(25*y-x*39)*.004;
  x+=k;
  double r2=x*x+y*y; if(r2>.995)return;
  a*=min(1.,(1-r2)*3.8);
  int i=(x+1)*N*.5,j=(y+1)*N*.5;
  auto& p=frame[j][i];
  p.r+=c.r*a; p.g+=c.g*a; p.b+=c.b*a;
}
void plume(double x,double y,double r,double phi,int turn,RGB c,int depth,double width,double power) {
  const double spin=turn*(2.1+.88*u());
  int lines=int(12+510*r);
  for(int l=0;l<lines;l++){
    double z=normal(), drift=normal(), phase=6.28*u(), waviness=.03+.09*u(), d=u();
    double blur=(.004+.85*pow(u(),3.1));
    double alpha=power*(.3+u())*(.4+blur*2.2)/lines;
    if(l%9==0){blur=.003;alpha*=2.7;}
    double fine=.1+1.6*u();
    int pts=50+int(21000*r);
    for(int p=0;p<pts;p++){
      double t=2.78*u(), b=exp(-t);
      double flow=sin(t*5+phase);
      double a=phi+spin*t+width*(z*.61+drift*t*.66+flow*waviness+normal()*blur);
      double radius=r*b*(1+width*(normal()*blur+flow*.08+drift*.06));
      double strength=alpha*r*4910*pow(b,1.58)*pow(min(1.,t*3),1.4)*min(1.,(2.78-t)*3);
      double tremor=.7+.28*sin(t*13+phase)+.22*sin(t*7*fine-1.5*phase);
      light(x+radius*cos(a),y+radius*sin(a),strength*tremor,c);
    }
  }
  if(!depth)return;
  for(int i=0;i<5;i++) {
    double t=.25+i*.36+.16*u(), a=phi+spin*t,b=r*exp(-t);
    double q=b*(.21+.24*u()), bend=phi+spin*t+(i%3==0 ? 0:pi);
    double cx=x+b*cos(a)-q*.86*cos(bend), cy=y+b*sin(a)-q*.86*sin(bend);
    RGB echo={.77f*c.r+.23f,.77f*c.g+.15f,.77f*c.b+.14f};
    plume(cx,cy,q,bend,turn*(i%3==0?1:-1),echo,depth-1,.23,power*.55);
  }
}
int main(){
  plume(0,0,1.06,2.58,1,{1,.21,.30},3,.285,.62);
  plume(0,0,1.09,-.44,1,{.40,.20,1},3,.265,.54);
  plume(0,0,.97,-.65,1,{.15,.63,.77},2,.125,.32);
  plume(0,0,.91,2.59,1,{1,.59,.29},2,.14,.43);
  plume(0,0,.83,.51,1,{1,.20,.34},2,.12,.27);
  plume(0,0,1.12,-1.55,1,{.78,.28,.65},2,.31,.23);
  // Diffuse some of the light without losing the fine filaments.
  printf("P6\n%d %d\n255\n",N,N);
  for(int y=0;y<N;y++)for(int x=0;x<N;x++){
    auto p=frame[y][x];
    float R=.57*p.r,G=.57*p.g,B=.57*p.b;
    for(int i=0;i<14;i++) {
      double s=.6+.28*i*i;
      int X=round(x+s*normal()),Y=round(y+s*normal());
      if(X<0||X>=N||Y<0||Y>=N)continue;
      RGB h=frame[Y][X];
      R+=.031*h.r;G+=.031*h.g;B+=.031*h.b;
    }
    double r=hypot(x*2./N-1,y*2./N-1), edge=clamp((1-r)*5,0.,1.);
    double grain=1+.038*normal();
    for(double v:{R,G,B}){
      double q=v*.0215*grain;
      putchar(clamp(int(255*edge*q/(1+q)),0,255));
    }
  }
}
