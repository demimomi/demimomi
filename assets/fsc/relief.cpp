// FSC: low relief surface normals and world-to-screen perspective. No native runtime.
// zig c++ -target wasm32-freestanding -std=c++17 -O3 -nostdlib -fno-exceptions -fno-rtti -Wl,--no-entry -Wl,--strip-all relief.cpp -o relief.wasm
namespace {
constexpr int w=140, h=334;
constexpr float f=920.f;
unsigned char pixels[4*w*h];
float nx[w*h], ny[w*h], nz[w*h], proj[3];
float max(float a,float b){return a>b?a:b;}
float min(float a,float b){return a<b?a:b;}
float clamp(float a,float lo,float hi){return min(hi,max(lo,a));}
float square(float a){return a*a;}

// Broad volume under the existing strokes; no new facial features.
float dome(float x,float y,float cx,float cy,float rx,float ry,float depth){
  float q=max(0.f,1.f-square((x-cx)/rx)-square((y-cy)/ry));
  return depth*q*q;
}
float surface(float x,float y){
  return dome(x,y,421,306,60,83,31)   // head and crown
    + dome(x,y,420,446,87,117,36)   // torso
    + dome(x,y,383,573,118,64,32)   // folded thigh
    + dome(x,y,431,705,112,173,35)  // robe
    + dome(x,y,355,439,35,105,13)   // raised arm
    + dome(x,y,472,474,39,102,16);  // supporting arm
}
}
#define EXPORT(n) extern "C" __attribute__((export_name(n)))
EXPORT("prepare") void prepare(){
  for(int y=0;y<h;++y) for(int x=0;x<w;++x){
    const float u=270.f+2.f*x, v=208.f+2.f*y;
    const float dx=(surface(u-2,v)-surface(u+2,v))*.25f;
    const float dy=(surface(u,v-2)-surface(u,v+2))*.25f;
    const float norm=1.f/__builtin_sqrtf(1.f+dx*dx+dy*dy);
    int i=y*w+x; nx[i]=dx*norm; ny[i]=dy*norm; nz[i]=norm;
  }
}
EXPORT("shade") unsigned char* shade(float lx,float ly){
  const float k=1.f/__builtin_sqrtf(1+lx*lx+ly*ly), lz=k; lx*=k; ly*=k;
  for(int i=0;i<w*h;++i){
    const float bias=nx[i]*lx+ny[i]*ly+(nz[i]-1.f)*lz;
    const float hot=max(0.f,bias), dark=max(0.f,-bias);
    const int p=i*4;
    pixels[p]=bias>=0 ? 255 : 62;
    pixels[p+1]=bias>=0 ? 244 : 71;
    pixels[p+2]=bias>=0 ? 203 : 63;
    pixels[p+3]=(unsigned char)clamp((hot*1.15f+dark*.53f)*255.f,0.f,bias>=0 ? 78.f : 58.f);
  }
  return pixels;
}
EXPORT("project") float* project(float x,float y,float z,float cy,float sy,float cp,float sp){
  const float u=cy*x+sy*z, d=-sy*x+cy*z;
  const float v=cp*y-sp*d, zz=sp*y+cp*d;
  const float scale=f/(f+zz);
  proj[0]=u*scale; proj[1]=v*scale; proj[2]=zz;
  return proj;
}
