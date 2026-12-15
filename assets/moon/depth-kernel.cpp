// Moon relief and lake projection. Build with:
// clang++ --target=wasm32 -O3 -nostdlib -fno-exceptions -fno-rtti \
//   -Wl,--no-entry,--export=__heap_base,--allow-undefined -o depth-kernel.wasm depth-kernel.cpp
extern "C" double sin(double);
extern "C" double cos(double);

namespace {
float minf(float a, float b) { return a < b ? a : b; }
float maxf(float a, float b) { return a > b ? a : b; }
float unit(float x) { return minf(1.f,maxf(0.f,x)); }
float smooth(float x) { x=unit(x);return x*x*(3.f-2.f*x); }
unsigned char channel(float x) {
  return static_cast<unsigned char>(minf(255.f,maxf(0.f,x))+.5f);
}
float rand01(unsigned x) {
  x^=x>>16; x*=0x7feb352du; x^=x>>15; x*=0x846ca68bu; x^=x>>16;
  return static_cast<float>(x&0x00ffffffu)/16777216.f;
}
struct Normal { float x,y,z,limb; };
struct Streak { float x,y,width,alpha; };
}

extern "C" __attribute__((export_name("shadeMoon")))
void shadeMoon(const Normal* field,unsigned char* rgba,unsigned pixels,float phase,float view) {
  const float angle=2.51f*(1.f-smooth(phase));
  const float a=static_cast<float>(sin(angle)),b=static_cast<float>(cos(angle));
  const float reflectedLight=.055f+.025f*view;
  for(unsigned i=0;i<pixels;++i){
    unsigned char* p=rgba+4*i;
    if(!p[3]) continue;
    const auto n=field[i];
    const float dot=n.x*a+n.y*(.18f*a+reflectedLight)+n.z*b;
    const float light=smooth((dot+.066f)*7.6f)*(.54f+.46f*__builtin_sqrtf(maxf(0.f,dot)));
    const float shade=8.f*(n.y-n.x)+12.f*n.z+n.limb*22.f;
    p[0]=channel(39.f+shade+197.f*light);
    p[1]=channel(51.f+shade+164.f*light);
    p[2]=channel(51.f+.95f*shade+115.f*light);
  }
}

// The lake uses world X and Z on a horizontal plane. Project each little
// wave crest through a pinhole camera; distant glints compress at the horizon.
extern "C" __attribute__((export_name("lakeStreaks")))
void lakeStreaks(Streak* out,unsigned count,float seconds,float view,float pitch,float phase) {
  for(unsigned i=0;i<count;++i){
    const unsigned n=(i+1)*67;
    const float z=1.17f+5.9f*(1.f-i/float(count));
    const float r=rand01(n+1),r2=rand01(n+2),r3=rand01(n+3);
    const float spread=.25f+1.15f*(1.f/z);
    const float waveX=(r-.5f)*spread-view*.13f;
    const float scale=155.f/z;
    const float swell=static_cast<float>(sin(seconds*(.45f+r2*.49f)+r3*12.4f+z*2.3f));
    const float swellB=static_cast<float>(sin(seconds*.32f+r*9.3f-z*3.4f));
    const float width=(.04f+.18f*r2)*scale*(.65f+.35f*swellB);
    const float alpha=(.055f+.14f*smooth(phase))*(.39f+.61f*smooth((swell+1.f)*.5f))
                         *(.45f+.55f*r3)*(1.f-smooth((1.57f-z)*2.f)*.35f);
    out[i]={610.f+(waveX+.015f*swell)*scale,322.f+(0.74f+pitch*.043f)*scale+swell*.78f,width,alpha};
  }
}
