// OLYMPUS-3D-1 (first CALM-HOME-1): Olympus behind the main screen, alive (owner,
// 2026-12-23: "the pc can handle extreme graphics"; 2026-12-31: "make Athena so
// insanely visually appealing everyone will want to try the app").
//
// A real landscape, built and lit in three dimensions (release/olympus/): the
// crag with the temple, a second rock, snow mountains, a sea of clouds. Here
// the layers are put together again for every picture, each with its own light:
// near and far slide apart as the pointer moves, water falls, every hearth
// flickers, the clouds drift, and the orb's own light lies on all of it.
//
// olympus-lights.webp holds eight maps side by side: what fire lights, what the
// orb lights, where water falls, the spray round it; how high and how far each
// dot is, and for the water how far across and how far down.
// Without WebGL 2 the still picture in olympus.css stays. Nothing here moves
// behind words: olympus.mjs stops drawing while a conversation or a page is open.

import { burning, kindle } from "./kindle.mjs";
import { ORB, grainSoon } from "./light-orb.mjs";
import { PLAIN } from "./sky-hour.mjs";

const VERTEX = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const HASH = `float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
`;
const STARS = `float stars(vec2 at,float cell){
 vec2 g=at/cell,i=floor(g),f=fract(g)-.5;float a=hash(i),b=hash(i+17.3);
 vec2 d=f-(vec2(a,b)-.5)*.8;float on=step(.90,hash(i+5.1));
 // FINE-SKY-1: a few are larger than the rest, and on a finer picture each keeps its size on the screen.
 float wide=max(1.,size.y/900.)*(.9+.6*b*b*b);
 return on*exp(-dot(d,d)*cell*cell*1.1/(wide*wide))*(.35+.65*b)*(.55+.45*sin(time*(.4+1.3*a)+b*40.));}
`;
const FRAGMENT = `#version 300 es
precision highp float;
out vec4 paint;uniform sampler2D picture,lights,grain,lunar,farther,rock2,sea;
uniform vec2 size,look;uniform vec3 orb,tint;uniform float time,energy,shown;
// The hour (sky-hour.mjs): the light low in the sky and where along it the Sun is, the air above, the stars.
uniform vec4 dusk;uniform vec3 blush,high;uniform float starry;
// SKIES-1: how much of the northern lights and of the Milky Way there is.
uniform vec2 rare;
// WEATHER-3D-1: how much cloud, rain, snow and fog there is, and whether it thunders far away.
uniform vec4 weather;uniform float storm;
// FLOCK-1: the cranes that fly by: where each is, half its span, where its wings are; and the box they are all in.
uniform vec4 cranes[9],flock;uniform float flown;
// The Moon: its middle, half its width, how much of it shows; how it is turned, and where its light comes from.
uniform float falling,wake,aside,quiet,apart;uniform vec4 moon;uniform mat3 face;uniform vec4 sunward;
${HASH}// Soft banks of mist: two sheets of noise that slide over each other.
float bank(vec2 at,float wide,float speed){
 vec2 drift=vec2(time*speed,time*speed*.13);
 float a=texture(grain,at*wide+drift).r,b=texture(grain,at*wide*2.3-drift*.7+a*.12).g;
 return smoothstep(.42,.86,a*.64+b*.36);}
${STARS}// The northern lights: three curtains that hang in folds, sharp below and fading upward. y is counted down from the top.
vec3 aurora(vec2 at){
 vec3 sum=vec3(0.);
 for(int i=0;i<3;i++){
  float k=float(i),x=at.x*(1.+k*.18)+k*2.7;
  float fold=sin(x*2.6+time*.050+k*1.9)*.060+sin(x*6.3-time*.036+k)*.026+(texture(grain,vec2(x*.13+time*.0011,k*.31)).r-.5)*.20;
  float up=.545-k*.150+fold-at.y,lean=x+up*.10;
  float ray=.30+.70*smoothstep(.25,.75,texture(grain,vec2(lean*2.1+fold*2.,.17+k*.23+time*.0016)).g*.55+texture(grain,vec2(lean*6.5+fold*5.,.61+time*.0026)).r*.45);
  float edge=smoothstep(-.014,.016,up),hang=edge*(exp(-max(up,0.)*(6.4+k*1.5))+.55*exp(-max(up,0.)*34.));
  float here=.22+.78*smoothstep(.28,.62,texture(grain,vec2(x*.085-time*.0009,k*.41+.2)).b);
  sum+=mix(vec3(.022,.330,.190),vec3(.170,.085,.330),smoothstep(.02,.24,up))*hang*ray*here*(1.-k*.17);}
 // Where curtains cross, the words over them must still be easy to read.
 return sum/(1.+max(0.,max(sum.r,max(sum.g,sum.b))-.22)*2.2);}
// The Milky Way: a leaning band of faint light with dark lanes in it, and many more stars.
vec3 river(vec2 at,vec2 dot_){
 vec2 way=normalize(vec2(.80,-.60)),from=at-vec2(.98,.30);float off=dot(from,vec2(-way.y,way.x)),on=dot(from,way);
 off+=(texture(grain,vec2(on*.30,.37)).r-.5)*.12;
 float dust=texture(grain,vec2(on*.75,off*1.8+.2)).g*.55+texture(grain,vec2(on*2.3,off*4.1)).r*.30+texture(grain,vec2(on*5.9,off*8.3)).b*.15;
 float band=exp(-off*off*24.),heart=exp(-off*off*110.),lane=smoothstep(.44,.66,dust)*exp(-pow((off+.022)*12.,2.));
 vec3 glow=mix(vec3(.120,.185,.350),vec3(.640,.470,.430),heart*(.45+.55*exp(-on*on*3.)));
 vec3 light=glow*band*(.22+1.35*dust)*(1.-.86*lane);
 light+=vec3(.80,.90,1.)*(1.15*stars(dot_,size.y*.0105)+stars(dot_+37.,size.y*.0066))*band*.70*(1.-.7*lane);
 return light/(1.+max(0.,max(light.r,max(light.g,light.b))-.34)*1.6);}
// One sheet of rain: long drops that lean with the wind, near ones long and quick, far ones short and fine.
float rain(vec2 at,float k){
 float cols=30.+k*26.;at.x+=at.y*(.11+.015*k);
 float i=floor(at.x*cols),h=hash(vec2(i,k*7.+1.)),y=at.y*(1.1+.5*k)-time*(2.3-.25*k+h*.6)+h*9.,n=floor(y),g=fract(y),tail=.13+.11*h;
 float d=(fract(at.x*cols)-.5-(h-.5)*.7)/cols*size.y,thick=(.95-.18*k)*max(1.,size.y/900.);
 return step(.50,hash(vec2(i+n*3.1,k+n*1.7)))*smoothstep(0.,tail,g)*(1.-smoothstep(tail,tail+.012,g))*exp(-d*d/(thick*thick));}
// One sheet of snow: soft flakes that sway on their way down.
float flakes(vec2 at,float k){
 float cell=.118/(1.+k*.62);at.y-=time*(.062-.010*k);at.x+=sin(time*.33+k*2.1+at.y*4.)*.014+time*.006;
 vec2 g=at/cell,i=floor(g);float a=hash(i+k*31.),b=hash(i+9.7+k*13.);
 vec2 d=(fract(g)-.5-(vec2(a,b)-.5)*.7)*cell*size.y;float wide=(3.1-.48*k)*(.55+.75*b)*max(1.,size.y/900.);
 return step(.40,hash(i+3.3+k*5.))*exp(-dot(d,d)/(wide*wide));}
// The real Moon as it stands outside: its own map, lit from where the Sun is.
void moonlight(vec2 at,inout vec3 c){
 vec2 d=(at-moon.xy)/moon.z;d.y=-d.y;float far=length(d);
 c+=vec3(.42,.58,.86)*moon.w*sunward.w*(.42*exp(-max(0.,far-1.)*2.2)+.15*exp(-max(0.,far-1.)*.5));
 if(far>1.2)return;
 vec3 n=vec3(d,sqrt(max(0.,1.-far*far)));
 vec2 map=vec2(atan(dot(n,face[0]),dot(n,face[2]))/6.2831853+.5,.5-asin(clamp(dot(n,face[1]),-1.,1.))/3.1415927);
 vec3 skin=textureLod(lunar,map,max(0.,log2(163./moon.z))).rgb;
 float light=smoothstep(-.02,.15,dot(n,sunward.xyz));
 vec3 ball=c*(1.-.35*light)+vec3(.010,.014,.024)*(1.-light)+pow(skin,vec3(1.35))*vec3(1.80,1.78,1.71)*light;
 c=mix(c,ball,(1.-smoothstep(1.-1.1/moon.z,1.+1.1/moon.z,far))*moon.w);}
// OLYMPUS-3D-1: where the camera stands. All of it in heights of the picture, which is two wide: the
// horizon lies at .72, the lens is 1.978 long, and she looks from 28 metres above the clouds.
const float SEA=.72,LENS=1.978;const vec4 CLOUD=vec4(0.,.64,2.,1.);
// The sea of clouds was worked out once as real vapour (release/olympus/clouds.py): how the Moon lights it, and beside
// that how a lamp over its middle would. Here it drifts: two readings of it take turns, each carried along a
// little way and let go while the other shows, so it flows without end and never jumps. Most of the time only one of
// them is seen, or every heap would stand there twice and look blurred.
vec4 vapour(vec2 v){return texture(sea,v)*step(0.,v.y);}
vec4 clouds(vec2 p,vec2 lampAt,float beat){
 float deep=max(0.,p.y-SEA);if(p.y<SEA-.04)return vec4(0.);
 vec2 v=(p-CLOUD.xy)/(CLOUD.zw-CLOUD.xy);
 // Near clouds pass faster than far ones, as they do outside, and swell slowly.
 float go=.006+deep*.115,beat_=time*.022,one=fract(beat_),two=fract(beat_+.5),mix_=smoothstep(.30,.70,abs(one*2.-1.));
 vec2 roll=(vec2(texture(grain,vec2(p.x*.9,p.y*2.2)+time*.0010).r,texture(grain,vec2(p.x*.8+.4,p.y*2.)-time*.0008).g)-.5)*vec2(.010,.030)*min(1.,deep*9.);
 v+=roll+look*vec2(.004+deep*.10,.002+deep*.05);
 vec4 a=mix(vapour(v+vec2((one-.5)*go,0.)),vapour(v+vec2((two-.5)*go,0.)+vec2(.0,0.)),mix_);
 vec3 lit=a.rgb*a.rgb;
 float shape=dot(lit,vec3(.3,.5,.2));
 // The orb over it: a pool of its light, brightest under it.
 vec2 off=vec2(p.x-lampAt.x,(p.y-.90)*2.1);float pool=1./(1.+dot(off,off)*9.);
 float along=(p.x-2.+size.x/size.y*(1.-dusk.w))*size.y/size.x/.34;
 vec3 c=lit*vec3(.196,.330,.640)+vec3(.0015,.006,.020)+tint*pool*(.03+shape*1.5)*(.36+.34*beat)
  +(dusk.rgb*2.1+blush*1.2+high)*(.03+shape*.9)*(.35+.65*exp(-along*along))+vec3(.02,.42,.26)*rare.x*(.04+shape*.5);
 c=sqrt(c/(1.+c*.6));
 // It melts into the air of the horizon.
 c=mix(c,vec3(.070,.165,.310)+dusk.rgb*.30+blush*.35,.80*exp(-deep*16.));
 return vec4(c,a.a);}
vec4 card(sampler2D from,vec2 p,vec4 box){vec2 v=(p-box.xy)/(box.zw-box.xy);vec4 c=texture(from,v);c.a*=step(0.,v.x)*step(0.,v.y)*step(v.x,1.)*step(v.y,1.);return c;}
vec3 dim(vec3 l){l=l/(1.+l*.55);return sqrt(l);}
const vec4 FAR=vec4(0.,.12,2.,.80),ROCK=vec4(.58,.50,1.02,.82),CRAG=vec4(1.10,.28,2.,1.);
vec4 part(vec2 v,vec2 cell){v=clamp(v,vec2(.002),vec2(.998));return texture(lights,(v+cell)/vec2(4.,2.));}
// Falling water: across its bed 0 to 1, down in metres from its lip. It springs from a cleft, spreads as it falls,
// and what is in it falls faster the deeper it is, as real water does.
vec3 torrent(vec3 stone,float across,float down,float bed,float spray,float beat){
 float since=sqrt(down*.204+.02),x=across-.5+(texture(grain,vec2(across*.6,down*.011)).r-.5)*.16;
 float open_=.12+.36*smoothstep(0.,26.,down),ragged=(texture(grain,vec2(across*2.6,since*.34-time*.10)).g-.5)*.16;
 float veil=1.-smoothstep(open_*.55,open_,abs(x+.05)+ragged),thin=1.-smoothstep(.012,.05,abs(x-.33+ragged*.35)-.012*since);
 float strand=texture(grain,vec2(x*2.7,since*.42-time*.17)).r*.55+texture(grain,vec2(x*7.1+.3,since*.80-time*.31)).g*.45;
 float bead=texture(grain,vec2(x*15.,since*1.9-time*.62)).b;
 float body=clamp(max(veil,thin*.7)*smoothstep(.0,1.6,down)*(.30+1.25*smoothstep(.30,.72,strand)),0.,1.)*bed;
 vec3 lamp=vec3(.24,.44,.78)+tint*(.10+.12*beat)+(dusk.rgb*1.4+blush+high)*.8;
 vec3 white=lamp*(.16+.85*smoothstep(.38,.80,strand)+.55*smoothstep(.58,.86,bead));
 // Where it lands it stands in the air as mist.
 float smoke=spray*(.35+.65*texture(grain,vec2(across*.35+time*.004,down*.012-time*.012)).r)*smoothstep(6.,34.,down);
 return mix(stone,white,body*.94)+lamp*smoke*.20;}
// One crane, seen from the side: q counts from its middle, in half spans; x is ahead. Two long wings that bend, a neck stretched out, legs behind.
float crane(vec2 q,float beat_,float soft){
 float wing=abs(q.x+.04)/.62,lift=beat_*.62,far_=q.x+.04<0.?.86:1.;
 float curve=-(lift*pow(wing,1.35)+.15*sin(min(wing,1.)*3.1416))*far_,thick=.014+.088*pow(max(0.,1.-wing),.65);
 float a=(1.-smoothstep(thick-soft,thick+soft,abs(q.y-curve)))*(1.-smoothstep(1.-soft*1.6,1.,wing));
 float trunk=.064*sqrt(max(0.,1.-pow((q.x-.02)/.30,2.))),thin=.017*step(-.66,q.x)*step(q.x,.60),held=max(trunk,thin);
 float b=(1.-smoothstep(held-soft*.7,held+soft,abs(q.y-.03+.05*q.x)))*step(.001,held);
 return max(a,b);}
void main(){
 vec2 at=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y),unit=at/size.y,mid=orb.xy;
 float wide=max(1.,size.x/size.y*.5);
 vec2 p=vec2(2.-(size.x-at.x)/(size.y*wide),1.-(size.y-at.y)/(size.y*wide)),reachTo=(mid-at)/size.y,lampAt=vec2(2.-(size.x-mid.x)/(size.y*wide),1.-(size.y-mid.y)/(size.y*wide));
 p.x-=aside;lampAt.x-=aside;
 // WORLD-WAKES-1: when she opens, the light of the orb runs out over a dark world and wakes it.
 float reach=length(reachTo),front=.10+.30*wake+.14*wake*wake;
 // The night itself, brightest round the orb and along the horizon.
 float away=length((at-mid)*vec2(1.,1.12))/size.y;
 vec3 c=mix(vec3(.040,.118,.262),vec3(.024,.070,.170),smoothstep(0.,.62,away));
 c=mix(c,vec3(.013,.030,.072),smoothstep(.40,1.10,away));
 float above=1.-smoothstep(.30,.78,p.y),rise=exp(-max(0.,SEA-p.y)*5.2);
 c+=vec3(.018,.060,.115)*rise;
 vec2 far=at-look*size.y*.004;
 float clear=1.-moon.w*(1.-smoothstep(.96,1.02,length(at-moon.xy)/moon.z));
 c+=(vec3(.75,.90,1.)*(stars(far,size.y*.031)+.6*stars(far+91.,size.y*.018))*.72+vec3(.62,.76,1.)*stars(far+17.,size.y*.0085)*.34)*above*starry*clear*(1.-apart);
 // STARS-SHARP-1: how much of the stars is still seen behind all that comes in front of them.
 float open=above*starry*clear;
 // The light of the hour, along the horizon behind the temple, and in the clouds over it.
 float up=.530-p.y,along=(at.x-dusk.w*size.x)/(size.x*.34);
 float side=exp(-along*along),glow=exp(-max(up,0.)*7.)*exp(min(up,0.)*5.)*(.07+.93*side);
 float cloud=bank(unit*vec2(.8,1.9)+vec2(.2,.0)-look*.012,.34,.0030),over=exp(-pow((up-.13)/(.17+.05*cloud),2.))*(.16+.84*side);
 vec3 hour=dusk.rgb*(glow*(1.22+.60*cloud)+.85*side*exp(-pow((up-.02)*8.5,2.)))+blush*over*(.50+.80*cloud);
 // It takes the place of the blue instead of lying on it, or gold on blue turns to mud.
 float bright=1.-.85*clamp(max(hour.r,hour.b)*1.35,0.,1.);open*=bright;
 c=c*bright+hour+high*above;
 if(rare.x+rare.y>.004){
  if(rare.x>.002)c+=aurora(unit-look*.010)*rare.x*clear*(1.-smoothstep(.60,.86,unit.y));
  if(rare.y>.002)c+=river(unit-look*.006,far)*rare.y*clear*(1.-smoothstep(.52,.80,unit.y));}
 // Now and then a falling star, high up and gone within a second.
 if(falling>0.){float turn=floor(time/43.),run=fract(time/43.)*43./1.15;if(run<1.){
  vec2 way=normalize(vec2(-.86,.30+.25*hash(vec2(turn,3.)))),from=vec2(size.x/size.y*(.35+.6*hash(vec2(turn,7.))),.03+.13*hash(vec2(turn,11.)))+way*run*.42,d=unit-from;
  float back=-dot(d,way),off=abs(dot(d,vec2(-way.y,way.x)))*size.y;
  c+=vec3(.75,.90,1.)*step(0.,back)*exp(-back*15.)*exp(-off*off*.55)*sin(run*3.1416)*.62*starry*clear;}}
 if(moon.w>.004)moonlight(at,c);
 // Clouds close over the sky. The orb lights them from below, and far away it thunders: a slow brightening, never a flash.
 float bolt=storm*pow(max(0.,sin(time*.55)),12.);
 if(weather.x>.004){
  vec2 q=unit-look*.012;
  float deck=texture(grain,q*vec2(.38,.90)+vec2(time*.0036,.1)).r*.56+texture(grain,q*vec2(1.05,2.3)+vec2(time*.0068,.4)).g*.30+texture(grain,q*vec2(2.9,5.6)+vec2(time*.0110,.7)).b*.14;
  float thick=smoothstep(.66-.46*weather.x,.84-.34*weather.x,deck+.16*(1.-unit.y));
  vec3 belly=mix(vec3(.022,.042,.078),vec3(.120,.175,.255),smoothstep(.34,.70,deck))+hour*.40+tint*.20*exp(-reach*2.6)*deck+vec3(.50,.62,.85)*bolt*(.10+.9*deck*deck);
  float shut=thick*min(1.,weather.x*1.05)*(1.-.6*smoothstep(.58,.80,p.y));
  c=mix(c,belly,shut);open*=1.-shut;}
 vec3 open_=c,hearths=vec3(0.);
 float beat=energy;
 // The snow mountains, blue with distance. The air in front of them has the colour of the sky behind.
 vec4 m=card(farther,vec2(clamp(p.x+look.x*.0016,FAR.x,FAR.z),p.y+look.y*.0010),FAR);
 vec3 snow=m.rgb*m.rgb*(vec3(.92,1.02,1.16)+dusk.rgb*1.7+blush*1.1+vec3(.02,.55,.32)*rare.x);
 float air=.34+.62*smoothstep(.30,SEA-.03,p.y);
 c=mix(c,mix(dim(snow),open_*.80+vec3(.016,.056,.112)*(.7+.9*smoothstep(.45,SEA,p.y))+hour*.25,air),m.a*shown);open*=1.-m.a*shown;
 // Cranes, high over the clouds: dark before a bright sky, pale in the night. The temple stands in front of them.
 if(flock.z>flock.x){vec2 o=p+look*.0030;if(o.x>flock.x&&o.x<flock.z&&o.y>flock.y&&o.y<flock.w){
  float seen_=0.,top=0.;for(int i=0;i<9;i++){vec4 b=cranes[i];if(b.z<=0.)continue;vec2 q=(o-b.xy)/b.z;if(abs(q.x)<1.1&&abs(q.y)<1.){float a=crane(q,b.w,.9/(b.z*size.y*wide));if(a>seen_){seen_=a;top=.5-q.y;}}}
  float day=1.-smoothstep(.80,.90,starry);vec3 pale=open_+vec3(.17,.23,.32)*(.35+1.1*top)+tint*.10+vec3(.16,.17,.18)*moon.w*top,dark=open_*vec3(.16,.14,.22)+vec3(.006,.010,.026);
  c=mix(c,mix(pale,dark,day),seen_*.95*shown*flown);open*=1.-seen_*flown;}}
 vec4 mist=clouds(p,lampAt,beat);
 // The second holy rock stands in the clouds 1100 metres away.
 vec2 pr=p+look*vec2(.0043,.0029);vec4 r=card(rock2,pr,ROCK);
 float foot=smoothstep(.782,.748,pr.y+(texture(grain,vec2(pr.x*1.7+time*.0016,pr.y*2.)).r-.5)*.035);
 vec3 stone=mix(dim(r.rgb*r.rgb*(vec3(.80)+dusk.rgb*.7+blush)),open_*.75+vec3(.012,.040,.080),.42);
 c=mix(c,mist.rgb,mist.a);
 c=mix(c,stone,r.a*foot*shown);open*=(1.-mist.a)*(1.-r.a*foot*shown);
 // Olympus. Each dot is looked up where it would be, seen from the side.
 vec2 span=CRAG.zw-CRAG.xy,v=(p-CRAG.xy)/span,slide=look*vec2(2.4,1.6)*LENS/span;float metres=300.;vec2 s=v;
 for(int i=0;i<3;i++){metres=(part(s,vec2(1.,1.)).r+.6)*250.;s=v+slide/metres;}
 // With a mouse at the right edge the picture of the rock ended there in a straight line before the sky: it goes on mirrored.
 s.x=min(s.x,2.-s.x);
 vec4 hill=texture(picture,s);hill.a*=step(0.,s.x)*step(0.,s.y)*step(s.x,1.)*step(s.y,1.)*shown;
 if(hill.a>.004){
  float fire=part(s,vec2(0.)).r,face_=part(s,vec2(1.,0.)).r,tall=(part(s,vec2(0.,1.)).r-.25)*60.;
  vec3 light=hill.rgb*hill.rgb*(vec3(.50,.58,.74)+dusk.rgb*2.6*side+blush*1.6*side+high+vec3(.05,.75,.45)*rare.x);
  // Under clouds the stone is darker, in rain it shines, and snow lies on what is light.
  float pale=dot(hill.rgb,vec3(.33));
  light*=1.-.28*weather.x;light+=face_*face_*tint*.16*weather.y+vec3(.30,.38,.52)*bolt*pale;
  light=mix(light,vec3(.300,.390,.560)*(.10+1.5*pale),weather.z*.62*smoothstep(.10,.42,pale));
  // Fire: every hearth on its own.
  float flame=.80+.34*texture(grain,vec2(floor(s.x*34.)*.13,time*.21)).g+.16*texture(grain,vec2(s.x*2.,time*.6)).b;
  // Each hearth is lit when that light has passed it, and flares up first.
  if(wake<5.){float lit=front-reach-.16-.22*hash(vec2(floor(s.x*34.),5.));flame*=smoothstep(0.,.10,lit)*(1.+1.1*exp(-max(lit,0.)*6.));}
  vec3 burning=fire*fire*vec3(3.1,1.22,.26)*flame;light+=burning;
  // The orb is a lamp: this is its own light on the stone, drawn by itself, so it is as bright as she is.
  light+=face_*face_*tint*(.10+beat*.34)*(1.05+1.5*quiet);
  float bed=part(s,vec2(2.,0.)).r,spray=part(s,vec2(3.,0.)).r;
  if(spray>.01)light=torrent(light,part(s,vec2(2.,1.)).r,part(s,vec2(3.,1.)).r*60.,bed,spray,beat);
  vec3 solid=dim(light);
  solid=mix(solid,open_*.7+vec3(.012,.036,.075),.10+.16*smoothstep(290.,400.,metres));
  // Its foot stands in the clouds, which climb and sink along it.
  float lap=texture(grain,vec2(p.x*1.1+time*.0021,p.y*.7+metres*.004)).r*13.+texture(grain,vec2(p.x*3.7-time*.0030,p.y*2.6)).g*7.-9.;
  float dry=smoothstep(-1.,8.,tall-lap);
  vec3 veil=mix(open_*.8+vec3(.02,.06,.12),mist.rgb,mist.a);
  hearths=dim(burning)*dry*hill.a;
  c=mix(c,mix(veil,solid,dry),hill.a);open*=1.-hill.a;}
 // Fog takes the far things first, and comes and goes in front of the near ones.
 if(weather.w>.004){
  float thick=weather.w*smoothstep(-.10,.55,p.y)*(.26+.84*bank(unit*vec2(.9,1.7)-look*.04,.36,.0062));
  c=mix(c,vec3(.170,.245,.335)+hour*.35+tint*.16*exp(-reach*2.4),thick);open*=1.-min(1.,thick);}
 if(weather.y>.004){
  float wet=.30*rain(unit-look*.030,0.)+.22*rain(unit-look*.018+.37,1.)+.15*rain(unit-look*.010+.71,2.);
  c+=(vec3(.42,.58,.82)+tint*1.5*exp(-reach*3.2))*wet*weather.y;}
 if(weather.z>.004){
  float white=.52*flakes(unit-look*.040,0.)+.46*flakes(unit-look*.026+.31,1.)+.38*flakes(unit-look*.016+.57,2.)+.30*flakes(unit-look*.010+.83,3.);
  c+=(vec3(.62,.74,.92)+tint*.9*exp(-reach*3.2))*white*weather.z;}
 // A breath of mist in front of everything, and the dark the Ask bar lies on.
 float low=bank(unit*vec2(1.,1.5)-look*.05,.42,.0080);
 c=mix(c,vec3(.050,.125,.225)+tint*.05,low*smoothstep(.74,1.02,unit.y)*.30);
 c=mix(c,vec3(.018,.040,.086),smoothstep(.84,1.03,unit.y)*.62);
 if(wake<5.){
  float seen=smoothstep(front,front-.40,reach);
  float woken=max(seen,smoothstep(3.6,5.,wake));open*=mix(.20,1.,woken);
  c=mix(c*vec3(.17,.20,.27),c,woken)+tint*exp(-pow((reach-front+.05)*8.,2.))*.17*exp(-wake*.75);}
 // TALK-SCENE-1: while the two of them talk the world goes quiet. Her own light is what is left, and it reaches further with her voice.
 if(quiet>.004){
  float near_=exp(-max(0.,reach-orb.z*.5/size.y)*(5.6-3.4*min(1.,energy)));
  c=mix(c,c*mix(vec3(.26,.31,.42),vec3(.86,.92,1.),near_)+hearths*.85,quiet);open*=mix(1.,mix(.31,.92,near_),quiet);}
 // The glow the orb leaves in the air.
 c+=tint*exp(-max(0.,reach-orb.z*.5/size.y)*5.2)*(.050+.055*energy);
 c+=(hash(gl_FragCoord.xy+fract(time))-.5)/170.;
 paint=vec4(c,mix(1.,open,apart));
}`;
// STARS-SHARP-1: a card that is not strong draws the world with fewer dots. Here it is laid on the screen in all of its
// dots, a little crisper, and the stars are put in at their full fineness, where nothing stands in front of them.
const FINISH = `#version 300 es
precision highp float;
out vec4 paint;uniform sampler2D world;uniform vec2 size,look,step_;uniform float time;
${HASH}${STARS}void main(){
 vec2 at=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y),uv=gl_FragCoord.xy/size;vec4 here=texture(world,uv);
 vec3 a=texture(world,uv+vec2(step_.x,0.)).rgb,b=texture(world,uv-vec2(step_.x,0.)).rgb,d=texture(world,uv+vec2(0.,step_.y)).rgb,e=texture(world,uv-vec2(0.,step_.y)).rgb;
 // Never brighter or darker than what stands round it, so no edge gets a seam.
 vec3 c=clamp(here.rgb+(here.rgb*4.-a-b-d-e)*.22,min(here.rgb,min(min(a,b),min(d,e))),max(here.rgb,max(max(a,b),max(d,e))));
 if(here.a>.004){vec2 far=at-look*size.y*.004;
  c+=(vec3(.75,.90,1.)*(stars(far,size.y*.031)+.6*stars(far+91.,size.y*.018))*.72+vec3(.62,.76,1.)*stars(far+17.,size.y*.0085)*.34)*here.a;}
 paint=vec4(c+(hash(gl_FragCoord.xy+fract(time))-.5)/170.,1.);}`;

/** Nothing but sky. */
export const FAIR = Object.freeze([0, 0, 0, 0, 0]);
/**
 * WEATHER-3D-1: the weather of an answer, over Olympus: cloud, rain, snow, fog and far thunder, each 0 to 1.
 * Null where the sky itself stays the picture (clear, a few clouds).
 */
const WEATHERS = Object.freeze({ cloud: [.82, 0, 0, 0, 0], rain: [.95, 1, 0, .16, 0], sleet: [.95, .6, .55, .14, 0], snow: [.86, 0, 1, .20, 0], storm: [1, 1, 0, .14, 1], fog: [.55, 0, 0, 1, 0] });
export const weatherOver = icon => WEATHERS[icon] ?? null;
/** One step of `now` toward `want`: weather takes a few seconds to come and to go. */
export const drift = (now, want, passed) => now.map((value, i) => { const left = want[i] - value; return Math.abs(left) < .004 || !Number.isFinite(passed) ? want[i] : value + left * (1 - Math.exp(-passed / 900)); });

/** FLOCK-1: nine cranes cross the sky every ninety seconds, in a V, for a little under forty. */
const CRANES = 9, EVERY = 90, CROSS = 38, FIRST = EVERY - 9;
/**
 * Where they are: four numbers each (x, y in heights of the picture, half the span, how high the wings are, -1 to 1),
 * and the box round them all. Null while none is there.
 * @param {number} seconds since the world woke  @param {number} left where its left edge is
 */
export function cranesAt(seconds, left) {
  const turn = Math.floor((seconds + FIRST) / EVERY), run = ((seconds + FIRST) % EVERY) / CROSS; if (!(run >= 0 && run < 1)) return null;
  const from = left - .10, way = 2.5 - from, high = .375 + .05 * Math.sin(turn * 2.4), birds = [], box = [9, 9, -9, -9];
  for (let nr = 0; nr < CRANES; nr++) {
    const row = Math.ceil(nr / 2), side = nr % 2 ? -1 : 1, sway = Math.sin(seconds * .31 + nr * 1.7), span = .0195 * (1 + .10 * Math.sin(nr * 3.1));
    const x = from + way * run - row * .047 - (side > 0 ? .006 * row : 0) + sway * .0022, y = high - .075 * run + side * row * .0165 + Math.sin(seconds * .23 + nr * 2.3) * .0022;
    // They beat their wings a few times, one after the other, and glide for a while.
    const own = seconds * 4.1 - row * .75 - (side > 0 ? .3 : 0), work = .5 + .5 * Math.tanh(3 * Math.sin(seconds * .42 - row * .22));
    birds.push(x, y, span, Math.sin(own) * (.14 + .72 * work) + .12);
    box[0] = Math.min(box[0], x - .025); box[1] = Math.min(box[1], y - .025); box[2] = Math.max(box[2], x + .025); box[3] = Math.max(box[3], y + .025);
  }
  return { birds: new Float32Array(birds), box };
}

/** Seconds after which the orb's first light has reached everything (WORLD-WAKES-1). */
export const AWAKE = 5;
/**
 * How far that light has run after `passed` seconds more. `brought` is the share of her brain that is here, or null
 * when all of it is: until then the edges of the world wait in the dark. Nobody sees it: then it is there at once.
 */
export function runOut(lit, passed, { brought = null, seen = true } = {}) {
  const end = brought === null ? AWAKE : 1.2 + .8 * Math.max(0, Math.min(1, brought));
  return seen ? lit + Math.max(-1.5 * passed, Math.min(passed, end - lit)) : end;
}

/** How still the world is while the two of them talk (TALK-SCENE-1): most while she thinks, and she brings some of it back when she speaks. */
export const stillness = (view, state) => view !== "voice" ? 0 : state === "speaking" ? .8 : state === "thinking" ? 1 : .9;

const load = src => new Promise((done, fail) => {
  const image = new Image();
  image.onload = () => done(image);
  image.onerror = fail;
  image.src = src;
});

/** Null without WebGL 2. `ready` says when the first frame can be drawn. */
export function createNight(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) return null;
  let lost = false, tell = null, woke = null, leader = null;
  canvas.addEventListener("webglcontextlost", () => { lost = true; canvas.hidden = true; });
  const program = kindle(gl, VERTEX, FRAGMENT, "p"), finish = kindle(gl, VERTEX, FINISH, "p"), low = gl.createTexture(), frame = gl.createFramebuffer();
  let last = null, lowWide = 0, lowHigh = 0;
  const fill = (unit, repeat, put) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    put();
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  };
  const ready = Promise.all([load("./assets/olympus/olympus-crag.webp"), load("./assets/olympus/olympus-lights.webp"), load("./assets/olympus/olympus-far.webp"), load("./assets/olympus/olympus-rock.webp"), load("./assets/olympus/olympus-sea.webp"), load("./vendor/planets/moon.webp"), grainSoon(), burning(gl, [program, finish])]).then(([crag, lights, far, rock, sea, moon, grain]) => {
    for (const [unit, image] of [[0, crag], [1, lights], [4, far], [5, rock], [6, sea]])
      fill(unit, false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image));
    fill(2, true, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ORB.grain, ORB.grain, 0, gl.RGBA, gl.UNSIGNED_BYTE, grain));
    fill(3, false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, moon));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(program);
    ["picture", "lights", "grain", "lunar", "farther", "rock2", "sea"].forEach((name, unit) => gl.uniform1i(gl.getUniformLocation(program, name), unit));
    tell = Object.fromEntries(["size", "look", "orb", "tint", "time", "energy", "shown", "dusk", "blush", "high", "starry", "rare", "weather", "storm", "cranes", "flock", "flown", "moon", "face", "sunward", "falling", "wake", "aside", "quiet", "apart"].map(name => [name, gl.getUniformLocation(program, name)]));
    gl.useProgram(finish); gl.uniform1i(gl.getUniformLocation(finish, "world"), 7);
    last = Object.fromEntries(["size", "look", "step_", "time"].map(name => [name, gl.getUniformLocation(finish, name)]));
  }).catch(() => { lost = true; canvas.hidden = true; });
  /** The sheet the world is drawn on first, as wide and as high as asked for. */
  function sheet(wide, high) {
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, low); gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    if (lowWide === wide && lowHigh === high) return;
    lowWide = wide; lowHigh = high; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, wide, high, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [what, how] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, what, how);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, low, 0);
  }
  return {
    canvas,
    ready,
    get lost() { return lost; },
    /** How far from the left the first crane is, in the units of `width`, or null while none flies. */
    get leader() { return leader; },
    /**
     * `orb` is its middle and width in the same units as `width` and `height`.
     * `sky` is the hour (sky-hour.mjs) and `moon` where the Moon stands: x, y, radius, shown.
     * `wake` is how long ago the orb began to light the world, `aside` how far the mountain steps to the right, in heights of the picture,
     * `quiet` how still the world is for a talk, 0 to 1, `air` the weather over it (weatherOver).
     */
    draw({ width, height, orb, look, seconds, tint, level, sharpness = 1, shown = 1, sky = PLAIN, moon = null, moving = false, wake = AWAKE, aside = 0, quiet = 0, air = FAIR }) {
      if (lost || !tell || !width || !height) return false;
      const scale = sharpness, wide = Math.round(width * scale), high = Math.round(height * scale);
      // Fewer dots than the window has: the world goes on a sheet, and the sheet and the stars on the screen (STARS-SHARP-1).
      const apart = scale < 1, fullWide = apart ? Math.round(width) : wide, fullHigh = apart ? Math.round(height) : high;
      if (canvas.width !== fullWide || canvas.height !== fullHigh) { canvas.width = fullWide; canvas.height = fullHigh; }
      gl.useProgram(program);
      if (apart) sheet(wide, high);
      gl.viewport(0, 0, wide, high);
      gl.uniform1f(tell.apart, apart ? 1 : 0);
      gl.uniform2f(tell.size, wide, high);
      gl.uniform2f(tell.look, look.x, look.y);
      gl.uniform3f(tell.orb, orb.x * scale, orb.y * scale, orb.across * scale);
      gl.uniform3fv(tell.tint, tint);
      gl.uniform1f(tell.time, seconds);
      gl.uniform1f(tell.energy, level);
      gl.uniform1f(tell.shown, shown);
      gl.uniform4f(tell.dusk, ...sky.low, sky.sun);
      gl.uniform3f(tell.blush, ...sky.blush);
      gl.uniform3f(tell.high, ...sky.high);
      gl.uniform1f(tell.starry, sky.stars);
      gl.uniform1f(tell.falling, moving ? 1 : 0);
      gl.uniform1f(tell.wake, wake);
      gl.uniform1f(tell.aside, aside);
      gl.uniform1f(tell.quiet, quiet);
      gl.uniform2f(tell.rare, sky.aurora ?? 0, sky.river ?? 0);
      gl.uniform4f(tell.weather, air[0], air[1], air[2], air[3]);
      gl.uniform1f(tell.storm, air[4]);
      // None in rain, snow, fog or thunder, and none while the picture stands still or the two of them talk.
      const flown = moving ? Math.max(0, 1 - 2.5 * quiet) * Math.max(0, 1 - 12 * Math.max(air[1], air[2], air[3], air[4])) : 0;
      if (wake >= AWAKE) woke ??= seconds;
      const fly = flown && woke !== null ? cranesAt(seconds - woke, 2 - wide / (high * Math.max(1, wide / high * .5)) - aside) : null;
      leader = fly ? width - (2 - fly.birds[0] - aside) * height * Math.max(1, wide / high * .5) : null; if (leader < 0 || leader > width) leader = null;
      gl.uniform1f(tell.flown, flown);
      gl.uniform4f(tell.flock, ...(fly?.box ?? [0, 0, 0, 0])); if (fly) gl.uniform4fv(tell.cranes, fly.birds);
      const there = moon && sky.face ? moon.shown * sky.moon : 0;
      gl.uniform4f(tell.moon, (moon?.x ?? 0) * scale, (moon?.y ?? 0) * scale, Math.max(1, (moon?.radius ?? 1) * scale), there);
      if (there) { gl.uniformMatrix3fv(tell.face, false, sky.face); gl.uniform4f(tell.sunward, ...sky.sunward, sky.lit); }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (apart) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, fullWide, fullHigh); gl.useProgram(finish);
        gl.uniform2f(last.size, fullWide, fullHigh); gl.uniform2f(last.look, look.x, look.y); gl.uniform2f(last.step_, 1 / wide, 1 / high); gl.uniform1f(last.time, seconds);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      return true;
    },
  };
}
