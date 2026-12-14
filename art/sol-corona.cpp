// SOL / HUMAN · light outside the original CSS disc. Build from the repo root:
// zig c++ -target wasm32-freestanding -std=c++17 -O3 -ffreestanding -fno-exceptions -fno-rtti -nostdlib -mbulk-memory -Wl,--no-entry -Wl,--strip-all art/sol-corona.cpp -o assets/sol/corona.wasm
// Zig 0.14.1 (Clang). One linear-light buffer, no heap or runtime.
namespace {
constexpr int limit = 600;
constexpr float tau = 6.28318530718f;
float light[limit*limit];
unsigned pixels[limit*limit], palette[2048];
int side;
float radius;

float sq(float x) { return x*x; }
float sat(float x) { return __builtin_fminf(1.f, __builtin_fmaxf(0.f,x)); }
float mix(float a, float b, float f) { return a+(b-a)*f; }

// Sample a periodic table so the inner loop stays inside Wasm.
extern "C" __attribute__((import_module("env"), import_name("sin"))) double sine(double);
constexpr int period = 4096;
float wave[period+1];
float sn(float a) {
    float x = a*(period/tau);
    float i = __builtin_floorf(x);
    int k = int(i) & (period-1);
    return mix(wave[k],wave[k+1],x-i);
}
float cs(float a) { return sn(a+tau*.25f); }
float hash(unsigned n) {
    n ^= n >> 16; n *= 0x7feb352du;
    n ^= n >> 15; n *= 0x846ca68bu;
    return (n ^ (n >> 16)) * (1.f/4294967296.f);
}

// Bilinear splats keep fine strands continuous as they move between pixels.
void point(float x, float y, float power) {
    if (x<0 || x>=side-1 || y<0 || y>=side-1) return;
    int i = int(x), j = int(y);
    x -= i; y -= j;
    float* p = light+j*side+i;
    p[0] += (1-x)*(1-y)*power;
    p[1] += x*(1-y)*power;
    p[side] += (1-x)*y*power;
    p[side+1] += x*y*power;
}
void glow(float x, float y, float r, float power) {
    float inv = 1.f/r;
    int left = int(__builtin_fmaxf(x-r,0.f)), right = int(__builtin_fminf(x+r,side-1.f));
    int top = int(__builtin_fmaxf(y-r,0.f)), bottom = int(__builtin_fminf(y+r,side-1.f));
    // Separable soft kernel. Each pixel only needs a multiply and an add.
    float column[limit];
    for (int i=left; i<=right; ++i)
        column[i] = sq(sq(sat(1-sq((i-x)*inv))));
    for (int j=top; j<=bottom; ++j) {
        float row = power*sq(sq(sat(1-sq((j-y)*inv))));
        for (int i=left; i<=right; ++i)
            light[j*side+i] += row*column[i];
    }
}
void glint(float x, float y, float intensity) {
    float span = radius*(.055f+.145f*intensity);
    glow(x,y,span*1.52f,.31f*intensity);
    glow(x,y,span*.5f,1.45f*intensity);
    glow(x,y,span*.143f,5.5f*intensity);
    for (int i=1; i<span; i++) {
        float v = 3.5f*intensity*sq(1-i/span)/(1+.1f*i);
        point(x+i,y,v); point(x-i,y,v);
        if (i<span*.68f) {
            float h = 1.3f*v*(1-i/(span*.68f));
            point(x,y+i,h); point(x,y-i,h);
        }
    }
}

// Two tilted ribbons of light. The signed width passes through zero at
// each fold, concentrating the strands and making narrow, moving caustics.
void silk(float t, float mx, float my, float echo) {
    int count = int(tau*radius*1.42f);
    int broad = 0, fine = 0;
    float center = (side-1)*.5f;
    for (int i=0; i<count; i++) {
        float a = tau*i/count, x = cs(a), y = sn(a);
        float key = sq(sat(.5f-.32f*x-.38f*y));
        float focus = sat(x*mx+y*my);
        float tide = .5f+.5f*cs(2*a-1.1f-.34f*sn(t*.42f));
        float heat = .14f+.74f*key+.24f*tide+.85f*sq(sq(focus));
        float flicker = .77f+.15f*sn(7*a-t)+.08f*sn(13*a+1.7f*t);
        float cx = center+radius*x, cy = center+radius*y;
        if (i*36 >= broad*count) {
            glow(cx,cy,radius*.45f,heat*.138f);
            ++broad;
        }
        bool sample = i*120 >= fine*count;
        if (sample) {
            glow(cx,cy,radius*.14f,heat*flicker*.21f);
            ++fine;
        }
        point(cx+x*.35f,cy+y*.35f,heat*flicker*1.6f);

        for (int k=0; k<2; k++) {
            float u = a+.93f*k, drift = (k ? -.23f : .31f)*t;
            float arch = .5f+.5f*cs(3*u-drift+.55f*sn(2*u+drift));
            float rise = .018f+.238f*sq(arch)+.049f*sn(5*u+drift)+.018f*sn(8*u-2*drift);
            float fold = .073f*sn(4*u-drift)+.057f*sn(3*u+drift)+.023f*sn(7*u-drift);
            float flux = (.23f+1.17f*sq(.5f+.5f*sn(2*u+drift-1.1f)))*heat;
            float bend = .035f*sn(6*u+drift)+.015f*cs(11*u+2*drift);
            float r = radius*(1+rise+.04f*focus);
            if (sample)
                glow(center+x*r,center+y*r,radius*.135f,flux*.087f);
            for (int j=0; j<=14; ++j) {
                float f = (j-7)/7.f;
                float d = r+radius*(fold*f+bend*f*f+.0045f*sn(8*u+f*7+3*drift));
                float power = (j==0 || j==14 || j==5) ? .34f : .078f;
                point(center+x*d,center+y*d,power*flux);
            }
        }
        if (echo<1) {
            float h = 1-sq(1-echo);
            float r = radius*(1+h*(.68f+.04f*sn(4*a-t)+.02f*cs(7*a+t)));
            float v = (1-echo)*(.1f+.9f*sq(.5f+.5f*sn(5*a+t+cs(3*a))));
            point(center+x*r,center+y*r,v*1.01f);
            if (sample) glow(center+x*r,center+y*r,radius*.10f,v*.16f);
        }
    }
}

// Deterministic lifetimes: a paused tab can resume without a burst of births.
void motes(float t, float mx, float my, float echo) {
    float center = (side-1)*.5f;
    for (int j=0; j<490; j++) {
        float birth = hash(j*5+1), speed = .061f+.121f*hash(j*5+2);
        float age = t*speed+birth;
        float lap = __builtin_floorf(age);
        age -= lap;
        float seed = hash(j*5+3), size = hash(j*5+4);
        float a = seed*tau+lap*1.17f+age*(.88f+size*.54f)+.09f*sn(age*6+seed*35);
        float x = cs(a), y = sn(a);
        float d = 1.003f+sq(age)*(.23f+.52f*hash(j*5+5));
        float weight = sat(.5f-.32f*x-.38f*y)+.4f*sat(x*mx+y*my);
        float power = (.13f+weight+.45f*sq(cs(a-.48f)))*(.24f+2.3f*sq(sq(size)));
        power *= sat((1-age)*3)*sat(age*6)*(.65f+.35f*sn(23*seed+t*(1+size*3)));
        if (echo<1) {
            float pulse = sat(1-10*__builtin_fabsf(d-1-.68f*(1-sq(1-echo))));
            power *= 1+4*pulse;
            d += .29f*echo*sq(1-echo);
        }
        float u = center+x*d*radius, v = center+y*d*radius;
        point(u,v,power);
        if (size>.78f) {
            glow(u,v,2.3f,power*.32f);
            glow(u,v,8,power*.083f);
            for (int s=1; s<=5; ++s)
                point(u+(y-.38f*x)*s,v-(x+.38f*y)*s,power*sq(1-s/6.f)*.38f);
        }
    }
    for (int j=0; j<3; ++j) {
        float a = -2.26f+2.48f*j+.19f*sn(.37f*t+2*j);
        float r = radius*(1.045f+.045f*sq(sn(.6f*t+j)));
        float power = (j==0 ? 1.f : .74f)*(.55f+.45f*cs(t*1.37f+1.8f*j-1.44f));
        glint(center+r*cs(a),center+r*sn(a),power);
    }
}

// Shoulder roll-off, from warm amber haze to pale gold to a white-hot pinpoint.
// During capture, the same light passes through the capsule's lilac / cyan tint.
void develop(float cool) {
    for (int i=0; i<2048; ++i) {
        float e = i/384.f;
        float a = 1-1/sq(1+e*.92f);
        float f = e/(e+.58f);
        unsigned r = unsigned(mix(255,142+113*f,cool));
        unsigned g = unsigned(mix(121+141*f,136+128*f,cool));
        unsigned b = unsigned(mix(26+246*f*f,255,cool));
        palette[i] = r | (g<<8) | (b<<16) | (unsigned(255*a+.5f)<<24);
    }
    palette[0] = 0;
    const auto map = [](float e) {
        int index = int(e*384);
        return palette[index>2047 ? 2047 : index];
    };
    float center = (side-1)*.5f;
    for (int y=0; y<side; ++y) {
        float rr = sq(radius-1.5f)-sq(y-center);
        int span = rr<=0 ? 0 : int(__builtin_sqrtf(rr)+.5f);
        // A narrow underlap avoids a dark seam at the antialiased CSS limb.
        for (int x=0; x<side/2-span; ++x) {
            int l = y*side+x, r = y*side+side-1-x;
            pixels[l] = map(light[l]);
            pixels[r] = map(light[r]);
        }
    }
}
} // namespace

extern "C" __attribute__((export_name("resize"))) unsigned* resize(int width) {
    if (width<4 || width>limit || width%4) return nullptr;
    side = width; radius = side*.25f;
    for (int i=0; i<=period; ++i) wave[i] = float(sine(i*tau/period));
    __builtin_memset(pixels,0,side*side*sizeof(unsigned));
    return pixels;
}

extern "C" __attribute__((export_name("paint"))) void paint(float time, float mx, float my,
                                                           float pulseAge, float cool) {
    if (!side) return;
    __builtin_memset(light,0,side*side*sizeof(float));
    float echo = sat(pulseAge/1.24f);
    silk(time,mx,my,echo);
    motes(time,mx,my,echo);
    develop(cool);
}
