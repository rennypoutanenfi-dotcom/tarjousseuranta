// Kuvaefektit: HDR-taivas, proseduraalinen kohina materiaaleissa, tasoheijastus, valon läpäisy lehdissä,
// sekä jälkikäsittely (ambient occlusion, volumetrinen valo, liike-epäterävyys, värimäärittely).
import * as THREE from '../lib/three.module.min.js';

const KOHINA = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s/.9375;}`;

// Pintojen kohina lasketaan kerran valmiiksi toistuvaksi kuvaksi: R = neljä oktaavia (fbm), G = yksi oktaavi (vn). Yksi ruutu on 8 pikseliä ja kuva 64 ruutua.
function kohinakuva() {
  const N = 512, summa = new Float32Array(N * N), d = new Uint8Array(N * N * 2); let x = 987654321; const sat = () => (x = Math.imul(x ^ x >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, (x >>> 0) / 4294967296);
  for (let o = 0; o < 4; o++) {
    const n = 64 << o, c = 8 >> o, H = Float32Array.from({ length: n * n }, sat), P = Array.from({ length: c }, (_, t) => { const f = t / c; return f * f * (3 - 2 * f); }), a = .5 ** (o + 1) / .9375;
    for (let j = 0; j < N; j++) { const v = j / c | 0, r0 = v * n, r1 = (v + 1) % n * n, fy = P[j % c]; for (let i = 0; i < N; i++) { const u = i / c | 0, u1 = (u + 1) % n, fx = P[i % c], h = (H[r0 + u] * (1 - fx) + H[r0 + u1] * fx) * (1 - fy) + (H[r1 + u] * (1 - fx) + H[r1 + u1] * fx) * fy; summa[j * N + i] += a * h; if (!o) d[(j * N + i) * 2 + 1] = h * 255; } }
  }
  for (let i = 0; i < N * N; i++) d[i * 2] = summa[i] * 255;
  const t = new THREE.DataTexture(d, N, N, THREE.RGFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}
const PINTAKOHINA = `
uniform sampler2D koh;uniform float aika;
float fbm(vec2 p){return texture2D(koh,p/64.).r;}
float vn(vec2 p){return texture2D(koh,p/64.).g;}`;

// Kaikille materiaaleille yhteiset arvot
const tyhja = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); tyhja.needsUpdate = true;
export const U = { koh: { value: kohinakuva() }, heij: { value: tyhja }, heijM: { value: new THREE.Matrix4() }, heijY: { value: 0 }, heijOn: { value: 0 }, aika: { value: 0 } };

const HEIJ = `
uniform sampler2D heij;uniform mat4 heijM;uniform float heijY,heijOn;
vec4 heijastus(vec3 w,vec2 s,float vara){vec4 q=heijM*vec4(w.x,heijY,w.z,1.);vec2 u=q.xy/q.w+s;float k=heijOn*(1.-smoothstep(vara*.4,vara,abs(w.y-heijY)));if(u.x<0.||u.x>1.||u.y<0.||u.y>1.||q.w<=0.)k=0.;return vec4(texture2D(heij,clamp(u,.002,.998)).rgb,k);}`;
const LAJIT = {
  // asfaltti ja sora: laikut, paikkaukset ja halkeamat
  tie: { vari: `float d0=length(vViewPosition),lah=1.-smoothstep(25.,90.,d0);float iso=fbm(vWp.xz*.09),kes=fbm(vWp.xz*.9);
    diffuseColor.rgb*=(.74+.42*iso)*(.88+.24*kes);diffuseColor.rgb*=1.-.16*smoothstep(.6,.63,vn(vWp.xz*vec2(.07,.11)));
    float hal=1.-smoothstep(.0,.022,abs(fbm(vWp.xz*.45+3.)-.5));diffuseColor.rgb*=1.-.45*hal*lah*smoothstep(.45,.7,vn(vWp.xz*.06+9.));`,
    karh: `roughnessFactor*=.86+.2*kes;`,
    norm: `if(lah>0.){float e=.05;vec2 q=vWp.xz*9.;float a=vn(q),b=vn(q+vec2(.45,0)),c=vn(q+vec2(0,.45));normal=normalize(normal+(viewMatrix*vec4(a-b,0.,a-c,0.)).xyz*.38*lah);}` },
  maa: { vari: `float d0=length(vViewPosition),lah=1.-smoothstep(20.,80.,d0);float iso=fbm(vWp.xz*.05),kes=fbm(vWp.xz*.6),hie=vn(vWp.xz*7.);diffuseColor.rgb*=(.72+.5*iso)*(.8+.4*kes)*mix(1.,.8+.4*hie,lah);
    float vih=smoothstep(.01,.09,diffuseColor.g-diffuseColor.r*.92);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.16,1.04,.7),vih*smoothstep(.5,.75,fbm(vWp.xz*.021+5.)));`,
    karh: `roughnessFactor*=.88+.16*kes;`, norm: `if(lah>0.){vec2 q=vWp.xz*4.;float a=fbm(q),b=fbm(q+vec2(.3,0)),c=fbm(q+vec2(0,.3));normal=normalize(normal+(viewMatrix*vec4(a-b,0.,a-c,0.)).xyz*.9*lah);}`, lapi: .12 },
  seina: { vari: `float sx=vWp.x+vWp.z*.83,iso=fbm(vec2(sx*.35,vWp.y*.22)),kes=fbm(vec2(sx*3.,vWp.y*.5));diffuseColor.rgb*=(.86+.24*iso)*(.92+.14*kes);`, karh: `roughnessFactor*=.8+.35*iso;` },
  katto: { vari: `float iso=fbm(vWp.xz*.4),kes=fbm(vWp.xz*2.3);diffuseColor.rgb*=(.78+.4*iso)*(.88+.24*kes);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.16,.07),.35*smoothstep(.62,.8,iso));`, karh: `roughnessFactor*=.72+.5*kes;` },
  puu: { vari: `diffuseColor.rgb*=.78+.44*fbm(vWp.xz*1.3+vWp.y*1.1);`, lapi: 1 },
  vesi: { heij: HEIJ, vari: `float d0=length(vViewPosition);diffuseColor.rgb*=.85+.3*fbm(vWp.xz*.02);`, norm: `vec2 q=vWp.xz*.55+vec2(aika*.35,aika*.2);float vm=1.-smoothstep(60.,700.,d0)*.85;float a=fbm(q),b=fbm(q+vec2(.25,0)),c=fbm(q+vec2(0,.25));vec2 aal=vec2(a-b,a-c);normal=normalize((viewMatrix*vec4(aal.x*.55*vm,1.,aal.y*.55*vm,0.)).xyz);`,
    lopuksi: `vec3 V=normalize(vViewPosition);float F=.03+.97*pow(1.-clamp(dot(normal,V),0.,1.),5.);vec4 r=heijastus(vWp,aal*.07,1.2);outgoingLight=mix(outgoingLight,r.rgb*vec3(.9,.96,1.)+diffuseColor.rgb*.02,r.a*clamp(F*1.1+.06,0.,.94));` }
};
// Liittää lajin mukaisen kohinan, karheuden, heijastuksen ja läpäisyn vakiomateriaaliin
export function sävytä(mat, laji) {
  const L = LAJIT[laji]; mat.customProgramCacheKey = () => 'nummela-' + laji;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <project_vertex>', `#include <project_vertex>
      {vec4 w=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        w=instanceMatrix*w;
      #endif
      vWp=(modelMatrix*w).xyz;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;\n' + PINTAKOHINA + (L.heij || '')).replace('#include <color_fragment>', '#include <color_fragment>\n' + L.vari).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (L.karh || '')).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (L.norm || ''))
      .replace('#include <opaque_fragment>', (L.lapi ? `
      #if NUM_DIR_LIGHTS > 0
      { // valon läpäisy: lehdet ja ruoho hehkuvat vastavalossa
        vec3 Ls=directionalLights[0].direction,Vs=normalize(vViewPosition);float lehti=smoothstep(.0,.05,diffuseColor.g-diffuseColor.r*1.02);
        float lap=pow(clamp(dot(-Vs,normalize(Ls+normal*.35)),0.,1.),3.)*.75+max(dot(-normal,Ls),0.)*.2;
        outgoingLight+=diffuseColor.rgb*vec3(1.25,1.3,.45)*directionalLights[0].color*lap*lehti*${L.lapi.toFixed(2)}*.6; }
      #endif
      ` : '') + (L.lopuksi || '') + '\n#include <opaque_fragment>');
  };
  return mat;
}

// --- HDR-taivas: lasketaan kerran puoliliukulukukuutioksi, josta tulevat tausta ja ympäristövalo ---
export class Taivas {
  constructor(R, kevyt) {
    this.R = R; this.rt = new THREE.WebGLCubeRenderTarget(kevyt ? 512 : 1024, { type: THREE.HalfFloatType, generateMipmaps: false }); this.kam = new THREE.CubeCamera(.1, 10, this.rt); this.S = new THREE.Scene(); this.PM = new THREE.PMREMGenerator(R);
    this.u = { s: { value: new THREE.Vector3() }, yo: { value: 0 }, env: { value: 0 } };
    this.S.add(new THREE.Mesh(new THREE.SphereGeometry(5, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 v;uniform vec3 s;uniform float yo,env;${KOHINA}
      float pilvi(vec2 p){vec2 w=vec2(fbm(p*.7+2.),fbm(p*.7+9.));return fbm(p+w*1.1)*.8+fbm(p*5.+w)*.2;}
      void main(){vec3 d=normalize(v);float y=max(d.y,0.),mu=dot(d,s);
        // ilmakehän sironta: Rayleigh ja Mie optisen paksuuden mukaan
        float m=1./(y+.10*exp(-y*6.)+.035);vec3 bR=vec3(.055,.128,.31),ext=exp(-bR*m*.33);float ray=.75*(1.+mu*mu),mie=(1.-.58)/pow(1.+.58-2.*.76*mu,1.5);
        vec3 paiva=(1.-ext)*vec3(1.,.97,.93)*(.62+.24*ray)+vec3(1.,.82,.6)*mie*.035*(1.-exp(-m*.12));paiva=mix(paiva,vec3(.72,.83,.93),.32*exp(-y*9.));
        vec3 yov=mix(vec3(.022,.032,.058),vec3(.004,.009,.026),pow(y,.4))+vec3(.5,.6,.85)*pow(max(mu,0.),60.)*.035;vec3 c=mix(paiva,yov,yo);
        float kiek=smoothstep(.99955,.99975,mu);c+=kiek*mix(vec3(60.,52.,40.),vec3(1.6,1.7,1.9),yo)*(env>.5?.12:1.);
        if(d.y>.012){vec2 p=d.xz/(d.y+.14)*.85;float q=pilvi(p),r=pilvi(p+normalize(s.xz)*.10),t=smoothstep(.50,.70,q),val=clamp(.62+(q-r)*4.2,.25,1.25);
          vec3 pv=mix(vec3(.55,.60,.68),vec3(1.32,1.25,1.15),val)+vec3(1.,.85,.6)*pow(max(mu,0.),12.)*1.4*(1.-t*.6);pv=mix(pv,vec3(.018,.023,.036)+pow(max(mu,0.),8.)*.05,yo);c=mix(c,pv,t*.9*smoothstep(.012,.2,d.y));
          if(yo>.5){vec2 g=floor(d.xz/(1.+d.y)*420.);c+=step(.9976,h21(g))*h21(g+3.)*.55*(1.-t)*smoothstep(.05,.3,d.y);}}
        if(d.y<0.)c=mix(c,mix(vec3(.17,.19,.10),vec3(.006,.008,.008),yo),smoothstep(0.,-.12,d.y));gl_FragColor=vec4(c,1.);}` })));
  }
  laske(suunta, yo) { this.u.s.value.copy(suunta); this.u.yo.value = yo ? 1 : 0; this.u.env.value = 1; this.kam.update(this.R, this.S); const e = this.PM.fromCubemap(this.rt.texture).texture; this.u.env.value = 0; this.kam.update(this.R, this.S); if (this.e) this.e.dispose(); this.e = e; return [this.rt.texture, e]; }
}

const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}';
export const TASOT = [{ msaa: 2, jako: 3, ao: 6, vol: 6, heij: 0 }, { msaa: 2, jako: 2, ao: 8, vol: 9, heij: .34, vali: 2 }, { msaa: 4, jako: 2, ao: 12, vol: 16, heij: .5, vali: 1 }];
export class Kuvaputki {
  constructor(R, aur, taso) {
    this.R = R; this.aur = aur; this.n = 0; this.liike = 1; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.S = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.S.add(this.q); this.vk = new THREE.PerspectiveCamera(); this.piilo = []; const m4 = () => ({ value: new THREE.Matrix4() }), v3 = () => ({ value: new THREE.Vector3() }), a = v => ({ value: v });
    this.y = { koh: U.koh, syv: a(null), iP: a(null), P: a(null), iV: m4(), koko: a(new THREE.Vector2()), kam: v3(), varjoM: m4(), varjo: a(tyhja), varjoOn: a(0), sun: v3(), sunC: v3(), yo: a(0), aoN: a(8), volN: a(8), va: { value: [new THREE.Vector3(), new THREE.Vector3()] }, vd: { value: [new THREE.Vector3(), new THREE.Vector3()] } };
    this.mP = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: this.y, vertexShader: VS, fragmentShader: `#include <packing>
      varying vec2 vUv;uniform highp sampler2D syv;uniform sampler2D varjo,koh;uniform mat4 iP,P,iV,varjoM;uniform vec2 koko;uniform vec3 kam,sun,va[2],vd[2];uniform float varjoOn,yo;uniform int aoN,volN;
      vec3 vp(vec2 u){vec4 q=iP*vec4(vec3(u,texture2D(syv,u).r)*2.-1.,1.);return q.xyz/q.w;}
      void main(){float dd=texture2D(syv,vUv).r;vec3 p=vp(vUv);float z=-p.z,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));float ao=1.;
        if(dd<1.&&z<140.){vec2 e=1./koko;vec3 a=vp(vUv+vec2(e.x,0.))-p,b=p-vp(vUv-vec2(e.x,0.)),c=vp(vUv+vec2(0.,e.y))-p,d=p-vp(vUv-vec2(0.,e.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
          float r=1.15,s=0.,sr=min(r*P[1][1]*.5/z,.16);for(int i=0;i<16;i++){if(i>=aoN)break;float f=(float(i)+.5+j*.5)/float(aoN),t=f*2.4*6.2832+j*6.2832;vec3 q=vp(vUv+vec2(cos(t)*koko.y/koko.x,sin(t))*sr*f)-p;float l=dot(q,q);s+=max(0.,dot(q,n)-.012-.0022*z)/(l+.06)*smoothstep(r*r*1.6,0.,l);}
          ao=clamp(1.-1.5*s/float(aoN),0.,1.);ao=mix(ao,1.,smoothstep(70.,140.,z));}
        // volumetrinen valo: askelletaan säde varjokartan läpi
        vec3 w=(iV*vec4(p,1.)).xyz,dir=normalize(w-kam);float L=min(length(w-kam),yo>.5?60.:95.);float st=L/float(volN),su=0.,la=0.;float mu=dot(dir,sun),g=.72,hg=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);
        for(int i=0;i<16;i++){if(i>=volN)break;vec3 q=kam+dir*st*(float(i)+j);float ti=.55+.9*textureLod(koh,(q.xz*.09+q.y*.13)/64.,0.).g;float lit=1.;if(varjoOn>.5){vec4 s=varjoM*vec4(q,1.);s.xyz/=s.w;if(s.x>.001&&s.x<.999&&s.y>.001&&s.y<.999&&s.z<1.)lit=step(s.z-.002,unpackRGBAToDepth(texture2D(varjo,s.xy)));}su+=lit*ti;
          if(yo>.5)for(int k=0;k<2;k++){vec3 o=q-va[k];float D=length(o),c=dot(o/D,vd[k]);la+=smoothstep(.90,.985,c)*ti/(1.+D*D*.035)*exp(-D*.03);}}
        gl_FragColor=vec4(ao,su*st*hg*.0032,la*st*.016,min(z,9000.));}` });
    this.k = { kuva: a(null), syv: this.y.syv, puoli: a(null), iP: this.y.iP, iV: this.y.iV, eVP: m4(), autoI: m4(), autoK: v3(), pk: a(new THREE.Vector2()), val: a(1), yo: this.y.yo, liike: a(1), aika: U.aika };
    this.mK = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: this.k, vertexShader: VS, fragmentShader: `varying vec2 vUv;uniform sampler2D kuva,puoli;uniform highp sampler2D syv;uniform mat4 iP,iV,eVP,autoI;uniform vec3 autoK;uniform vec2 pk;uniform float val,yo,liike,aika;
      float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      vec3 mw(vec2 u,out float z){vec4 q=iP*vec4(vec3(u,texture2D(syv,u).r)*2.-1.,1.);q/=q.w;z=-q.z;return (iV*q).xyz;}
      float autossa(vec3 w){vec3 a=abs((autoI*vec4(w,1.)).xyz-vec3(0.,autoK.y+.05,0.));return a.x<autoK.x&&a.y<autoK.y&&a.z<autoK.z?1.:0.;}
      vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){float z;vec3 w=mw(vUv,z);vec3 c=texture2D(kuva,vUv).rgb;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        if(liike>0.&&autossa(w)<.5){vec4 e=eVP*vec4(w,1.);if(e.w>0.){vec2 v=(vUv-(e.xy/e.w*.5+.5))*liike;float l=length(v);v*=min(1.,.035/max(l,1e-5));if(l>.0012){float n=1.;for(int i=0;i<9;i++){vec2 u=clamp(vUv+v*((float(i)+j)/9.-.5),.001,.999);float zz;vec3 ww=mw(u,zz);if(autossa(ww)<.5){c+=min(texture2D(kuva,u).rgb,vec3(12.));n+=1.;}}c/=n;}}}
        vec3 s=vec3(0.);float n=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec4 q=texture2D(puoli,vUv+vec2(x,y)*pk);float k=1./(.02+abs(q.a-z)/max(z,.5));s+=q.rgb*k;n+=k;}s/=n;
        c*=mix(1.,s.x,.85);c+=s.y*mix(vec3(1.,.86,.62),vec3(.35,.48,.8)*.25,yo)+s.z*vec3(1.,.9,.7);
        // värimäärittely: valotus, sävykäyrä, sävyjako, kylläisyys, vinjetti, rae
        c=aces(max(c,0.)*val);float lu=dot(c,vec3(.2126,.7152,.0722));c=mix(c,c*c*(3.-2.*c),mix(.28,.12,yo));c+=mix(mix(vec3(-.010,.002,.018),vec3(.022,.010,-.016),smoothstep(.1,.75,lu)),vec3(-.004,.003,.016),yo);c=mix(vec3(lu),c,mix(1.13,.92,yo));
        vec2 q=vUv-.5;c*=1.-dot(q,q)*.42;c=max(c,0.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c+=(h21(gl_FragCoord.xy+fract(aika)*61.)-.5)*.013;gl_FragColor=vec4(c,1.);}` });
    this.eVP = new THREE.Matrix4(); this.aseta(taso);
  }
  aseta(t) { this.taso = t; this.koko(); }
  koko() {
    const T = TASOT[this.taso], v = this.R.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(2, v.x), h = Math.max(2, v.y); for (const k of ['A', 'B', 'H']) if (this[k]) { this[k].depthTexture?.dispose(); this[k].dispose(); } const hf = { type: THREE.HalfFloatType };
    this.A = new THREE.WebGLRenderTarget(w, h, { ...hf, samples: T.msaa, depthTexture: new THREE.DepthTexture(w, h, THREE.FloatType) }); this.B = new THREE.WebGLRenderTarget(Math.ceil(w / T.jako), Math.ceil(h / T.jako), { ...hf, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.H = T.heij ? new THREE.WebGLRenderTarget(Math.ceil(w * T.heij), Math.ceil(h * T.heij), hf) : null; U.heij.value = tyhja; U.heijOn.value = 0; this.y.koko.value.set(this.B.width, this.B.height); this.k.pk.value.set(1 / this.B.width, 1 / this.B.height); this.y.aoN.value = T.ao; this.y.volN.value = T.vol; this.eka = true;
  }
  heijasta(S, K, h) { // kuva peilattuna vaakatasossa y=h, lähileikkaustaso vinona tasoa pitkin
    const V = this.vk, R = this.R; K.updateMatrixWorld(); const p = K.position; if (p.y < h + .15) { U.heijOn.value = 0; return; } const e = new THREE.Vector3(0, 0, -1).applyQuaternion(K.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(K.quaternion); V.position.set(p.x, 2 * h - p.y, p.z); V.up.set(up.x, -up.y, up.z); V.lookAt(p.x + e.x, 2 * h - (p.y + e.y), p.z + e.z); V.near = K.near; V.far = K.far; V.updateMatrixWorld(); V.matrixWorldInverse.copy(V.matrixWorld).invert(); V.projectionMatrix.copy(K.projectionMatrix);
    const M = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(V.projectionMatrix).multiply(V.matrixWorldInverse);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(h + .04)).applyMatrix4(V.matrixWorldInverse), c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), E = V.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(c.x) + E[8]) / E[0], (Math.sign(c.y) + E[9]) / E[5], -1, (1 + E[10]) / E[14]); c.multiplyScalar(2 / c.dot(q)); E[2] = c.x; E[6] = c.y; E[10] = c.z + 1; E[14] = c.w; V.projectionMatrixInverse.copy(V.projectionMatrix).invert();
    U.heij.value = tyhja; U.heijOn.value = 0; const n = this.piilo.filter(o => o.visible); for (const o of n) o.visible = false; const au = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.setRenderTarget(this.H); R.clear(); R.render(S, V); R.shadowMap.autoUpdate = au; for (const o of n) o.visible = true; this.hv = { M, h };
  }
  render(S, K, t) { // t: {dt, taso: heijastustason korkeus tai null, auto: Object3D, valot, yo, valotus, suunta}
    const R = this.R, T = TASOT[this.taso], y = this.y, k = this.k; this.n++; U.aika.value += t.dt; K.updateMatrixWorld(); R.toneMapping = THREE.NoToneMapping;
    if (this.H && t.taso != null) { if (!this.hv || this.n % T.vali === 0 || Math.abs(this.hv.h - t.taso) > .5) this.heijasta(S, K, t.taso); if (this.hv) { U.heij.value = this.H.texture; U.heijM.value.copy(this.hv.M); U.heijY.value = this.hv.h; U.heijOn.value = 1; } } else U.heijOn.value = 0;
    R.setRenderTarget(this.A); R.clear(); R.render(S, K);
    y.syv.value = this.A.depthTexture; y.iP.value = K.projectionMatrixInverse; y.P.value = K.projectionMatrix; y.iV.value.copy(K.matrixWorld); y.kam.value.setFromMatrixPosition(K.matrixWorld); y.sun.value.copy(t.suunta); y.yo.value = t.yo ? 1 : 0; const sm = this.aur.shadow; y.varjoOn.value = sm.map ? 1 : 0; if (sm.map) { y.varjo.value = sm.map.texture; y.varjoM.value.copy(sm.matrix); } t.valot.forEach((l, i) => { y.va.value[i].copy(l.position); y.vd.value[i].copy(l.target.position).sub(l.position).normalize(); });
    this.q.material = this.mP; R.setRenderTarget(this.B); R.render(this.S, this.cam);
    k.kuva.value = this.A.texture; k.puoli.value = this.B.texture; const VP = new THREE.Matrix4().multiplyMatrices(K.projectionMatrix, K.matrixWorldInverse); k.eVP.value.copy(this.eka ? VP : this.eVP); this.eVP.copy(VP); this.eka = false; k.liike.value = this.liike * Math.min(1.2, .55 * (1 / 60) / Math.max(t.dt, 1 / 240)); t.auto.updateMatrixWorld(); k.autoI.value.copy(t.auto.matrixWorld).invert(); const m = t.auto.mitat; k.autoK.value.set(m.W / 2 + .25, m.H / 2 + .02, m.L / 2 + .2); k.val.value = t.valotus;
    this.q.material = this.mK; R.setRenderTarget(null); R.render(this.S, this.cam);
  }
}
