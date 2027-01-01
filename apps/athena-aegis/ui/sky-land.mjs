/**
 * SKY-APP-1: the air, and the land you stand on in the Night sky.
 *
 * The Milky Way is the real one, from the stars Gaia counted (stage-kit.mjs).
 * The land is scenery: a calm sea with mountains far off and two small temples
 * on headlands. The sea mirrors the sky that is up, with a path of light
 * under the Moon or the Sun. three.js (MIT).
 */
import { MILKY } from "./stage-kit.mjs";

const HASH = `float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float noise(vec2 x){ vec2 i=floor(x),f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }`;
/** Colour of the sky in direction `d`, by the height of the Sun. */
const AIR = `uniform mat3 uTurn; uniform vec3 uSun,uMoon,uWarm; uniform float uNight,uMoonlight,uDeep,uFilter;
  // Faint stars, as many as Gaia counted there: the band is made of them.
  float dust(vec3 j, float light){ vec3 at=j*330.0, cell=floor(at), q=fract(cell*vec3(0.1031,0.1030,0.0973)); q+=dot(q,q.yxz+33.33); q=fract((q.xxy+q.yxx)*q.zyx); float near=length(fract(at)-0.25-q*0.5); return (1.0-smoothstep(0.05,0.24,near))*step(1.0-light*0.62,q.z)*(0.25+q.x*q.x*0.9); }
  vec3 air(vec3 d, float detail){ float up=max(d.y,0.0), s=uSun.y, near=max(dot(d,uSun),0.0);
    float side=0.5+0.5*dot(normalize(d.xz+1e-5),normalize(uSun.xz+1e-5));
    vec3 j=transpose(uTurn)*d, star=milky(j); float light=dot(star,vec3(0.33)); // SKY-GLOW-1: blue at its edges, gold at its heart, a breath of rose between, and its faint winter side is seen too.
    star*=(0.30+0.34*exp(-light*9.0)+1.55*light)*mix(mix(vec3(0.52,0.84,1.62),vec3(1.16,0.88,1.06),smoothstep(0.05,0.24,light)),vec3(1.34,0.99,0.62),smoothstep(0.20,0.62,light)); if(detail>0.9) star=star*0.80+vec3(0.85,0.92,1.0)*dust(j,light)*(0.16+1.0*light);
    vec3 night=mix(vec3(0.0070,0.0230,0.0560),vec3(0.0026,0.0074,0.0270),pow(up,0.42));
    night+=vec3(0.010,0.046,0.066)*exp(-up*7.0)+vec3(0.030,0.040,0.026)*exp(-up*30.0);
    night+=star*0.46*detail*uDeep*(1.0-uMoonlight*0.82)*smoothstep(0.01,0.34,up);
    float glow=max(dot(d,uMoon),0.0);
    night+=(vec3(0.012,0.022,0.038)*(0.35+0.65*exp(-up*2.0))+vec3(0.055,0.070,0.090)*pow(glow,22.0)+uWarm*0.10*pow(glow,420.0)*uDeep)*uMoonlight*(0.35+0.65*uDeep);
    vec3 high=mix(vec3(0.006,0.018,0.062),vec3(0.040,0.150,0.400),smoothstep(-0.16,0.34,s)), rim=mix(vec3(0.020,0.046,0.100),vec3(0.330,0.520,0.700),smoothstep(-0.10,0.30,s));
    vec3 day=mix(rim,high,pow(up,0.46))*mix(0.42,1.0,smoothstep(0.02,0.40,s)); float dusk=smoothstep(-0.30,-0.04,s)*(1.0-smoothstep(0.03,0.34,s));
    day+=dusk*(vec3(1.18,0.42,0.080)*exp(-up*13.0)*side*side*side*side+vec3(0.52,0.20,0.12)*exp(-up*5.0)*side*side*0.50+vec3(0.20,0.085,0.15)*exp(-((up-0.15)/0.11)*((up-0.15)/0.11))*(1.0-side*0.6));
    vec3 c=mix(day*smoothstep(-0.30,0.10,s),night,uNight);
    c+=uWarm*uWarm*(pow(near,60.0)*0.13+pow(near,900.0)*0.50)*smoothstep(-0.05,0.03,s); return c*uFilter; }`;
const DITHER = "c+=(hash(gl_FragCoord.xy)-0.5)/900.0; gl_FragColor=vec4(max(c,0.0),1.0);";

export function createAir(T, uniforms, { phone }) {
  return new T.Mesh(new T.SphereGeometry(1500, 48, 32), new T.ShaderMaterial({ uniforms, side: T.BackSide, depthWrite: false, depthTest: false,
    vertexShader: "varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: `varying vec3 vDir; ${HASH} ${MILKY} ${AIR} void main(){ vec3 c=air(normalize(vDir),${phone ? "0.8" : "1.0"}); ${DITHER} }` }));
}

/** Everything under the horizon, and the mountains that rise above it. */
export function createLand(T, uniforms, { phone }) {
  const layers = phone ? 3 : 5;
  return new T.Mesh(new T.SphereGeometry(900, 96, 40, 0, Math.PI * 2, Math.PI * 0.44, Math.PI * 0.56), new T.ShaderMaterial({ uniforms, side: T.BackSide, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: "varying vec3 vDir; void main(){ vDir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }",
    fragmentShader: `varying vec3 vDir; uniform float uTime; ${HASH} ${MILKY} ${AIR}
      float ridge(vec2 p){ float n=0.0,a=0.5; for(int i=0;i<${layers};i++){ float v=1.0-abs(2.0*noise(p)-1.0); n+=a*v*v; p=p*2.13+vec2(4.7,9.2); a*=0.47; } return n; }
      float box(vec2 p, vec2 half_){ vec2 q=abs(p)-half_; return max(q.x,q.y); }
      // A temple seen from the front: steps, six columns, a gable. Unit: half its width.
      vec2 temple(vec2 p, float w){ float body=box(p-vec2(0.0,0.045),vec2(1.12,0.045)); body=min(body,box(p-vec2(0.0,0.115),vec2(1.05,0.03)));
        float gap=0.36, x=p.x-gap*clamp(floor(p.x/gap)+0.5,-2.5,2.5); float thick=0.082-0.022*clamp((p.y-0.14)/0.62,0.0,1.0);
        float columns=max(abs(x)-thick,abs(p.y-0.45)-0.32); columns=min(columns,max(abs(x)-0.115,abs(p.y-0.745)-0.025)); body=min(body,columns);
        body=min(body,box(p-vec2(0.0,0.835),vec2(1.06,0.065))); float roof=max(abs(p.x)*0.30+(p.y-1.25)*0.954,0.90-p.y); body=min(body,roof);
        float room=box(p-vec2(0.0,0.45),vec2(0.94,0.34)); return vec2(smoothstep(w,-w,body),smoothstep(w,-w,room)); }
      void main(){ vec3 d=normalize(vDir); float flat_=length(d.xz), e=d.y/flat_; vec2 ring=d.xz/flat_; float w=fwidth(e)*0.75+1e-6;
        float dark=uNight, sunlit=smoothstep(-0.12,0.30,uSun.y); vec3 rim=air(normalize(vec3(d.x,0.012,d.z)),0.0);
        // The sea, and what it mirrors.
        vec3 c=vec3(0.0); float cover=smoothstep(w,-w,e);
        if(e<w){ float down=max(-d.y,0.0004); vec2 p=d.xz/down; float near=clamp(down*7.0,0.0,1.0);
          vec2 q=p*1.35; vec2 g=vec2(0.0); float a=0.055; for(int i=0;i<${layers};i++){ float t=uTime*(0.30+0.16*float(i)), fade=exp(-length(p)*0.028*pow(1.9,float(i))); vec2 at=q+vec2(t*0.7,t); float h=noise(at); g+=vec2(noise(at+vec2(0.12,0.0))-h,noise(at+vec2(0.0,0.12))-h)/0.12*a*fade; q=mat2(0.8,-0.6,0.6,0.8)*q*1.95; a*=0.62; }
          vec3 n=normalize(vec3(-g.x,1.0,-g.y)), r=reflect(d,n); r.y=abs(r.y); float graze=1.0-max(dot(n,-d),0.0), shine=0.03+0.97*graze*graze*graze*graze*graze;
          // Far water is a blur of small waves, so it mirrors higher sky.
          r=normalize(r+vec3(0.0,0.05*(1.0-near),0.0)); vec3 deep=mix(vec3(0.0012,0.0045,0.0085),vec3(0.010,0.060,0.095),sunlit); deep+=vec3(0.002,0.005,0.009)*uMoonlight*dark;
          c=deep+air(r,0.75)*shine*0.92;
          for(int k=0;k<2;k++){ vec3 lamp=k==0?uMoon:uSun; float power=k==0?uMoonlight*dark:smoothstep(-0.02,0.06,uSun.y)*(1.0-dark); if(power<0.004||lamp.y<-0.02) continue;
            vec3 h=normalize(lamp-d); vec2 slope=h.xz/max(h.y,0.02); float path=exp(-dot(slope,slope)/0.0105), spark=exp(-dot(slope+g*1.9,slope+g*1.9)/0.0016);
            c+=uWarm*power*(path*0.16*(0.35+0.65*(1.0-near))+spark*0.75*near+path*spark*0.6)*(k==0?0.75:0.95)*uFilter; } }
        // The lamps of each temple lie on the water before it.
        if(e<0.0) for(int k=0;k<2;k++){ float turn=k==0?3.62:0.42; vec2 axis=vec2(sin(turn),-cos(turn)); if(dot(ring,axis)<0.80) continue; float x=asin(clamp(ring.x*axis.y-ring.y*axis.x,-1.0,1.0)), deep_=clamp(-e-0.046,0.0,1.0), wave=noise(vec2(x*60.0,1.0/(0.02-e)*1.6+uTime*0.7)); c+=vec3(1.0,0.46,0.13)*dark*exp(-x*x/(0.0016+deep_*0.010))*exp(-deep_*7.5)*smoothstep(0.0,0.006,deep_)*(0.10+0.42*wave*wave); }
        // Mountains across the water, in two ranges, paler with distance.
        float from=noise(ring*1.7+3.0), one=ridge(ring*5.2+11.0), two=ridge(ring*8.7+2.0);
        float far_=0.062*one*smoothstep(0.36,0.66,from)-0.0016, mid=0.044*two*smoothstep(0.50,0.74,noise(ring*2.3+17.0))-0.0022;
        vec3 rock=mix(vec3(0.0022,0.0050,0.0088),vec3(0.085,0.120,0.150),sunlit), moonlit=vec3(0.006,0.010,0.016)*uMoonlight*dark;
        float shade=0.75+0.5*noise(vec2(atan(ring.x,ring.y)*90.0,e*260.0));
        float on=smoothstep(far_+w,far_-w,e)*step(-0.0004,e); c=mix(c,mix(rock+moonlit,rim,mix(0.42,0.60,sunlit)-e*3.0),on); cover=max(cover,on);
        on=smoothstep(mid+w,mid-w,e)*step(-0.0004,e); c=mix(c,mix(rock*shade+moonlit*shade,rim,0.20),on); cover=max(cover,on);
        // A breath of mist lies where the mountains meet the sea.
        { float off=(e-0.0015)/0.0085, mist=exp(-off*off)*(0.45+0.55*noise(vec2(atan(ring.x,ring.y)*7.0+uTime*0.004,2.0))); c=mix(c,rim*1.35+vec3(0.004,0.012,0.018)*dark,mist*0.50*cover); }
        // Two headlands close by, each with its temple.
        for(int k=0;k<2;k++){ float turn=k==0?3.62:0.42; vec2 axis=vec2(sin(turn),-cos(turn)); float along=dot(ring,axis); if(along<0.80) continue; float x=asin(clamp(ring.x*axis.y-ring.y*axis.x,-1.0,1.0))*(k==0?-1.0:1.0);
          float wide=x<0.0?0.34:0.21, rise=1.0-smoothstep(0.060,wide,abs(x)); float crag=noise(vec2(x*46.0,3.0))*0.0045+noise(vec2(x*140.0,9.0))*0.0018;
          float top=-0.046+0.030*rise+crag*smoothstep(0.050,0.085,abs(x)), foot=-0.047-0.010*rise+0.003*noise(vec2(x*60.0,1.0)); float land=smoothstep(top+w,top-w,e)*smoothstep(foot-w,foot+w,e)*step(0.001,rise);
          float grain=noise(vec2(x*190.0,e*420.0))*0.6+noise(vec2(x*420.0,e*900.0))*0.4; vec3 ground=mix(vec3(0.0016,0.0034,0.0052),vec3(0.105,0.100,0.070),sunlit)*(0.55+0.9*grain)+moonlit*1.3*grain*smoothstep(foot,top,e);
          ground+=vec3(0.36,0.17,0.05)*dark*exp(-x*x/0.0036)*exp(-(top-e)*110.0)*0.32; c=mix(c,ground,land); cover=max(cover,land);
          float size=0.050; vec2 q=vec2(x,e-(top-0.001))/size; float fw=w/size; if(abs(q.x)<1.3&&q.y>-0.1&&q.y<1.4){ vec2 t=temple(q,fw);
            vec3 inside=mix(mix(vec3(1.25,0.62,0.20),vec3(0.50,0.20,0.055),clamp(q.y*1.05,0.0,1.0))*(0.90+0.10*sin(uTime*0.9+float(k)*2.0)),vec3(0.055,0.060,0.070),sunlit)*mix(0.35,1.0,max(dark,sunlit));
            vec3 stone=mix(vec3(0.020,0.022,0.028)+moonlit*5.0+vec3(0.16,0.080,0.028)*exp(-max(q.y-0.05,0.0)*1.6),vec3(0.66,0.62,0.55)*(0.72+0.28*smoothstep(-1.0,1.0,q.x*sign(uSun.x+0.01))),sunlit);
            c=mix(c,inside,t.y); c=mix(c,stone,t.x); cover=max(cover,max(t.x,t.y)); } }
        c+=(hash(gl_FragCoord.xy)-0.5)/900.0; gl_FragColor=vec4(max(c,0.0),cover); }` }));
}
