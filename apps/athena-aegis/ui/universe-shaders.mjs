/**
 * UNIVERSE-1: what the far places are painted with. Shaders only.
 * No picture is loaded: galaxies, clouds, stars and the black hole are worked
 * out from rules, so they are sharp at any size.
 */
export const NOISE = `float h3(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.0-2.0*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
  float fbm(vec3 p){ float s=0.0,a=0.5; for(int i=0;i<OCT;i++){ s+=a*n3(p); p=p*2.03+vec3(7.1,3.7,5.3); a*=0.5; } return s; }`;
const END = "\n#include <colorspace_fragment>\n";
export const FLAT = "varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }";
export const SHEET = "varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }";

/** A galaxy seen from straight above, painted once into a picture. */
export const GALAXY_PAINT = `#define OCT 6
  varying vec2 vUv; uniform float uArms,uWound,uGold,uDust,uBar,uSeed; ${NOISE}
  void main(){ vec2 p=(vUv-0.5)*2.0; float r=length(p), th=atan(p.y,p.x); vec3 q=vec3(p*3.4,uSeed);
    float bend=fbm(q)-0.5, fine=fbm(q*4.1+3.0), knots=fbm(q*9.0+9.0), arm=0.5, lane=0.0;
    if(uArms>0.5){ float phase=uArms*(th-log(max(r,0.02))/uWound)+bend*2.6; arm=pow(0.5+0.5*cos(phase),2.2); float half_=pow(0.5+0.5*cos(phase*2.0+2.0),5.0)*0.35; arm=max(arm,half_); lane=pow(0.5+0.5*cos(phase+0.95),7.0); }
    else arm=smoothstep(0.35,0.75,fbm(q*0.9+1.0))*1.3;
    float disc=exp(-r*3.1)*smoothstep(1.0,0.62,r+bend*0.22), rise=smoothstep(0.05,0.24,r);
    vec2 b=mat2(0.89,0.455,-0.455,0.89)*p; float bar=uBar*exp(-pow(abs(b.x)/0.17,2.6)-pow(abs(b.y)/0.055,2.0));
    float core=exp(-r*r/(0.0042*uGold+0.0012))*0.9+exp(-r*13.0/max(uGold,0.3))*0.62*uGold+bar*0.34;
    vec3 blue=vec3(0.36,0.55,1.0), warm=vec3(1.0,0.74,0.46);
    vec3 c=disc*(mix(warm,blue,smoothstep(0.06,0.42,r))*(0.20+0.5*fine)+blue*arm*rise*(0.7+2.4*fine*fine)*1.7);
    c+=vec3(1.0,0.32,0.46)*smoothstep(0.60,0.72,knots)*arm*rise*disc*3.2+vec3(0.8,0.9,1.0)*smoothstep(0.64,0.74,fbm(q*17.0))*arm*rise*disc*3.0;
    c+=warm*core; c*=smoothstep(1.0,0.86,r); float dust=uDust*smoothstep(0.07,0.2,r)*smoothstep(0.95,0.5,r)*(lane*0.9+0.5*arm*smoothstep(0.45,0.68,fbm(q*2.7+5.0)))*smoothstep(0.30,0.62,fine+0.1);
    c*=exp(-dust*vec3(1.5,2.1,2.9)); gl_FragColor=vec4(c*1.15,1.0); }`;
export const GALAXY_SHOW = `varying vec2 vUv; uniform sampler2D uPaint; uniform float uOn; void main(){ vec3 c=texture2D(uPaint,vUv).rgb; gl_FragColor=vec4(c*uOn,1.0); ${END} }`;

/** Real stars: as bright as they are from where the eye stands, though never too faint to see. */
export const STAR_POINTS = `attribute vec2 look; varying vec3 vC; uniform float uPixel,uFar,uOn; void main(){ vec4 at=modelViewMatrix*vec4(position,1.0); float far=max(length(at.xyz)*uFar,1e-6), m=look.x+5.0*log(far/32.6156)/2.302585; float p=pow(2.512,-(m-0.8)*0.5);
  vec3 cool=mix(vec3(0.45,0.64,1.0),vec3(1.0,0.93,0.80),smoothstep(-0.1,0.55,look.y)); vC=mix(cool,vec3(1.0,0.50,0.22),smoothstep(0.6,1.6,look.y))*clamp(0.42+p*1.8,0.0,2.8)*uOn; gl_PointSize=clamp(2.4+p*7.0,2.4,20.0)*uPixel; gl_Position=projectionMatrix*at; }`;
export const GALAXY_POINTS = `attribute vec2 look; varying vec3 vC; uniform float uPixel,uOn,uSize; void main(){ vec4 at=modelViewMatrix*vec4(position,1.0); float far=length(at.xyz), kind=look.y; float near=clamp(uSize/far,0.6,5.0);
  vC=(kind<1.5?vec3(1.0,0.72,0.45):kind<2.5?vec3(0.50,0.68,1.0):vec3(0.75,0.9,1.0))*(0.55+0.7*clamp((15.5-look.x)/4.0,0.0,1.6))*uOn*smoothstep(0.03,0.2,far); gl_PointSize=(1.9+near*(1.0+clamp((14.5-look.x)/3.0,0.0,1.5)))*uPixel; gl_Position=projectionMatrix*at; }`;
/** Points with their own color: the haze of a galaxy, and the threads between galaxies. */
export const DUST_POINTS = `attribute vec4 look; varying vec3 vC; uniform float uPixel,uOn,uSize; void main(){ vec4 at=modelViewMatrix*vec4(position,1.0); float far=length(at.xyz); vC=look.rgb*uOn*smoothstep(0.02,0.25,far); gl_PointSize=clamp(look.a*uSize/far,1.0,9.0)*uPixel; gl_Position=projectionMatrix*at; }`;
export const SOFT = `varying vec3 vC; void main(){ float r=length(gl_PointCoord-0.5)*2.0; if(r>1.0)discard; gl_FragColor=vec4(vC*pow(1.0-r,1.7),1.0); ${END} }`;

/** A star close up: boiling cells, dark spots, a brighter middle. */
export const BALL = "varying vec3 vN,vP; void main(){ vN=normalize(mat3(modelMatrix)*normal); vec4 p=modelMatrix*vec4(position,1.0); vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }";
export const STAR_FACE = `#define OCT 4
  varying vec3 vN,vP; uniform vec3 uTint; uniform float uTime,uRough,uOn; ${NOISE}
  void main(){ vec3 n=normalize(vN); float f=max(dot(n,normalize(cameraPosition-vP)),0.0); float wide=mix(5.0,1.7,uRough); vec3 q=n*wide+vec3(0.0,uTime*0.02,0.0); vec3 w=vec3(fbm(q+uTime*0.03),fbm(q+4.0),fbm(q+9.0-uTime*0.02));
    float boil=fbm(q*2.0+w*2.4), cells=fbm(n*wide*9.0+w*3.0+uTime*0.08), spot=smoothstep(0.30,0.42,fbm(q*0.9+w+12.0)); float heat=0.35+1.15*boil*(0.7+0.6*cells); vec3 deep_=uTint*uTint, c=mix(deep_*0.35,mix(uTint,vec3(1.0,0.96,0.88),0.25),smoothstep(0.45,1.25,heat))*(0.25+heat*heat*0.95)*mix(0.35,1.0,spot)*(0.30+0.78*pow(f,0.6)); c+=deep_*pow(1.0-f,2.6)*0.8; gl_FragColor=vec4((1.0-exp(-c*1.25))*uOn,1.0); ${END} }`;
/** Its light all round, with long thin rays. */
export const HALO_AT = "varying vec2 p; uniform float uSize; void main(){ p=position.xy*5.0; vec4 c=modelViewMatrix*vec4(0.0,0.0,0.0,1.0); c.xy+=p*uSize; gl_Position=projectionMatrix*c; }";
export const HALO = `#define OCT 3
  varying vec2 p; uniform vec3 uTint; uniform float uTime,uOn; ${NOISE}
  void main(){ float r=length(p); vec2 way=p/max(r,0.001); float ray=fbm(vec3(way*3.5,r*0.3-uTime*0.04))*0.7+fbm(vec3(way*15.0,r-uTime*0.08))*0.5; float out_=max(r-0.97,0.0); float g=exp(-out_*4.0)*0.7+exp(-out_*1.35)*pow(ray,2.2)*1.0; gl_FragColor=vec4(mix(uTint,vec3(1.0),0.35*exp(-out_*5.0))*g*smoothstep(5.0,2.4,r)*uOn,1.0); ${END} }`;

/** A cloud of gas, walked through in small steps. 0 is a birthplace of stars, 1 a shell thrown out by one, 2 has columns of dust. */
export const CLOUD_AT = "varying vec3 vL; uniform vec3 uEye; varying vec3 vE; void main(){ vL=position; vE=uEye; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }";
export const cloud = steps => `#define OCT 4
  varying vec3 vL,vE; uniform vec3 uNear,uDeep; uniform float uForm,uThin,uOn,uTime; ${NOISE}
  float pillar(vec3 p, vec3 a, vec3 b, float w){ vec3 d=b-a; float t=clamp(dot(p-a,d)/dot(d,d),0.0,1.0); return length(p-a-d*t)-w*(1.25-0.55*t); }
  void main(){ vec3 way=normalize(vL-vE); float b=dot(vE,way), c=dot(vE,vE)-1.0, d=b*b-c; if(d<0.0)discard; d=sqrt(d); float t=max(-b-d,0.0), end=-b+d, step_=(end-t)/float(${steps}); t+=step_*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
    vec3 sum=vec3(0.0); float clear_=1.0; for(int i=0;i<${steps};i++){ vec3 p=vE+way*t; float r=length(p); vec3 q=p*2.3+uForm*5.0; float w=fbm(q), f=fbm(q*2.2+w*2.6), edge=smoothstep(1.0,0.45,r+(w-0.5)*1.1)*smoothstep(1.0,0.85,r); float body, dark=0.0; vec3 tint;
      if(uForm>0.5&&uForm<1.5){ float shell=exp(-pow((r-0.62-0.25*(w-0.5))/0.16,2.0)), thread=pow(1.0-abs(2.0*f-1.0),5.0); float net=pow(1.0-abs(2.0*fbm(q*2.7+w*3.4)-1.0),22.0); body=(shell*0.9+0.25*edge)*(net*2.3+0.015*thread); tint=mix(uDeep,vec3(1.0,0.75,0.4),f); body*=edge; sum+=clear_*uNear*exp(-r*r*6.0)*0.5*step_*(0.2+f*f*2.0); }
      else { float wisp=pow(1.0-abs(2.0*fbm(q*2.6+w*3.2)-1.0),6.0); body=(max(0.0,f*1.75-0.62-r*0.26)*2.3+wisp*0.42*smoothstep(0.35,0.6,f))*edge*mix(1.0,0.4,uThin); float inside=exp(-r*r*4.0); tint=mix(uDeep,uNear,clamp(inside*1.5+w*0.5-0.25,0.0,1.0)); dark=smoothstep(0.48,0.66,fbm(q*1.7+w*2.0+17.0))*edge*4.2*(1.0-uThin); body*=0.5+1.15*inside;
        if(uForm>1.5){ float rag=fbm(p*11.0+3.0); vec3 s=p+vec3(w-0.5,0.0,f-0.5)*0.26+(f-0.5)*0.11+(rag-0.5)*0.10; float col=min(pillar(s,vec3(-0.34,-0.9,0.0),vec3(-0.24,0.52,0.05),0.125),min(pillar(s,vec3(0.06,-0.9,0.1),vec3(0.08,0.22,0.12),0.10),pillar(s,vec3(0.40,-0.9,0.0),vec3(0.34,0.0,0.05),0.085))); float inn=smoothstep(0.02,-0.05,col), rim=exp(-abs(col)*42.0); dark=inn*30.0; body=body*(1.0-inn)*0.75+rim*(0.6+2.2*rag)*smoothstep(-0.9,0.45,p.y)*1.5+inn*rag*0.5*smoothstep(-0.6,0.5,p.y); tint=mix(tint,vec3(1.0,0.70,0.38),rim*0.85); } }
      sum+=clear_*tint*body*step_*1.5; clear_*=exp(-(body*0.55+dark)*step_); t+=step_; if(clear_<0.03)break; }
    gl_FragColor=vec4((1.0-exp(-sum*1.5))*uOn,(1.0-clear_)*uOn); ${END} }`;

/** Light bent round a black hole: each ray is followed past it (Schwarzschild), through a thin glowing disc. Lengths are in its own radius. */
export const hole = steps => `#define OCT 4
  varying vec2 vUv; uniform vec3 uEye,uRight,uUp,uAhead,uUpright; uniform vec2 uView,uShift; uniform float uTime,uOn,uVoice; uniform mat3 uEquator; ${NOISE}
  MILKY
  vec3 sky(vec3 d){ vec3 c=milky(d*uEquator); c*=(0.2+1.7*dot(c,vec3(0.33)))*0.4; vec3 g=d*90.0, i=floor(g); float s=h3(i+0.5); if(s>0.965){ vec3 o=vec3(h3(i+3.1),h3(i+7.7),h3(i+11.3))*0.6+0.2; float r=length(g-i-o); c+=mix(vec3(0.7,0.82,1.0),vec3(1.0,0.8,0.6),h3(i+21.0))*exp(-r*r*34.0)*(s-0.965)*46.0; } return c; }
  vec4 disc(vec3 p, vec3 way){ float r=length(p); float on=smoothstep(2.7,3.4,r)*smoothstep(12.5,6.5,r); if(on<=0.0)return vec4(0.0); vec3 side=normalize(cross(uUpright,vec3(0.31,0.2,0.93))), other=cross(uUpright,side); float a=atan(dot(p,other),dot(p,side)), turn=a-uTime*2.4/pow(r,1.5);
    vec2 u=vec2(cos(turn),sin(turn)); float f=fbm(vec3(u*r*0.55,r*1.9)), band=fbm(vec3(u*0.7,r*4.2)); vec3 along=normalize(cross(uUpright,p)); float speed=0.72/sqrt(max(r-1.0,0.6)), beam=1.0/(1.0+speed*dot(along,way)); beam=pow(clamp(beam,0.4,2.4),3.0);
    float hot=pow(3.2/r,1.15); vec3 c=mix(vec3(1.0,0.36,0.09),vec3(1.0,0.83,0.58),clamp(hot*0.95+0.25*(beam-1.0),0.0,1.0)); float body=on*(0.25+1.35*f)*(0.55+0.8*band); return vec4(c*body*hot*beam*(1.35+uVoice),clamp(body*1.25,0.0,0.93)); }
  void main(){ vec2 s=(vUv*2.0-1.0)*uView+uShift; vec3 way=normalize(uAhead+uRight*s.x+uUp*s.y), p=uEye; vec3 sum=vec3(0.0); float clear_=1.0;
    // Nothing bends out there: go straight to where it matters.
    float b=dot(p,way), d=b*b-dot(p,p)+1600.0; if(dot(p,p)>1600.0){ if(d>0.0&&b<0.0)p+=way*(-b-sqrt(d)); else { gl_FragColor=vec4(sky(way)*uOn,uOn); ${END} return; } }
    vec3 turnBy=cross(p,way); float h2=dot(turnBy,turnBy); bool fell=false; float high=dot(p,uUpright);
    for(int i=0;i<${steps};i++){ float r2=dot(p,p), r=sqrt(r2); if(r<1.0){fell=true;break;} if(r>41.0&&dot(p,way)>0.0)break; float dt=clamp(r*0.13,0.045,3.0); dt*=mix(0.5,1.0,smoothstep(1.4,4.0,r)); way+=-1.5*h2*p/(r2*r2*r)*dt; vec3 next=p+way*dt; float now_=dot(next,uUpright);
      if(high*now_<0.0){ vec3 at=mix(p,next,high/(high-now_)); vec4 g=disc(at,normalize(way)); sum+=clear_*g.rgb; clear_*=1.0-g.a; } high=now_; p=next; }
    if(!fell)sum+=clear_*sky(normalize(way)); sum=1.08*(1.0-exp(-sum*1.12)); gl_FragColor=vec4(sum*uOn,uOn); ${END} }`;

/** The first light, 13.8 billion years old, as a thin shell round everything. */
export const SHELL = `#define OCT 5
  varying vec3 vN,vP; uniform float uOn; ${NOISE}
  void main(){ vec3 n=normalize(vN); float f=abs(dot(n,normalize(cameraPosition-vP))); float s=fbm(n*9.0)*0.65+fbm(n*26.0)*0.35; vec3 c=mix(vec3(0.10,0.26,0.85),vec3(1.0,0.52,0.16),smoothstep(0.38,0.58,s)); gl_FragColor=vec4(c*(0.006+0.75*pow(1.0-f,5.0))*uOn,1.0); ${END} }`;
