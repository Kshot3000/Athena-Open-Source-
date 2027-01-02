// ATHENA-STARLIGHT-1: Athena, made of living starlight. Owner, 2026-12-22:
// "Create her the way you would to make her function best in the app."
//
// She is a hologram, all of her ("she should be a starlight hologram
// complete"). Tens of thousands of stars hold her shape in three dimensions,
// in a body of clear light. The shape and colours come from her painting and the
// relief sculpted from it (release/derive_athena_relief.py), so she is still
// herself. Being stars is what lets her work: they gather to form her, move
// with sound, and fly out to what she is using.
//
// The light that follows sound is a record of real loudness: her voice
// travels outward from her heart and the owner's travels in. Silence sends
// nothing. Her head is alive too (owner: "you can not leave her head a statue
// still"): she looks at what she is using, and her lips move with her voice.
//
// HOLO-LINES-1 (owner, 2026-12-23: "Maybe with fable you can design the athena
// hologram better give it a try"). She stands small on the right now, and as a
// pale see-through figure over the temple she read as a ghost in snow. Her body
// is a deep clear blue, and everything the painting shows brighter than what
// is around it (folds, threads, her outline) is a line of light. She is
// projected from a plate of light, the night is deeper right behind her, and
// her stars are fewer and finer, a few of them real sparks.
//
// Drawing only. When WebGL 2 is missing the painting itself is shown instead.

import { expressionOf } from "./athena-head.mjs";
import { burning, kindle } from "./kindle.mjs";

export const STATUE = Object.freeze({
  aspect: 1024 / 1536,
  relief: .19,              // back to front, as a share of her height
  eye: 2.6,                 // viewer's distance, in her heights
  yaw: .3,                  // the relief holds up to about 17 degrees
  pitch: .14,
  heart: [.505, .27],       // where the light starts, on the painting
  crown: .004,              // the top of her crown, on the painting
  feet: .985,
});
export const ECHO = Object.freeze({ slots: 64, seconds: 1.6 });

/** The projected feet and the bust share a baseline. Reserve sky above
 * the crown for the chat orb and room below for the status and controls. */
export function goddessFrame(width, height, unit, close = true) {
  const zoom = Math.max(0, Math.min(1, Number(close)));
  const bottom = Math.max(0, height - unit * 5.6);
  const span = Math.min(bottom * .68, height * .58);
  const near = [.305, .404], full = [1.2, 1.3];
  const farHeight = Math.min(span / STATUE.feet, width * 1.5);
  const nearHeight = Math.min(span / groundOf(near), width * 3.2);
  // Move the camera in world space. Derive the cut from the visible height
  // so neither the projection plate nor the top of the crown jumps.
  const tall = farHeight + (nearHeight - farHeight) * zoom;
  const visible = farHeight * STATUE.feet * (1 - zoom) + nearHeight * groundOf(near) * zoom;
  const floor = tall ? visible / tall : STATUE.feet;
  const softness = (near[1] - near[0]) * Math.min(1, zoom * 4);
  const fade = zoom === 1 ? near : zoom === 0 ? full : [floor - .92 * softness, floor + .08 * softness];
  return { width, height, tall, waist: bottom + tall * .5 - visible, fade, zoom };
}

// Turns freely near the middle and firms up toward the limit.
const ease = (value, reach) => reach * Math.tanh(value / reach);

/** How she stands at a moment: a slow float and turn, plus where the owner looks from. */
export function statuePose({ seconds = 0, turn = 0, lift = 0 }) {
  return {
    yaw: ease(.13 * Math.sin(seconds * .31) + turn, STATUE.yaw),
    pitch: ease(.02 * Math.sin(seconds * .23 + 1) + lift, STATUE.pitch),
    bob: .0075 * Math.sin(seconds * .8),
  };
}

/**
 * Where her head and eyes go. `toward` is what she attends to, from -1 to 1
 * across and up the screen: the thing she is using, or the owner's pointer.
 * With nothing to attend to she looks about slowly. Listening, she faces him
 * with her head a little to one side. `lids` closes for a moment now and then.
 */
export function headPose({ seconds = 0, toward = null, listening = false, thinking = false, voice = 0 }) {
  const idle = { x: .55 * Math.sin(seconds * .37) * Math.sin(seconds * .113 + 1), y: .3 * Math.sin(seconds * .29 + 2) };
  const to = listening ? { x: 0, y: .1 } : toward ?? idle, hold = value => Math.max(-1, Math.min(1, value));
  // Unevenly spaced, the same every time: about one blink in five seconds.
  const beat = seconds / 5.2, turn = Math.floor(beat), late = Math.abs(Math.sin(turn * 127.1) * 43758.5453) % 1 * .7, since = (beat - turn - late) * 5.2;
  // A blink closes faster than it reopens. Speech adds a small, slow nod
  // independent of the mouth so consonants never shake her whole head.
  const phase = since < .075 ? since / .075 : (.25 - since) / .175;
  const nod = .036 * hold(voice) * Math.sin(seconds * 3.1 + .45 * Math.sin(seconds * 1.4));
  const glance = listening ? 0 : .00017 * Math.sin(seconds * 1.9) * Math.sin(seconds * .7);
  return {
    yaw: hold(to.x) * .34, pitch: nod - hold(to.y) * .16 - (thinking ? .035 : 0), roll: listening ? .055 : .018 * Math.sin(seconds * .41),
    gaze: { x: hold(to.x) * .0024 + glance, y: -hold(to.y) * .0011 },
    lids: phase > 0 ? phase * phase * (3 - 2 * phase) : 0,
  };
}

/**
 * OWL-ALIVE-1: where her owl looks. An owl holds still, then turns its head at once to something else, and its
 * eyes hardly move. It looks where the owner points, leans its head while she listens, looks at her now and then
 * while she speaks, and sleeps when she does. Whoever calls this eases what comes back.
 */
export function owlPose({ seconds = 0, toward = null, listening = false, speaking = false, asleep = false }) {
  if (asleep) return { yaw: 0, roll: 0, lids: 1 };
  const luck = n => Math.abs(Math.sin(n * 91.7 + 3.1) * 43758.5453) % 1, beat = seconds / 4.4, turn = Math.floor(beat), look = beat - turn < luck(turn) * .6 ? turn - 1 : turn;
  const idle = luck(look + 11) < .3 ? 0 : luck(look + 23) * 2 - 1, way = listening ? 0 : speaking && look % 2 === 0 ? .8 : toward ? Math.max(-1, Math.min(1, toward.x)) : idle;
  const blink = Math.floor(seconds / 5.9), since = (seconds / 5.9 - blink - luck(blink + 47) * .8) * 5.9;
  return { yaw: way * .42, roll: listening ? .13 : (luck(look + 5) - .5) * .12, lids: since > 0 && since < .34 ? Math.min(1, Math.sin(since / .34 * Math.PI) * 1.25) : 0 };
}

/**
 * How far each forearm is lifted, in radians. She opens her hands as she
 * speaks, one after the other, with the real loudness behind it; she lifts one
 * to what she is using, and lets both hang otherwise.
 */
export function gestureOf({ seconds = 0, voice = 0, state = "standby", toward = 0 }) {
  const rest = .035 + .02 * Math.sin(seconds * .7), beat = Math.sin(seconds * .9), talk = Math.min(1, voice * 1.6);
  if (state === "tool") return [toward < 0 ? .62 : rest, toward < 0 ? rest : .62];
  if (state === "aegis") return [.42, .42];
  if (state === "speaking") return [.16 + .42 * talk * Math.max(0, beat), .16 + .42 * talk * Math.max(0, -beat)];
  return state === "listening" ? [.14 + rest, .14 + rest] : [rest, rest * .8];
}

/** The last moments of loudness, newest first, evenly spaced in time. */
export function createEcho() {
  const levels = new Uint8Array(ECHO.slots), step = ECHO.seconds / ECHO.slots;
  let owed = 0;
  return {
    levels,
    hear(level, elapsed) {
      const now = Math.round(255 * Math.max(0, Math.min(1, Number(level) || 0)));
      let moved = false;
      for (owed += Math.min(elapsed, ECHO.seconds); owed >= step; owed -= step) { levels.copyWithin(1, 0); moved = true; }
      levels[0] = moved ? now : Math.max(levels[0], now);
    },
  };
}

// Her features, in the painting's own coordinates.
const FACE = Object.freeze({ middle: [.505, .110], reach: [.050, .046], eyes: [[.4799, .0992], [.5264, .0992]], mouth: [.5049, .1318], neck: .158 });
// Her owl's head in the painting: its middle, how far it reaches to a side, its neck, and its eyes.
const OWL = Object.freeze({ middle: [.3775, .1445], reach: .0455, neck: .158, eyes: [[.3655, .1459], [.3925, .1459]] });
// Where her neck is drawn: left, top, right and foot, on the painting. And how near the hair behind it is.
const NECK = [.436, .118, .576, .1875], NAPE = 62 / 255;
// Her belt in the painting: its middle, how far it reaches to the sides and up and down, and how much its ends hang.
export const BELT = Object.freeze({ middle: [.5135, .3495], reach: [.088, .0135], bow: 1.2 });
const at2 = pair => `vec2(${pair.map(value => value.toFixed(5)).join(",")})`;
// Her head turns on her neck in one piece. The crown and hair go with it; the
// owl does not. Her neck is a steady column of its own, drawn behind her jaw:
// `throat` is the part of the painting it takes, from the line of her jaw down
// to where it meets her shoulders.
const SKULL = `
float jaw(float x){float d=x*1024.-517.;return (235.6-.0115*d*d)/1536.;}
float between(vec2 uv){return uv.y>.1706?step(.440,uv.x)*step(uv.x,.572):uv.y>.151?step(.4654,uv.x)*step(uv.x,.5420):step(.4636,uv.x)*step(uv.x,.5438);}
float throat(vec2 uv){return step(jaw(uv.x),uv.y)*step(uv.y,.1862)*between(uv);}
float skull(vec2 uv){return (1.-smoothstep(.172,.184,uv.y))*(1.-(1.-smoothstep(.424,.430,uv.x))*smoothstep(.114,.120,uv.y));}`;
// Her forearms lift from the elbow, her gown sways more the lower it hangs,
// and she breathes. Which part a point belongs to is read off the painting.
const CLOTH = `
float limb(vec2 uv){float along=smoothstep(.36,.50,uv.y);return step(.345,uv.y)*step(uv.y,.61)*(step(uv.x,mix(.405,.316,along))-step(mix(.600,.673,along),uv.x));}
float cloth(vec2 uv){return smoothstep(.40,.95,uv.y)*(1.-abs(limb(uv)));}
// SILK-1: what of her gown a breeze moves above the belt, which is all of it in her close-up. The piece that hangs
// from her brooch, the sleeve over her arm, and the folds across her. Her skin, her owl and the belt stay.
vec3 silk(vec2 uv){
 float free=1.-smoothstep(.345,.368,uv.y);
 return vec3(smoothstep(.232,.338,uv.y)*smoothstep(.386,.404,uv.x)*(1.-smoothstep(.434,.458,uv.x))*free*(1.-smoothstep(.418,.434,uv.x)*smoothstep(.322,.341,uv.y)),
  smoothstep(.236,.335,uv.y)*(1.-smoothstep(.345,.386,uv.x))*free,
  smoothstep(.0,.014,uv.y-.194-.33*(uv.x-.45))*smoothstep(.436,.458,uv.x)*(1.-smoothstep(.598,.618,uv.x))*(1.-smoothstep(.318,.336,uv.y)));}
float breeze(float t){return .68+.32*sin(t*.41)*sin(t*.67+1.);}`;
const HEAD = `
uniform vec3 head;uniform vec2 arms;uniform float flow;${SKULL}${CLOTH}
vec3 swayed(vec3 at,vec2 uv){
 float side=limb(uv),lift=(side>0.?arms.x:arms.y)*abs(side)*smoothstep(.345,.415,uv.y),c=cos(lift),s=sin(lift)*-side;
 vec2 elbow=vec2((side>0.?.362-.5:.636-.5)*${STATUE.aspect.toFixed(5)},.5-.368),from=at.xy-elbow;
 at.xy=mix(at.xy,elbow+vec2(c*from.x-s*from.y,s*from.x+c*from.y),abs(side));
 at.z+=lift*length(from)*.45;
 float hang=cloth(uv);
 at.x+=hang*(.011*sin(uv.y*11.-flow*1.15+uv.x*5.)+.006*sin(uv.y*19.-flow*1.9+uv.x*13.));
 at.z+=hang*(.020*sin(uv.x*17.+uv.y*9.-flow*1.3)+.008*sin(uv.x*31.-uv.y*7.+flow*1.7));
 vec3 soft=silk(uv)*breeze(flow);float from_=distance(uv*vec2(.667,1.),vec2(.293,.207));
 at.x+=soft.x*(.0105*sin(uv.y*17.-flow*1.45)+.0045*sin(uv.y*37.-flow*2.5))+soft.y*(.0085*sin(uv.y*15.-flow*1.45+2.)+.0032*sin(uv.y*33.-flow*2.3));
 at.y+=soft.x*.0016*sin(uv.y*17.-flow*1.45+1.4)+soft.z*.0036*sin(from_*52.-flow*1.5);
 at.z+=soft.x*.020*sin(uv.y*21.-flow*1.45+uv.x*30.)+soft.z*.013*sin(from_*52.-flow*1.5+1.6);
 vec2 chest=(uv-vec2(.505,.27))/vec2(.13,.09);
 float breath=sin(flow*1.05+.19*sin(flow*.51));
 at.z+=.0042*breath*exp(-dot(chest,chest));
 at.y+=.0018*breath*exp(-dot(chest,chest));
 return at;
}
vec3 headed(vec3 at,float hold){
 vec3 neck=vec3((${FACE.middle[0]}-.5)*${STATUE.aspect.toFixed(5)},.5-${FACE.neck},.02);
 vec3 c=cos(head*hold),s=sin(head*hold);at-=neck;
 at.xy=vec2(c.z*at.x-s.z*at.y,s.z*at.x+c.z*at.y);
 at.yz=vec2(c.y*at.y-s.y*at.z,s.y*at.y+c.y*at.z);
 at.xz=vec2(c.x*at.x+s.x*at.z,c.x*at.z-s.x*at.x);
 return at+neck;
}`;

const BODY_VERTEX = `#version 300 es
in vec3 spot;uniform mat3 turn;uniform vec4 place;uniform vec3 lens;
out vec2 own;out vec3 at;out float side;flat out float layer;${HEAD}
void main(){
 // Her neck is marked by a depth from 2 up, the hair behind it by one from 4 up.
 own=spot.xy;layer=floor(spot.z*.5);
 at=turn*headed(swayed(vec3((spot.x-.5)*${STATUE.aspect.toFixed(5)},.5-spot.y,(spot.z-2.*layer-.5)*${STATUE.relief}),own),layer==1.?0.:skull(own));side=limb(own);
 at.y+=lens.y;
 float near=lens.x/(lens.x-at.z);
 gl_Position=vec4(place.xy+at.xy*near*place.zw,-at.z*.5,1.);
}`;
const BODY = `#version 300 es
precision highp float;
in vec2 own;in vec3 at;in float side;flat in float layer;out vec4 paint;
uniform sampler2D skin,form,echo,fine;uniform mat3 turn;
uniform vec3 key,star,tint;uniform vec2 fade;
uniform vec4 mood;uniform vec3 speech,owl;
uniform vec2 gaze;uniform float time,energy,swirl,fault,ward,inward,wake,glow,voice,lids,lifted,dots;
const vec3 GOLD=vec3(1.,.8,.46),MARBLE=vec3(.863,.91,.941);
// Where the finer picture of her head lies on her painting.
const vec2 CORNER=vec2(.3515625,0.),SPAN=vec2(.3125,.2083333);
${SKULL}${CLOTH}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
// A square, written out: pow() of a number below zero is not defined, and some graphics chips answer with nothing.
float sq(float x){return x*x;}
// Her owl turns its head: what is painted there goes round a ball, fastest in the middle, and its collar stays.
vec2 owled(vec2 uv){
 float hold=smoothstep(.162,.151,uv.y)*smoothstep(.1150,.1215,uv.y-.0075*smoothstep(.386,.402,uv.x))*smoothstep(.4195,.4120,uv.x);if(hold<=0.)return uv;
 vec2 neck=vec2(${OWL.middle[0]},${OWL.neck}),d=(uv-neck)*vec2(1.,1.5);float a=owl.y*hold;d=vec2(cos(a)*d.x+sin(a)*d.y,cos(a)*d.y-sin(a)*d.x);uv=neck+d/vec2(1.,1.5);
 float side=clamp((uv.x-neck.x)/${OWL.reach},-1.,1.);
 if(abs(side)<1.)uv.x=neck.x+${OWL.reach}*sin(clamp(asin(side)-owl.x*hold*(1.-side*side*side*side),-1.5707,1.5707));return uv;}
void main(){
 // Her neck goes on behind her jaw, and her hair behind her neck, each in the
 // reflection of what shows beside it.
 vec2 uv=own;float hidden=0.;
 if(layer==1.){
  if(uv.y<.1706&&between(uv)<.5)discard;
  float under=jaw(uv.x)+.0012;uv.y=under+abs(uv.y-under);
 }else if(layer>1.5){
  float edge=uv.x<.505?.4636:.5437,past=(uv.x-edge)*sign(.505-edge);if(past>0.){hidden=past/.03;uv.x=2.*edge-uv.x;}
 }
 // Her face, in dots of the finer picture. The jaw comes down with the real
 // loudness of her voice, on light, and her lids come down over her eyes.
 vec2 p=(uv-CORNER)/SPAN*1280.,q=p;
 // Lift the inner brow for concern, the arch for attention. Keep the
 // lashes and the skull anchored while the soft tissue moves.
 float bx=(abs(p.x-622.)-96.)/74.,by=(p.y-554.)/39.;
 q.y+=(24.*mood.y-19.*mood.z+18.*mood.w*max(0.,-bx))*exp(-bx*bx-by*by);
 float x=p.x-626.,u=x/(66.+9.*speech.y-10.*speech.z),arch=pow(max(0.,1.-u*u),.7),seam=806.+3.5*u*u-1.5*cos(u*6.)*step(abs(u),1.);
 float corner=(mood.x-.34)*23.-mood.w*6.;
 float cheek=exp(-sq((abs(x)-62.)/32.)-sq((p.y-806.)/36.));
 q.y+=corner*cheek;
 float open_=layer==1.?0.:min(1.,speech.x*1.65),gap=open_*39.*arch,below=q.y-seam,deep_=(below+gap*.16)/max(gap,1.);
 float jaw=open_*39.*mix(exp(-sq(sq(x/150.))),arch,exp(-max(0.,below-gap)/26.));
 float inside=step(.6,gap)*smoothstep(0.,2.5,min(below+gap*.16,gap*.84-below));
 if(below>0.)q.y-=min(below,jaw*.84*(1.-smoothstep(905.,985.,p.y)));else q.y+=gap*.16*exp(below/14.);
 vec2 near=vec2(x/95.,below/52.);q.x+=clamp(x,-60.,60.)*exp(-dot(near,near))*(.08*open_+.15*speech.z-.10*speech.y);
 float left=step(p.x,626.),flip=left*2.-1.,middle=mix(717.,526.,left),e=((p.x-middle)*flip+40.)/86.*2.-1.;
 float round_=max(0.,1.-pow(abs(e),2.1)),line=609.+7.5*(e+1.),top=line-23.*round_,low=line+9.*round_;
 float shut=clamp(lids,0.,1.),rim_=mix(top,low,shut),here=step(abs(e),1.)*step(uv.y,.12);
 float over=smoothstep(top-7.,top+1.,p.y)*smoothstep(rim_+1.2,rim_-.8,p.y)*smoothstep(.02,.12,shut)*here;
 float eye=round_*step(top,p.y)*step(p.y,low)*here;
 // Move the painted irises with the catchlight, not the eye sockets.
 q-=gaze/SPAN*1280.*eye*(1.-over)*(1.-smoothstep(.60,.95,abs(e)));
 vec2 from=CORNER+q/1280.*SPAN;
 if(layer==0.){vec2 was=from;from=owled(from);if(from.x>.4165&&was.x<.4165&&from!=was)discard;}
 if(layer==0.&&throat(from)>.5)discard;
 vec4 art=texture(skin,from);
 // Her head comes from the finer picture, every line of the painting kept.
 vec2 at_=(from-CORNER)/SPAN;
 float finer=(1.-smoothstep(.160,.185,uv.y))*(1.-(1.-smoothstep(.405,.425,uv.x))*smoothstep(.108,.122,uv.y))*smoothstep(0.,.02,at_.x)*(1.-smoothstep(.98,1.,at_.x));
 float down=clamp((p.y-top)/max(8.,rim_-top),0.,1.);
 vec3 close=texture(fine,at_).rgb;
 close=mix(close,textureLod(fine,vec2(middle+e*26.*flip,mix(578.,586.,down))/1280.,3.2).rgb*(.80+.20*sin(down*3.1416)-.16*down*down),over);
 close*=1.-.70*smoothstep(3.6,.4,abs(p.y-rim_+.6))*smoothstep(1.,.85,abs(e))*smoothstep(.02,.15,shut)*here;
 art.rgb=mix(art.rgb,close,finer);
 if(art.a<.02)discard;
 vec3 shape=texture(form,uv).rgb;
 vec3 n=vec3(shape.rg*2.-1.,0.);
 n.z=sqrt(max(.04,1.-dot(n,n)));
 // The folds catch the light as they move. A lifted arm lets go of the gown.
 float hang=cloth(uv);n.x+=hang*(.34*cos(uv.x*17.+uv.y*9.-time*1.3)+.20*cos(uv.x*31.-uv.y*7.+time*1.7));
 vec3 soft=silk(uv)*breeze(time);float from_=distance(uv*vec2(.667,1.),vec2(.293,.207));
 n.x+=soft.x*.55*cos(uv.y*21.-time*1.45+uv.x*30.)+soft.y*.3*cos(uv.y*15.-time*1.45+2.)+soft.z*.30*cos(from_*52.-time*1.5);n.y+=soft.z*.22*sin(from_*52.-time*1.5);
 if(abs(side)>.02&&abs(side)<.98&&uv.y>.38&&lifted>.12)discard;
 n=normalize(turn*n);
 float metal=smoothstep(.10,.34,art.r-art.b)*(1.-smoothstep(1.4,.9,length((uv-${at2(FACE.mouth)})/vec2(.017,.011))));
 // Her belt is pale gold on a pale ground: too pale for that measure, and at the
 // size a PC shows her it came out silver. Within the belt all that is warmer than her gown is gold.
 vec2 girdle=uv-${at2(BELT.middle)};girdle.y-=${BELT.bow.toFixed(1)}*girdle.x*girdle.x;girdle/=${at2(BELT.reach)};
 metal=max(metal,(1.-smoothstep(.8,1.,abs(girdle.x)))*(1.-smoothstep(.75,1.,abs(girdle.y)))*smoothstep(-.20,0.,art.r-art.b));
 // The painting already holds soft light. Shade around it, never over it.
 vec3 color=art.rgb*(.26+.18*(n.y*.5+.5)+.70*max(dot(n,key),0.));
 vec3 half_=normalize(key+vec3(0.,0.,1.));
 float shine=pow(max(dot(n,half_),0.),mix(46.,18.,metal));
 color+=mix(MARBLE*.22,GOLD*.62,metal)*shine;
 // Lit from below by the star in front of her.
 vec3 toStar=star-at;float far=length(toStar);
 float lit=max(dot(n,toStar/far),0.)/(1.+far*far*34.);
 color+=(art.rgb*.8+.12)*mix(tint,MARBLE,.25)*lit*glow;
 float rim=pow(1.-n.z,2.4);
 color+=mix(tint,MARBLE,.3)*rim*(.16+.34*energy);
 // All of her is light: the painting only says how bright and which colour.
 // Her crown and jewels are golden light, the rest takes the colour of her
 // state. Edges glow, and what faces you is clear enough to see through.
 vec2 facing=(uv-${at2(FACE.middle)})/${at2(FACE.reach)};
 float face=(1.-smoothstep(.78,1.12,length(facing)))*(1.-metal);
 // Her hair is clearer than the rest, with light running down its waves.
 float hair=(1.-smoothstep(.138,.160,uv.y))*(1.-face)*(1.-metal)*step(.425,uv.x);
 float shade=dot(color,vec3(.3,.5,.2))*(1.+.40*face-.30*hair);
 // She herself is always the same blue light. What she is doing colours the
 // light around her and running through her, and only touches her own.
 vec3 own=mix(vec3(.38,.90,1.),tint,.14);
 // A deep clear blue, and on it lines of light: every fold and thread that the
 // painting shows brighter than what is around it, and her outline.
 vec3 greyB=vec3(.3,.55,.15);
 float lumB=dot(art.rgb,greyB),wideB=max(1.,length(fwidth(from))*1024.);
 vec4 around=textureLod(skin,from,log2(wideB)+2.8);
 float crest=clamp((lumB-dot(around.rgb,greyB))*7.,0.,1.)*(1.-finer),brink=(1.-smoothstep(.5,.97,around.a))*(1.-finer);
 float v=smoothstep(.16,1.04,shade);v=mix(v,v*v*(3.-2.*v),.8);v=mix(v,max(v,.72),metal);
 vec3 deep=mix(vec3(.008,.050,.17),vec3(.09,.045,.012),metal);
 vec3 mid=mix(mix(vec3(.045,.38,.86),own,.22),GOLD*vec3(1.,.82,.5),metal);
 vec3 high=mix(mix(own,vec3(.88,.98,1.),.8),vec3(1.,.95,.78),metal);
 vec3 lightly=mix(deep,mid,smoothstep(0.,.70,v));
 lightly=mix(lightly,high,smoothstep(.62,1.,v)*mix(.7,.9,max(face,metal)));
 lightly+=mix(mix(own,vec3(.92,1.,1.),.55),vec3(1.,.86,.50),metal)*(crest*mix(.50-.20*clamp(soft.z+soft.x,0.,1.),.9,metal)+brink*.42);
 // Light runs down her folds from the brooch, as it runs over silk that moves.
 float sheen=pow(.5+.5*sin(from_*52.-time*1.5+uv.x*6.),5.)*(soft.z+.8*soft.x+.6*soft.y)*(1.-metal);
 lightly+=mix(own,vec3(.85,.98,1.),.45)*sheen*(.06+.14*smoothstep(.2,.8,v)+1.15*crest);
 // A fine weave of scan lines, and one slow bright band that climbs her.
 // Fine lines of the projection, three screen dots apart at any size, and one slow bright band that climbs her.
 float lines=.5+.5*sin(gl_FragCoord.y/dots*2.0944-time*1.3);
 float weave=1.-.10*lines,band=pow(.5+.5*cos((uv.y+time*.075)*6.2832),60.);
 lightly=lightly*weave*(1.+.55*band)+mix(own,GOLD,metal)*(rim*(.55+.35*energy)+band*.05);
 lightly+=hair*mix(own,vec3(.8,.97,1.),.4)*(shape.b*.7+.25*shade)*pow(.5+.5*sin(length(facing)*9.-time*1.6+facing.x*2.),3.);
 // Her head is the same hologram as her gown (owner, 2026-12-22): one blue
 // light, clear where the painting is dark, with lines of light that hold her
 // features, her edges and the waves of her hair. Its seams are threads of gold.
 vec3 grey=vec3(.3,.55,.15);
 float lum=dot(art.rgb,grey),mine=finer*smoothstep(.02,.10,lum);
 float gilt=smoothstep(.15,.33,art.r-art.b)*smoothstep(.9,1.4,length((uv-${at2(FACE.mouth)})/vec2(.019,.013)));
 float tone=lum*(.70+.42*max(dot(n,key),0.));tone=mix(tone,tone*tone*1.45,.62)*.95;
 // A line is where the painting is brighter than what is around it. Seen from
 // afar the lines are softer, and at her neck they fade into her body.
 float wide=max(1.2,length(fwidth(at_))*float(textureSize(fine,0).x)*.8);
 float line_=clamp((lum-dot(textureLod(fine,at_,log2(wide)+3.2).rgb,grey))*5./(1.+.12*(wide-1.2)),-1.,1.);
 float hold=1.-smoothstep(.128,.176,uv.y),ridge=max(0.,line_)*mix(.25,1.,hold);
 // Her skin is a thin blue glow over what is behind her.
 vec3 lamp=mix(vec3(.006,.035,.085),mix(own,vec3(.05,.42,.78),.6)*.75,smoothstep(.02,.42,tone));
 lamp=mix(lamp,mix(own,vec3(.90,.99,1.),.82),smoothstep(.42,1.08,tone));
 lamp=mix(lamp,mix(vec3(.16,.07,.015),vec3(1.,.76,.34),smoothstep(.12,.95,lum)),gilt*.92);
 lamp+=mix(own,vec3(1.),.2)*smoothstep(.10,.34,art.b-art.r)*lum*.28*(1.-smoothstep(.96,1.22,length(facing)));
 lamp+=mix(own,MARBLE,.4)*rim*.34*(1.-gilt);
 lamp+=mix(mix(own,vec3(.85,.98,1.),.45),vec3(1.,.80,.42),gilt)*(ridge*.42+rim*.60*mix(.45,1.,hold));
 vec3 skinny=mix(vec3(.015,.13,.36),mix(own*vec3(.74,.90,1.06),vec3(.84,.96,1.),smoothstep(.45,1.,tone)*.85),smoothstep(.05,.75,tone));
 lamp=mix(lamp,skinny,.80*(1.-gilt)*(1.-ridge));
 float solid=clamp(.17+.70*smoothstep(.12,.95,tone)+ridge*.55+rim*.55+gilt*.30+max(0.,-line_)*.30*face,0.,1.);
 // Scan lines, left out where they would be finer than the screen.
 lightly=mix(lightly,lamp*(1.-.09*lines)*(1.+.9*band),mine);
 // Moonlit marble above the projection. Let the painting's gold veins,
 // eye contrast and lips survive even at narrow desktop widths.
 float marble=mine*(1.-smoothstep(.135,.178,uv.y));
 vec3 stone=pow(max(art.rgb,vec3(.0)),vec3(1.26))*vec3(.99,1.04,1.10);
 stone*=.86+.22*max(0.,dot(key,n));
 stone+=vec3(.28,.64,.95)*(ridge*.18+rim*.24);
 vec3 amber=mix(vec3(.26,.10,.025),vec3(1.,.86,.51),smoothstep(.20,.85,lum));
 stone=mix(stone,amber,gilt*.87);
 lightly=mix(lightly,stone,marble*(.72+.12*face));
 solid=max(solid,marble*.93);
 color=lightly;
 // GLINT-1: a gleam walks round the points of her crown, then along her belt, as light does on gold that moves.
 vec2 about=(uv-vec2(.5035,.088))*vec2(.667,1.);float turnOf=mod(time*.52,9.)-3.2;
 float gleam=exp(-sq((atan(about.x,-about.y)-turnOf)*5.))*step(uv.y,.135)+exp(-sq((uv.x-.43-(turnOf-2.6)*.07)*42.))*step(.33,uv.y)*step(uv.y,.38);
 color+=vec3(1.,.93,.74)*gleam*max(metal,gilt*mine)*(.18+1.05*smoothstep(.25,.9,lumB));
 float whole=mix(max(max(metal*.6,face*.66),min(.92,smoothstep(.25,.95,shade)*.42+rim*.8+crest*.6+brink*.6+metal*.5)),solid,mine);
 // Its eyes are lit like hers, and its lids come down from above.
 vec2 ol=(from-${at2(OWL.eyes[0])})/vec2(.0056,.0039),ow=(from-${at2(OWL.eyes[1])})/vec2(.0056,.0039);
 float pupil=min(dot(ol,ol),dot(ow,ow)),lid=mix(-1.5,1.5,owl.z),uncovered=smoothstep(lid-.25,lid+.25,dot(ol,ol)<dot(ow,ow)?ol.y:ow.y)*(1.-step(.99,owl.z));
 float owlish=uncovered*(1.-fault*.7)*step(from.x,.41)*step(.13,from.y)*step(from.y,.157);
 whole=max(whole,owlish*exp(-pupil*.7));
 // Light in the threads of the marble.
 float reach=distance((uv-vec2(${STATUE.heart}))*vec2(${STATUE.aspect.toFixed(5)},1.),vec2(0.));
 float rest=pow(.5+.5*cos(reach*21.-time*1.15),10.)*.34;
 float moment=reach/.72;
 float heard=texture(echo,vec2(mix(moment,1.-moment,inward),.5)).r;
 // Soft on both sides, and faint on her face, so no line crosses it.
 float wave=fract(uv.y*1.7+time*.42+.06*sin(uv.x*19.)),climb=pow(wave,7.)*smoothstep(1.,.86,wave)*1.6*swirl*(1.-.6*mine);
 float charge=.10+rest*(1.-.6*swirl)+energy*.26+heard*heard*mix(1.5,.7,metal)+climb*1.25+ward*(.25+.25*sin(time*2.2-reach*16.));
 color+=mix(mix(tint,MARBLE,.25),GOLD,metal*.85)*shape.b*charge*(1.-fault);
 color+=art.rgb*heard*heard*.2;
 // Her eyes are lit, and look where she is looking.
 vec2 l=(uv-${at2(FACE.eyes[0])}-gaze)/vec2(.0050,.0034),r=(uv-${at2(FACE.eyes[1])}-gaze)/vec2(.0050,.0034);
 float iris=min(dot(l,l),dot(r,r)),seeing=smoothstep(.05,.45,eye)*(1.-over)*(1.-fault*.7);
 float small=smoothstep(.0005,.0016,fwidth(uv.y));
 float glint=min(dot(l+vec2(.20,.22),l+vec2(.20,.22)),dot(r+vec2(.20,.22),r+vec2(.20,.22)));
 color+=seeing*(vec3(.18,.81,1.)*(exp(-iris*1.6)*(.24+.35*energy)+exp(-iris*.7)*.25*small));
 color=mix(color,vec3(.01,.05,.11),seeing*.76*(1.-smoothstep(.04,.17,iris)));
 color+=vec3(.94,1.,1.)*seeing*exp(-glint*32.);
 color+=(1.-fault)*(1.-lids)*tint*.05*exp(-iris*.10)*face;
 color=mix(color,vec3(.006,.035,.075)+tint*.10*voice+mix(tint,vec3(1.),.45)*.34*smoothstep(.02,.12,deep_)*smoothstep(.44,.24,deep_)*smoothstep(1.,.5,abs(u)),inside);
 float lidded=(1.-uncovered)*smoothstep(1.7,1.1,pupil)*step(from.x,.41)*step(.13,from.y)*step(from.y,.157);
 vec2 oe=dot(ol,ol)<dot(ow,ow)?ol:ow;color=mix(color,mix(vec3(.20,.56,.92),vec3(.01,.05,.14),smoothstep(.30,.08,abs(oe.y-.62+.30*oe.x*oe.x))),lidded);
 color=mix(color,vec3(.01,.05,.11),owlish*(1.-smoothstep(.02,.16,pupil))*.85);
 color+=owlish*vec3(.20,.84,1.)*(exp(-sq(pupil-.42)*7.)*(.55+.5*energy)+exp(-pupil*.55)*.30);
 // Trouble dims her. It never turns her to stone.
 color=mix(color,vec3(dot(color,vec3(.3,.55,.15)))*vec3(.36,.70,.95),fault*.8);
 // She wakes from the heart outward: the threads first, then the marble.
 float front=wake*1.25;
 float awake=smoothstep(reach-.02,reach+.30,front);
 float edge=smoothstep(.16,0.,abs(front-reach-.03))*step(wake,.999);
 color=color*awake+mix(tint,MARBLE,.4)*(shape.b*1.6+.10)*edge;
 float body=max(awake,edge*(.15+shape.b))*mix(mix(mix(.30,.12,hair),.04,mine),1.,whole*(1.-.35*hair*(1.-mine)));
 // Below the star she dissolves into light.
 float grain=hash(floor(uv*vec2(1024.,1536.)));
 float gone=smoothstep(fade.x,fade.y,uv.y+(grain-.5)*.05);
 color+=tint*shape.b*gone*.5;
 float a=art.a*body*(1.-gone);
 if(a<.004)discard;
 a*=1.-smoothstep(.1,.75,hidden);
 paint=vec4(color*a,a);
}`;
// The stars. `home` is a star's place in her, `hue` its colour, `luck` four
// fixed random numbers that give each one its own size, drift and path.
const STAR_VERTEX = `#version 300 es
in vec4 home;in vec3 hue;in vec4 luck;
uniform mat3 turn;uniform vec4 place;uniform vec3 lens,tint,goal;uniform vec2 fade;uniform sampler2D echo,line;uniform vec4 ribbon;
uniform float time,size,energy,swirl,fault,inward,form,errand,power,answer;
out vec3 color;${HEAD}
void main(){
 vec2 uv=home.xy;
 vec3 at=vec3((uv.x-.5)*${STATUE.aspect.toFixed(5)},.5-uv.y,(home.z-.5)*${STATUE.relief});
 float reach=distance((uv-vec2(${STATUE.heart}))*vec2(${STATUE.aspect.toFixed(5)},1.),vec2(0.));
 float moment=reach/.72,heard=texture(echo,vec2(mix(moment,1.-moment,inward),.5)).r;
 float phase=luck.x*6.2832;
 // Each star breathes about its place; sound pushes it out from her.
 vec3 away=normalize(vec3(at.xy*vec2(1.,.25),.12+at.z));
 at+=vec3(sin(time*.7+phase),cos(time*.6+phase*1.7),sin(time*.5+phase*2.3))*.0016;
 at+=away*(heard*heard*(.010+.035*luck.y*luck.y));
 // Loose stars stream off her gown and sleeves and rise.
 float loose=step(.94,luck.z)*smoothstep(.24,.5,uv.y);
 float life=fract(luck.w+time*(.05+.05*luck.y)*(1.+1.4*swirl));
 float turning=phase+time*.25+life*(2.+3.*swirl);
 at+=loose*life*vec3(sin(turning)*.16+away.x*.10,.20*life-.02,cos(turning)*.16);
 float shown=mix(1.,sin(life*3.1416),loose);
 // Thinking draws a tide of light upward through her.
 float tide=pow(fract(uv.y*1.7+time*.42+.06*sin(uv.x*19.)),7.)*swirl;
 // Her hair: long strands of stars that wave down behind her shoulders.
 float strand=floor(luck.z*64.),hair=step(fract(luck.y*31.7+luck.x*7.3),.09)*(1.-step(luck.y,.05)),down=fract(luck.w+time*.018*(1.+swirl));
 float side=mod(strand,2.)*2.-1.,which=fract(strand*.618);
 // From the parting, over the waves at her temple, then loose past her shoulder.
 float over=smoothstep(0.,.34,down),fall=max(0.,down-.26)/.74;
 vec3 lock=vec3(.0033+side*(.008+(.038+.014*which)*sin(over*1.5708)),.5-.058-.012*which-(.050+.020*which)*over*over,mix(.062,.004-.04*which,over));
 lock.x+=side*(.042+.062*which)*pow(fall,.7)+sin(down*11.-time*(.8+.3*which)+strand*.35)*.012*sqrt(down)*(1.+.8*energy);
 lock.y-=(.12+.17*which)*fall-.010*sin(time*.4+strand)*fall;
 lock.z-=.05*fall;lock+=(vec3(luck.x,fract(luck.x*17.),fract(luck.x*41.))-.5)*vec3(.0024,.0024,.006);
 at=mix(headed(swayed(at,uv),skull(uv)*(1.-throat(uv))),headed(lock,1.-smoothstep(.138,.182,mix(.09,.17,down))),hair);
 at=turn*at;at.y+=lens.y;
 // Some of her goes to what she is using, and comes back.
 float sent=step(luck.y,.05)*errand,trip=fract(luck.w*7.+time*(.28+.2*luck.z)),path=.5-.5*cos(trip*6.2832);
 vec3 bend=vec3(goal.y,-goal.x,.3)*.22*(luck.x-.5)*sin(path*3.1416);
 at=mix(at,goal+vec3(sin(phase),cos(phase),0.)*.02,path*sent)+bend*sent;
 // An answer with a line in it is drawn by her own stars, left to right, with
 // a little of their light falling below it.
 float along=fract(luck.w*5.3+luck.x),told=step(.9,fract(luck.y*13.7+luck.z))*(1.-sent);
 float drawn=clamp((answer*1.7-along)/.7,0.,1.)*told;drawn=drawn*drawn*(3.-2.*drawn);
 float high=texture(line,vec2(along,.5)).r,under=step(.45,luck.z)*pow(luck.x,3.)*high;
 vec3 there=vec3(ribbon.x+along*ribbon.z,ribbon.y-(1.-high+under)*ribbon.w+.0022*sin(time*1.3+phase*5.),0.);
 at=mix(at,there,drawn)+vec3(0.,.16*(luck.x-.3),.25)*sin(drawn*3.1416);
 shown=mix(shown,1.-.8*under/max(high,.01)*step(.001,under),drawn);
 // Before she forms, her stars are scattered through the sky.
 float late=clamp((form*1.6-reach*.5-luck.x*.35)/.75,0.,1.);late=late*late*(3.-2.*late);
 float wind=phase+(1.-late)*(2.4+luck.y*2.);
 vec3 far=vec3(cos(wind)*(.35+1.1*luck.z),(luck.w-.42)*1.3+.12*sin(wind*2.),sin(wind)*.55);
 at=mix(far,at,late);
 float near=lens.x/(lens.x-at.z);
 gl_Position=vec4(place.xy+at.xy*near*place.zw,-at.z*.5-.004,1.);
 float twinkle=.62+.38*sin(time*(1.1+2.6*luck.z)+phase*3.);
 shown=mix(shown,smoothstep(.34,.60,down)*(1.-smoothstep(.62,1.,down))*.7,hair*(1.-drawn));
 float gone=(1.-hair)*smoothstep(fade.x-.05,fade.y-.01,uv.y)*late*(1.-sent*path)*(1.-drawn);
 float bright=home.w*twinkle*(1.+1.1*energy+1.6*heard*heard+2.4*tide+3.*sent*path+1.6*drawn)*(1.-gone)*shown;
 bright*=mix(1.,.45,fault)*mix(.9,1.,late)*(1.-.75*(1.-form)*step(.35,luck.y)*step(form,.02));
 // Stars fill her hair and crown. Fewer lie over her features, so she reads clearly.
 vec2 face=(uv-vec2(.503,.098))/.040;
 float still=(1.-hair)*(1.-drawn)*(1.-sent*path);
 bright*=1.-.50*still*(1.-smoothstep(.7,1.35,length(face)));
 bright*=1.+.35*still*(1.-smoothstep(.135,.165,uv.y))*step(.43,uv.x);
 bright*=1.-.85*still*(1.-smoothstep(.8,1.25,length((uv-vec2(.3775,.1430))/vec2(.042,.0185))));
 vec3 own=mix(hue,mix(vec3(.30,.80,1.),vec3(1.,.83,.52),step(.82,which)),hair);
 color=mix(own,tint*(.4+.6*max(hue.g,hue.b)),.28+.5*max(sent*path,drawn))*bright*power;
 color=mix(color,vec3(dot(color,vec3(.34)))*vec3(.62,.74,.84),fault*.8);
 float spark=step(.955,fract(luck.x*7.13+luck.z*3.7));
 color*=mix(.62,2.1,spark*(.55+.45*twinkle));
 gl_PointSize=size*mix(1.,.62,step(uv.y,.150)*(1.-drawn))*(.62+.9*spark+2.*pow(luck.y,9.)+.25*heard+.7*sent*path+.5*(1.-late)+.25*drawn)*near;
}`;
const STAR = `#version 300 es
precision mediump float;in vec3 color;out vec4 paint;
void main(){float d=length(gl_PointCoord-.5)*2.;
 // Light laid over light never clips: each star covers as much as it shines.
 vec3 light=min(vec3(1.),color*max(0.,exp(-d*d*4.5)-.011));
 paint=vec4(light,max(light.r,max(light.g,light.b)));}`;

// The light she is projected in, behind her: rays from her crown that swell
// with sound, and a beam rising from below. `here` is in her own heights.
const SHEET = `#version 300 es
in vec2 corner;out vec2 uv;void main(){uv=corner*.5+.5;gl_Position=vec4(corner,0.,1.);}`;
const AIR = `#version 300 es
precision highp float;in vec2 uv;out vec4 paint;
uniform vec4 place;uniform vec3 tint;uniform float time,energy,fault,wake,low,reach,swirl,inward,ward,voice,closeup;
float hash(float n){return fract(sin(n)*43758.5453);}
float noise(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(hash(i),hash(i+1.),f);}
// A square, written out: pow() of a number below zero is not defined, and some graphics chips answer with nothing.
float sq(float x){return x*x;}
void main(){
 vec2 here=(uv*2.-1.-place.xy)/place.zw,crown=here-vec2(.003,.41);
 float r=length(crown),a=atan(crown.x,crown.y)/6.2832*40.+20.;
 // Wrapped at the seam behind her neck, where nothing shows.
 float rays=noise(a+time*.35)*noise(a*2.3-time*.5)*1.9;
 float halo=exp(-r*9.)*.34+exp(-r*5.2)*(.16+.55*rays*rays)*(.34+.9*energy);halo*=smoothstep(.035,.11,r);
 // reach is how far the plate under her goes to each side; the light from it keeps that measure.
 float span=reach/.318,up=here.y-low,wide=(.13+.16*max(0.,.55-up))*span,beam=exp(-sq(here.x/wide)*1.6)*smoothstep(-.02,.10,up)*exp(-max(up,0.)*2.4);
 beam*=.10+.16*noise(here.x/span*46.+time*.25)*noise(here.x/span*17.-time*.18+4.);
 vec2 floor_=vec2(here.x,(here.y-low-.02)*4.6)/span;float d=length(floor_);
 float rings=0.;for(int i=0;i<3;i++){float out_=fract(time*.11+float(i)/3.);rings+=exp(-sq((d-.05-out_*.36)*95.))*(1.-out_)*smoothstep(0.,.12,out_);}
 float edge=smoothstep(1.,.72,abs(uv.x*2.-1.))*smoothstep(1.,.9,uv.y);
 // The night is deeper right behind her: she is light on dark, and nothing of the temple shows through her.
 // It ends softly before the sides of her place, so that no dark band stands beside her.
 float side=uv.x*2.-1.,veil=min(pow(max(0.,1.-side*side),1.5),exp(-sq(here.x/.43)))*exp(-sq((here.y-.02)/.66))*.74*wake*smoothstep(1.,.9,uv.y);
 // The plate she is projected from: one thin bright ring on the ground, a fainter one inside it, a pool of light.
 float plate=exp(-sq((d-.318)*58.))*.62+exp(-sq((d-.236)*84.))*.16+exp(-d*d*9.)*.20;
 vec3 light=(mix(tint,vec3(1.,.86,.6),.18)*halo+tint*beam+tint*rings*(.30+.5*energy)+mix(tint,vec3(.82,.97,1.),.4)*plate*(.75+.5*energy))*wake*edge*(1.-.75*fault);
 // An astrolabe behind the crown. Its axis precesses slowly. Fine ticks
 // use screen-space widths so they do not strobe at reduced resolution.
 if(closeup>0.){
  vec2 dial=crown*vec2(1.+.035*sin(time*.34),1.);
  float rho=length(dial),theta=atan(dial.y,dial.x+1e-6);
  float px=max(fwidth(rho),.00045);
  float track=.123+.002*inward*sin(time*2.);
  float ticks=.5+.5*cos(72.*theta);
  float divs=pow(ticks,6.)*(1.-smoothstep(.002,.006,abs(rho-track)));
  float orbit=theta-time*.18;
  float search=pow(.5+.5*cos(theta+time*1.45),12.)*swirl;
  float shield=ward*exp(-sq((rho* cos(mod(theta+.392699,.785398)-.392699)-.128)/px));
  float jewel=exp(-sq((rho-track)/(.0018+px)))*pow(.5+.5*cos(3.*orbit),180.);
  float rail=exp(-sq((rho-track+.006)/px))*.27+exp(-sq((rho-track-.008)/px))*.16;
  vec3 gold=vec3(1.,.69,.29),ice=vec3(.37,.87,1.);
  vec3 dialLight=mix(gold,ice,inward)*(divs*.38+rail+jewel*(.82+energy));
  dialLight+=ice*exp(-sq((rho-.137)/(.002+px)))*(.05+voice*.48+swirl*.13);
  dialLight+=gold*(rail*search*3.+shield*.57);
  light=light*(1.-.40*closeup)+dialLight*edge*wake*(1.-fault)*(.84+.32*ward)*closeup;
 }
 light=min(light,vec3(1.));paint=vec4(light,max(max(light.r,max(light.g,light.b))*.6,veil));
}`;
// Bright light spills: her picture is shrunk, blurred twice and laid back over.
const BLUR = `#version 300 es
precision mediump float;in vec2 uv;out vec4 paint;uniform sampler2D from;uniform vec2 step_;uniform float keep;
void main(){vec3 sum=vec3(0.);float all=0.;
 for(int i=-4;i<=4;i++){float w=exp(-float(i*i)*.16);vec3 c=texture(from,uv+step_*float(i)).rgb;float top=max(c.r,max(c.g,c.b));sum+=c*w*mix(smoothstep(.42,1.,top),1.,keep);all+=w;}
 paint=vec4(sum/all,1.);}`;
const SPILL = `#version 300 es
precision mediump float;in vec2 uv;out vec4 paint;uniform sampler2D near_,wide;uniform float amount;
void main(){vec3 c=(texture(near_,uv).rgb*.75+texture(wide,uv).rgb*1.15)*amount;c=min(c,vec3(1.));paint=vec4(c,max(c.r,max(c.g,c.b)));}`;

/** The glow. Returns null when the device refuses it, and she is drawn without. */
function createSpill(gl, sheet, blur, lay) {
  const rooms = [4, 4, 16, 16].map(share => ({ share, frame: gl.createFramebuffer(), picture: gl.createTexture(), width: 0, height: 0 }));
  const fit = (w, h) => {
    if (rooms[0].full === w * 65536 + h) return;
    rooms[0].full = w * 65536 + h;
    gl.activeTexture(gl.TEXTURE4);
    for (const room of rooms) {
      room.width = Math.max(1, Math.ceil(w / room.share)); room.height = Math.max(1, Math.ceil(h / room.share));
      gl.bindTexture(gl.TEXTURE_2D, room.picture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, room.width, room.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
      gl.bindFramebuffer(gl.FRAMEBUFFER, room.frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, room.picture, 0);
    }
  };
  const shrink = (from, fw, fh, room) => {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, from);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, room.frame);
    gl.blitFramebuffer(0, 0, fw, fh, 0, 0, room.width, room.height, gl.COLOR_BUFFER_BIT, gl.LINEAR);
  };
  const pass = (from, to, x, y, keep) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame);
    gl.viewport(0, 0, to.width, to.height);
    gl.bindTexture(gl.TEXTURE_2D, from.picture);
    gl.uniform2f(blur.at("step_"), x / from.width, y / from.height);
    gl.uniform1f(blur.at("keep"), keep);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  return (w, h, amount) => {
    const [near, spare, wide, other] = rooms;
    fit(w, h);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(sheet);
    gl.useProgram(blur.program);
    gl.uniform1i(blur.at("from"), 4);
    gl.activeTexture(gl.TEXTURE4);
    shrink(null, w, h, near);
    pass(near, spare, 1, 0, 0); pass(spare, near, 0, 1, 1);
    shrink(near.frame, near.width, near.height, wide);
    pass(wide, other, 1.3, 0, 1); pass(other, wide, 0, 1.3, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.enable(gl.BLEND);
    // Screened on, so light never burns her face out.
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(lay.program);
    gl.bindTexture(gl.TEXTURE_2D, near.picture);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, wide.picture);
    gl.uniform1i(lay.at("near_"), 4); gl.uniform1i(lay.at("wide"), 5);
    gl.uniform1f(lay.at("amount"), amount);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };
}

function build(gl, vertex, fragment) {
  const program = kindle(gl, vertex, fragment, "corner");   // one sheet serves every full-canvas pass
  const slots = new Map();
  return { program, at: name => {
    if (!slots.has(name)) slots.set(name, gl.getUniformLocation(program, name));
    return slots.get(name);
  } };
}

const loadPicture = source => new Promise((resolve, reject) => {
  const picture = new Image();
  picture.onload = () => resolve(picture);
  picture.onerror = () => reject(new Error("Her relief could not be read"));
  picture.src = source;
});

// Read a picture's bytes at a small size, to shape the mesh with.
function readPixels(picture, width, height) {
  const page = document.createElement("canvas");
  page.width = width; page.height = height;
  const pen = page.getContext("2d", { willReadFrequently: true });
  pen.drawImage(picture, 0, 0, width, height);
  return pen.getImageData(0, 0, width, height).data;
}

/**
 * The mesh: a grid pushed forward by her depth, without the empty cells. After
 * it come two small grids of their own: the hair that goes on behind her neck,
 * and her neck, which reaches up behind her jaw. `neck` is where its corners
 * start in `cells`, and how many there are. She is see-through, so drawRelief
 * settles the place of her neck first: no hair shows through it, and none of
 * it through her jaw.
 */
export function reliefMesh(depth, alpha, columns, rows) {
  const spots = [], cells = [];
  for (let y = 0, i = 0; y < rows; y++) for (let x = 0; x < columns; x++, i++)
    spots.push(x / (columns - 1), y / (rows - 1), depth[i * 4] / 255);
  for (let y = 0; y < rows - 1; y++) for (let x = 0; x < columns - 1; x++) {
    const a = y * columns + x, corners = [a, a + 1, a + columns, a + columns + 1];
    // A neighbour's edge can cross into an empty cell, so look one step wider.
    const near = [a - 1, a + 2, a - columns, a + 2 * columns, ...corners];
    if (near.some(at => alpha[at * 4 + 3] > 0)) cells.push(a, a + columns, a + 1, a + 1, a + columns, a + columns + 1);
  }
  const patch = ([left, top, right, foot], wide, high, deep) => {
    const first = spots.length / 3;
    for (let y = 0; y <= high; y++) for (let x = 0; x <= wide; x++) {
      const u = left + (right - left) * x / wide, v = top + (foot - top) * y / high, a = first + y * (wide + 1) + x;
      spots.push(u, v, deep(u, v));
      if (x < wide && y < high) cells.push(a, a + wide + 1, a + 1, a + 1, a + wide + 1, a + wide + 2);
    }
  };
  for (const [left, right] of [[.4606, .4936], [.5137, .5467]]) patch([left, .141, right, .168], 2, 4, () => 4 + NAPE);
  const first = cells.length;
  // Her neck's own depth, smoothly between the dots, and a hair further back, so that where the two meet no line shows.
  patch(NECK, 34, 28, (u, v) => {
    const x = Math.min(columns - 1.001, u * (columns - 1)), y = Math.min(rows - 1.001, v * (rows - 1)), i = Math.floor(y) * columns + Math.floor(x), [a, b] = [x % 1, y % 1], g = at => depth[at * 4 + 1] ?? 0;
    return 2 - .006 + ((g(i) * (1 - a) + g(i + 1) * a) * (1 - b) + (g(i + columns) * (1 - a) + g(i + columns + 1) * a) * b) / 255;
  });
  return { spots: new Float32Array(spots), cells: new Uint16Array(cells), neck: [first, cells.length - first] };
}

/** How far down her painting the ground is: where she has faded away, into the plate of light she is projected from. */
export const groundOf = fade => fade[0] + (fade[1] - fade[0]) * .92;

/** Draws that mesh, with its arrays and the program already in place. */
function drawRelief(gl, { cells, neck: [first, count] }) {
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
  gl.colorMask(false, false, false, false); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, first * 2);
  gl.colorMask(true, true, true, true); gl.drawElements(gl.TRIANGLES, cells.length, gl.UNSIGNED_SHORT, 0);
  gl.depthFunc(gl.LESS);
}

/**
 * Choose where her stars go: thick along the threads, folds and edges of the
 * painting, thin in between, with a faint back half so she has depth. Reads
 * three pictures of one size; the same pictures always give the same stars.
 */
export function gatherStars({ skin, form, relief, width, height }, count) {
  const home = new Float32Array(count * 4), hue = new Float32Array(count * 3), luck = new Float32Array(count * 4);
  let seed = 20261222;
  const next = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  for (let made = 0, tries = 0; made < count && tries < count * 60; tries++) {
    const u = next(), v = next(), i = (Math.floor(v * height) * width + Math.floor(u * width)) * 4;
    if (skin[i + 3] < 128) continue;
    const thread = form[i + 2] / 255, slope = Math.hypot(form[i] - 128, form[i + 1] - 128) / 128;
    const light = (skin[i] + skin[i + 1] + skin[i + 2]) / 765;
    // Her face is drawn in finer stars, close together where the light falls.
    const face = Math.hypot((u - FACE.middle[0]) / FACE.reach[0], (v - FACE.middle[1]) / FACE.reach[1]) < 1;
    if (next() > (face ? .10 + .55 * light * light + .5 * thread : v < .16 ? .12 + .75 * thread + .55 * slope * slope + .25 * light : .07 + .75 * thread + .30 * slope * slope + .12 * light)) continue;
    const back = next() < .16, depth = relief[relief[i + 2] > 127 ? i + 1 : i] / 255;
    home.set([u, v, back ? .5 - depth * .8 : depth + (next() - .4) * .05, (back ? .28 : .42 + .75 * thread) * (face ? .25 + .5 * light : 1)], made * 4);
    const top = Math.max(skin[i], skin[i + 1], skin[i + 2], 1);
    hue.set([skin[i] / top, skin[i + 1] / top, skin[i + 2] / top], made * 3);
    luck.set([next(), next(), next(), next()], made * 4);
    made++;
  }
  return { home, hue, luck };
}

/**
 * Bring her to life on `canvas`. Resolves to null when the device cannot, and
 * the caller keeps showing the painting.
 */
export async function createStatue(canvas, painting, { stars = 64000, detail = 1 } = {}) {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" });
  if (!gl) return null;
  let body, dust, air, blur, lay, sheet, spill, mesh, lost = false;
  canvas.addEventListener("webglcontextlost", () => { lost = true; });
  try {
    body = build(gl, BODY_VERTEX, BODY);
    dust = build(gl, STAR_VERTEX, STAR);
    air = build(gl, SHEET, AIR);
    blur = build(gl, SHEET, BLUR);
    lay = build(gl, SHEET, SPILL);
    const [form, relief, fine] = await Promise.all(["surface", "relief", "face"].map(name => loadPicture(`./assets/goddess/athena-${name}.webp`)));
    await painting.decode();
    await burning(gl, [body, dust, air].map(kit => kit.program));
    const columns = Math.round(160 * detail), rows = Math.round(240 * detail);
    mesh = reliefMesh(readPixels(relief, columns, rows), readPixels(painting, columns, rows), columns, rows);
    const fill = (kit, parts) => {
      kit.shape = gl.createVertexArray();
      gl.bindVertexArray(kit.shape);
      for (const [name, data, size] of parts) {
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        const slot = gl.getAttribLocation(kit.program, name);
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 0, 0);
      }
    };
    fill(body, [["spot", mesh.spots, 3]]);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.cells, gl.STATIC_DRAW);
    const [width, height] = [512, 768], sky = gatherStars({ width, height, skin: readPixels(painting, width, height),
      form: readPixels(form, width, height), relief: readPixels(relief, width, height) }, stars);
    fill(dust, [["home", sky.home, 4], ["hue", sky.hue, 3], ["luck", sky.luck, 4]]);
    fill(air, [["corner", new Float32Array([-1, -1, 3, -1, -1, 3]), 2]]);
    sheet = air.shape;
    const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
    [[painting, 0], [form, 1], [fine, 6]].forEach(([picture, unit]) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    });
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const smooth = () => { for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value); };
    smooth();
    // The line of the answer on screen, for her stars to follow.
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array(1));
    smooth();
    if (gl.getError() !== gl.NO_ERROR) throw new Error("texture");
  } catch { return null; }
  // Without this last touch she only glows a little less.
  spill = await burning(gl, [blur.program, lay.program]).then(() => createSpill(gl, sheet, blur, lay)).catch(() => null);
  gl.useProgram(body.program);
  for (const [name, unit] of Object.entries({ skin: 0, form: 1, echo: 2, fine: 6 })) gl.uniform1i(body.at(name), unit);
  gl.useProgram(dust.program);
  gl.uniform1i(dust.at("echo"), 2);
  gl.uniform1i(dust.at("line"), 3);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const echo = createEcho();
  let heights = null;

  return {
    get lost() { return lost; },
    hear: echo.hear,
    /**
     * Sizes are CSS pixels inside the canvas: `middle` is the centre of her
     * painting, `tall` her full height, `star` the core in front of her and
     * `errand` the orb she is using, with `share` how far her light has gone.
     * `face` is a headPose, `arms` a gestureOf and `voice` how loud she is
     * speaking, 0 to 1. `state` and `tone` are what she is doing and saying.
     * `glowing` lets bright light spill and draws every star, which a slow PC goes without.
     * `fine` is the least number of dots per pixel, for smooth edges on a strong card.
     * `ribbon` is the box of the line an answer draws, its `heights` from 0 to
     * 255 and its `share` how much of it is drawn. `form` gathers her stars
     * from the sky, 0 to 1.
     */
    draw({ width, height, middle, tall, star, pose, light, seconds, look, energy, fade, form = 1, errand = null, ribbon = null, face = headPose({}), owl = owlPose({}), voice = 0, speech = null, zoom = fade[0] < .5 ? 1 : 0, state = "standby", tone = 0, arms = [0, 0], sharpness = 1, glowing = true, fine = 1 }) {
      if (lost) return;
      const ratio = Math.min(1.75, Math.max(fine, globalThis.devicePixelRatio || 1)) * sharpness;
      const w = Math.max(1, Math.round(width * ratio)), h = Math.max(1, Math.round(height * ratio));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const [cy, sy, cp, sp] = [Math.cos(pose.yaw), Math.sin(pose.yaw), Math.cos(pose.pitch), Math.sin(pose.pitch)];
      const turn = [cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy];
      const place = [middle.x / width * 2 - 1, 1 - middle.y / height * 2, tall / width * 2, tall / height * 2];
      const inside = ({ x, y }) => [(x - middle.x) / tall, (middle.y - y) / tall];
      const inward = look.ripple < 0 ? 1 : 0, power = Math.max(0, energy);
      gl.activeTexture(gl.TEXTURE2);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, ECHO.slots, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, echo.levels);
      if (ribbon && ribbon.heights !== heights) {
        heights = ribbon.heights;
        gl.activeTexture(gl.TEXTURE3);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, heights.length, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, heights);
      }
      const shared = (kit, numbers) => {
        gl.useProgram(kit.program);
        gl.bindVertexArray(kit.shape);
        gl.uniformMatrix3fv(kit.at("turn"), false, turn);
        gl.uniform4fv(kit.at("place"), place);
        gl.uniform3f(kit.at("lens"), STATUE.eye, pose.bob, 0);
        gl.uniform3fv(kit.at("tint"), look.color);
        gl.uniform2f(kit.at("fade"), fade[0], fade[1]);
        gl.uniform2f(kit.at("arms"), arms[0], arms[1]);
        gl.uniform1f(kit.at("flow"), seconds);
        // The painted head has no far side to show, so it turns less.
        const free = .45;
        gl.uniform3f(kit.at("head"), face.yaw * free, face.pitch * free, face.roll);
        for (const [name, value] of Object.entries({ time: seconds, energy: power, swirl: look.swirl, fault: look.fault, inward, ...numbers }))
          gl.uniform1f(kit.at(name), value);
      };
      // The light she stands in is part of her: without the plate under her she would end in nothing.
      {
        gl.disable(gl.DEPTH_TEST);
        gl.useProgram(air.program);
        gl.bindVertexArray(sheet);
        gl.uniform4fv(air.at("place"), place);
        gl.uniform3fv(air.at("tint"), look.color);
        for (const [name, value] of Object.entries({ time: seconds, energy: power, fault: look.fault, wake: form * form, swirl: look.swirl, inward, ward: look.ward, voice, closeup: zoom, low: .5 - Math.min(1, groundOf(fade)), reach: Math.min(.318, width / tall * .44) })) gl.uniform1f(air.at(name), value);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      gl.enable(gl.DEPTH_TEST);
      // Her glass and marble appear once the stars have found their places.
      const wake = Math.max(0, (form - .45) / .55), long = Math.hypot(light.x, light.y, 1), key = [light.x / long, light.y / long, 1 / long];
      if (wake > 0) {
        shared(body, { dots: ratio, ward: look.ward, wake, glow: .85 + 2.2 * power, lifted: Math.max(...arms), voice: Math.min(1, voice), lids: face.lids });
        const expression = expressionOf({ seconds, voice: speech?.voice ?? voice, bright: speech?.bright, state, tone, lids: face.lids });
        gl.uniform4f(body.at("mood"), expression.smile, expression.lift, expression.frown, expression.care);
        gl.uniform3f(body.at("speech"), expression.open, expression.wide, expression.round);
        gl.uniform2f(body.at("gaze"), face.gaze.x, face.gaze.y);
        gl.uniform3f(body.at("owl"), owl.yaw, owl.roll, owl.lids);
        gl.uniform3fv(body.at("key"), key);
        gl.uniform3f(body.at("star"), ...inside(star), .24);
        drawRelief(gl, mesh);
      }
      // Finer stars when she is small, so she never turns to snow.
      const drawn = Math.round(stars * Math.max(.16, Math.min(1, (tall * ratio / 1000) ** 1.4) * (.55 - .19 * zoom)) * (glowing ? 1 : .7));
      shared(dust, { form, errand: errand?.share ?? 0, answer: ribbon?.share ?? 0, size: Math.max(1.7, Math.min(2.4, tall * ratio / 400)), power: 1.5 - .5 * zoom });
      gl.uniform3f(dust.at("goal"), ...(errand ? inside(errand) : [0, 0]), errand?.behind ? -.25 : .25);
      if (ribbon) gl.uniform4f(dust.at("ribbon"), ...inside(ribbon), ribbon.width / tall, ribbon.height / tall);
      gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, drawn);
      if (glowing) spill?.(w, h, (.42 + .34 * power) * (1 - .6 * look.fault));
      gl.depthMask(true);
    },
  };
}

/** Where she stands in a field: her height, centre, and where she dissolves. */
export function statuePlace({ x, y, width, height, zoom = 1 }) {
  // She fills the field, head and shoulders clear of the orbits. A narrow
  // field holds her by the width of her arms instead of its height.
  const tall = Math.min(height * 1.3, width * 2.05) * zoom;
  const top = y + height * .035 + Math.max(0, height * 1.3 * zoom - tall) * .12;
  const foot = (y + height - top) / tall + STATUE.crown;
  const fade = foot >= STATUE.feet + .1 ? [1.2, 1.3] : [foot - .24, foot - .02];
  return { tall, middle: { x: x + width / 2, y: top + tall * (.5 - STATUE.crown) }, top, fade };
}
