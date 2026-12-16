// FSC · ripples in the garden. No standard library or JavaScript imports.
// clang++ --target=wasm32 -O3 -std=c++17 -ffreestanding -nostdlib -fno-rtti \
//   -fno-exceptions -Wl,--no-entry -Wl,--export-memory -Wl,--strip-all water.cpp -o water.wasm
#define PUBLIC(name) extern "C" __attribute__((export_name(#name)))
namespace {
constexpr int W=144, H=168;
constexpr int cells=W*H;
using byte=unsigned char;
float fields[2][cells], damping[cells];
byte pixels[4*cells];
int state;
inline int min(int a,int b) { return a<b?a:b; }
inline int max(int a,int b) { return a>b?a:b; }
inline byte pack(float f) {
    return static_cast<byte>(max(0,min(255,int(128.5f+f))));
}
inline int cell(float t, int size) {
    return (t>=0.f && t<1.f) ? int(t*size) : t>=1.f ? size-1 : 0;
}
}
PUBLIC(width) int width() { return W; }
PUBLIC(height) int height() { return H; }
PUBLIC(init) byte* init() {
    state=0;
    for(int y=0;y<H;++y) for(int x=0;x<W;++x) {
        int i=x+y*W;
        fields[0][i]=fields[1][i]=0;
        float edge=max(0,12-min(min(x,W-1-x),min(y,H-1-y)))/12.f;
        damping[i]=.986f-.36f*edge*edge;
        pixels[4*i]=pixels[4*i+1]=pixels[4*i+2]=128;
        pixels[4*i+3]=255;
    }
    return pixels;
}
// Give the water a local impulse with an opposing outer rim. The net
// displacement is close to zero, so repeated taps don't raise the pond.
PUBLIC(drop) void drop(float u,float v,float strength) {
    const int cx=cell(u,W),cy=cell(v,H);
    if (!(strength>=-2.f && strength<=2.f)) return;
    for(int y=max(cy-5,1);y<=min(cy+5,H-2);++y)
        for(int x=max(cx-5,1);x<=min(cx+5,W-2);++x) {
            float r2=((x-cx)*(x-cx)+(y-cy)*(y-cy))/25.f;
            if(r2<1.f) fields[1-state][y*W+x]-=strength*(1-r2)*(1-r2)*(1-4*r2);
        }
}
// One fixed tick is 1/60 s. The squared Courant number is below 1/2
// for this five-point stencil. Fade the velocity near the edges.
PUBLIC(advance) void advance(int ticks) {
    for(int k=0;k<min(ticks,6);++k) {
        const float* h=fields[state];
        float* old=fields[1-state];
        for(int y=1;y<H-1;++y) for(int i=y*W+1;i<(y+1)*W-1;++i) {
            float lap=h[i-1]+h[i+1]+h[i-W]+h[i+W]-4.f*h[i];
            old[i]=h[i]+(h[i]-old[i])*damping[i]+.18f*lap;
        }
        state=1-state;
    }
    const float* h=fields[state];
    for(int y=1;y<H-1;++y) for(int i=y*W+1;i<(y+1)*W-1;++i) {
        pixels[4*i]=pack((h[i-1]-h[i+1])*150.f);
        pixels[4*i+1]=pack((h[i-W]-h[i+W])*150.f);
        pixels[4*i+2]=pack(h[i]*98.f);
    }
}
PUBLIC(sample) float sample(float u,float v) {
    return fields[state][cell(v,H)*W+cell(u,W)];
}
