// Materials for the lake. The painting and the Blender vertex palette are
// authored in display colours. The render target uses that same colour space.
const grain = /* glsl */`
  uniform sampler2D noiseMap;
  float noise(vec2 p) { return texture2D(noiseMap, p/256.).r; }
  float cloud(vec2 p) {
    return noise(p)*.5+noise(p*2.15)*.27+noise(p*4.2)*.15+noise(p*8.3)*.08;
  }
`;

export const panorama = {
  depthTest:false, depthWrite:false,
  vertexShader:`
    varying vec2 st;
    void main() {
      st=vec2(uv.x,1.-uv.y);
      gl_Position=vec4(position.xy, .999, 1.);
    }`,
  fragmentShader: /* glsl */ `
    ${grain}
    varying vec2 st;
    uniform sampler2D hills, mirror;
    uniform vec2 lunar, drift, splash;
    uniform float ratio, radius, time, breath, wave, signal, gateY, skyWidth;
    void main() {
      vec2 q=st, metric=vec2(ratio,1.);
      vec2 toMoon=(q-lunar)*metric;
      float d=length(toMoon);
      vec2 plate=vec2((q.x-.655)*skyWidth+.655,q.y);
      plate=plate*.989+.005+drift;
      float depth=max(q.y-.688,0.);
      float rings=0.;
      float light=1.+breath*.32+signal*.13;
      vec2 rip=vec2(0.);
      float crest=0.;
      if(depth>0.){
        vec2 rel=(q-splash)*metric;
        rel.y*=3.5;
        float r=length(rel);
        float center=wave*.168;
        rings=sin(153.*(r-center))*exp(-abs(r-center)*22.)*smoothstep(.0,.12,wave)
             *(1.-smoothstep(.5,2.8,wave));
        float z=1./(.058+depth);
        vec2 p=vec2(toMoon.x*7.*z,3.3*z);
        float w=noise(p+vec2(time*.49,-time*.73))-.5;
        float w2=noise(p*vec2(.5,3.7)+vec2(.0,time*.84))-.5;
        crest=w*.58+w2*.76+(noise(p*vec2(1.7,8.8)-time*.34)-.5)*.45;
        rip=vec2(w+w2*.36,crest*.74+rings*.23)*(.004+depth*.104)*smoothstep(0.,.06,depth);
        plate+=rip*vec2(.29,.2);
      }
      vec3 col=texture2D(hills,vec2(plate.x,1.-plate.y)).rgb;
      col=col*vec3(.86,.95,.96);
      // Silver-blue atmospheric scattering, with a warmer inner ring.
      float h=d/radius;
      float clear=smoothstep(.051,.31,col.b);
      col+=(vec3(.27,.36,.41)*exp(-.81*h*h*.41)+
           vec3(.47,.39,.23)*exp(-3.9*abs(h-1.)))*light*(.16+.84*clear);
      float haze=exp(-abs(q.y-.658)*25.);
      if(haze>.013) col+=haze*(cloud(vec2(q.x*4.-time*.036,q.y*109.))*.21)*vec3(.7,.92,1.);
      if(depth>0.){
        // Distort the reflection of the actual gate rather than the whole view.
        vec4 m=texture2D(mirror,vec2(q.x,1.-q.y)+rip*vec2(1./ratio,1.));
        float k=smoothstep(.0,.011,q.y-gateY+.008);
        float x=abs(toMoon.x+depth*.087+rip.x*1.64);
        float streak=exp(-x*x/(.0014+depth*.012));
        float gold=smoothstep(-.09,.46,crest)*.87+.27;
        col+=streak*vec3(.71,.61,.38)*gold*light*(.93-1.65*depth);
        col+=exp(-x*9.)*vec3(.15,.16,.14)*light;
        col=mix(col,m.rgb*.53+vec3(.014,.063,.101),m.a*k*(.77-depth*1.34));
        col+=rings*vec3(.15,.135,.094);
        col+=.42*breath*streak*vec3(.93,.78,.52);
      }
      gl_FragColor=vec4(col,1.);
    }
  `
};

export const landscape = {
  vertexShader: /* glsl */ `
    attribute vec4 color;
    varying vec3 base, N, wp;
    void main(){
      wp=(modelMatrix*vec4(position,1.)).xyz;
      N=normalize(mat3(modelMatrix)*normal);
      base=color.rgb;
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }
  `,
  fragmentShader: /* glsl */ `
    ${grain}
    varying vec3 base, N, wp;
    uniform float time, breath, signal;
    uniform vec3 lights[4];
    void main(){
      vec3 n=normalize(N);
      vec3 view=normalize(cameraPosition-wp);
      vec3 p=vec3(wp.x,abs(wp.y),wp.z);
      vec3 L=normalize(vec3(-.24,.8,-.35));
      float rim=pow(1.-clamp(abs(dot(n,view)),.0,1.),3.);
      float moon=max(.0,dot(L,n));
      float ember=step(.979,base.r)*step(.76,base.g);
      float grainy=noise(p.xy*vec2(73.,16.)+p.z*28.);
      float weather=noise(p.xy*vec2(4.,11.)+p.z*5.);
      float wear=.596+.42*weather+.31*grainy;
      if (wp.z> -11.) wear*=.69+.52*noise(p.xz*58.1+p.y*43.7);
      vec3 c=base*(vec3(.57,.54,.63)+vec3(.55,.78,.88)*moon)*wear;
      c+=vec3(.09,.17,.22)*(moon*.56+rim*.48)*(.5+.7*grainy);
      c+=vec3(.58,.63,.63)*rim*pow(moon,2.)*.54;
      for(int i=0;i<4;i++){
        vec3 dir=lights[i]-p;
        float fall=1./(1.0+dot(dir,dir)*(i<2?3.6:11.));
        float flame=.96+.04*sin(time*2.3+float(i))+.34*breath+.27*signal;
        c+=(base+.15)*vec3(1.,.49,.12)*fall*flame*(.36+1.42*max(0.,dot(n,normalize(dir))));
      }
      c=mix(c,vec3(1.,.887,.557),ember);
      c*=.68+.32*smoothstep(-.021,.49,p.y);
      gl_FragColor=vec4(c,1.);
    }
  `
};


// Radius is measured as a fraction of viewport height. The silhouette comes
// from Tsuki, a real sphere. Its near side uses the Blender crater normals.
export const moonlight = {
  vertexShader:`
    varying vec3 face;
    void main() {
      face=normalize(normalMatrix*normal);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
  `,
  fragmentShader: /* glsl */ `
    ${grain}
    varying vec3 face;
    uniform sampler2D relief;
    uniform float time, phase, breath, signal;
    uniform vec2 drift;
    void main() {
      vec3 n=normalize(face);
      vec2 xy=n.xy+vec2(.021*sin(time*.061),0.)+drift*1.7;
      vec3 normalMap=texture2D(relief,.5+.489*xy).rgb*2.-1.;
      float reliefLight=clamp((normalMap.r-xy.x)*2.+(normalMap.b-xy.y),-.23,.23);
      vec2 pt=xy*vec2(2.62,3.21)+17.0;
      float field=cloud(pt)*.69+.31*cloud(pt*3.);
      float rock=cloud(pt*9.)*.13+.034*noise(pt*128.);
      float basin=1.-smoothstep(.48,.63,field);
      float maria=(.37+.6*basin)*(.52+.48*smoothstep(-.43,.4,xy.y));
      float edge=pow(1.-max(n.z,0.),3.);
      float phi=phase+.048*sin(time*.056);
      float diffuse=dot(n,vec3(-sin(phi),.13,cos(phi)));
      float daylight=smoothstep(-.095,.09,diffuse+.21);
      float v=.38+.53*max(.0,diffuse)-.76*maria+rock+reliefLight*.56;
      vec3 lit=mix(vec3(.84,.715,.525),vec3(1.12,1.064,.908),v+.205);
      vec3 dark=vec3(.14,.237,.32)+.058*(field+reliefLight);
      vec3 paint=mix(dark,lit,daylight);
      paint+=vec3(.163,.123,.08)*(edge+breath+signal*.65);
      gl_FragColor=vec4(paint,1.);
    }
  `
};

