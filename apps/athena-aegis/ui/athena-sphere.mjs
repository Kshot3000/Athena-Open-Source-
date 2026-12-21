// Athena's celestial instrument. All sizes are relative to the outer
// orbit. The same projection positions a shortcut orb or a DOM control.
const tau = Math.PI * 2;
const { sin, cos, sqrt, max, min, abs, PI } = Math;
// Owner direction (2026-12-12): Athena is the sun of a solar system.
// Two gold Greek-key Dyson rings hug her core in a crossed X; the orbs
// follow paths wholly outside the gold bands as seen on
// screen, so no orb ever touches or rides a key.
export const CORE = .32;
export const HOOPS = Object.freeze([
  { radius: 1.25 * CORE, bank: .35, tilt: .4, keys: 22, speed: 1 },
  { radius: 1.42 * CORE, bank: -.35, tilt: .4, keys: 26, speed: -1 },
].map(Object.freeze));
// Radius of the outer ring, as a fraction of the outer orbit.
export const HOOP_SCALE = HOOPS[1].radius;
// The shortcut orbits: three concentric paths, banked together and seen
// from a little above, each a little more open than the last so the
// paths never cross. Inner orbs run faster; the map keeps its own
// per-seat periods.
export const ORBITS = Object.freeze([
  { radius: .7, bank: -.1, tilt: .77, speed: 1 },
  { radius: .85, bank: -.115, tilt: .835, speed: .72 },
  { radius: 1, bank: -.13, tilt: .91, speed: .55 },
].map(Object.freeze));

export function orbitPoint(hoop, theta, bank = hoop.bank) {
  const u = hoop.radius * cos(theta), v = hoop.radius * hoop.tilt * sin(theta);
  return { x: u*cos(bank) - v*sin(bank), y: u*sin(bank) + v*cos(bank),
    z: hoop.radius * sqrt(1-hoop.tilt**2) * sin(theta) };
}

// The orbits as seen on a surface of this shape. Tall phone surfaces
// look down on the system (open ellipses, room for fingers between
// paths); wide PC surfaces see it a little flatter, never so flat that
// an orb’s path crosses the rings.
export const ORBIT_FLATTEST = .85;
export function solarOrbits(width, height) {
  const aspect = width > 0 && height > 0 ? width / height : 1;
  const open = min(1, max(ORBIT_FLATTEST, 1.34 - .45 * aspect));
  return Object.freeze(ORBITS.map(o => Object.freeze({ ...o, tilt: o.tilt * open })));
}
// Half the system's height, as a fraction of the outer orbit: the
// highest point of any orbit plus an orb’s size and glow.
export function solarHalfHeight(orbits) {
  return max(...orbits.map(o => o.radius * sqrt(sin(o.bank) ** 2 + (o.tilt * cos(o.bank)) ** 2))) + .08;
}

function stops(gradient, colors) {
  for (const [offset, color] of colors) gradient.addColorStop(offset, color);
  return gradient;
}
function disc(c, x, y, r, fill) {
  c.fillStyle = fill;
  c.beginPath(); c.arc(x,y,r,0,tau); c.fill();
}
function light(c, x, y, r, rgb, power) {
  disc(c,x,y,r,stops(c.createRadialGradient(x,y,0,x,y,r),[
    [0,'rgba('+rgb+','+power+')'],[.35,'rgba('+rgb+','+power*.35+')'],[1,'rgba('+rgb+',0)']
  ]));
}
function random(seed) {
  return () => ((seed = Math.imul(1664525,seed)+1013904223 >>> 0) / 4294967296);
}
function glint(c,x,y,r,tint) {
  light(c,x,y,r*2,tint,.45);
  c.save(); c.translate(x,y);
  c.fillStyle = '#fffbee'; c.beginPath();
  c.moveTo(0,-r*1.4); c.quadraticCurveTo(.05*r,-.07*r,r,0);
  c.quadraticCurveTo(.05*r,.07*r,0,r*1.4);
  c.quadraticCurveTo(-.05*r,.07*r,-r,0);
  c.quadraticCurveTo(-.05*r,-.07*r,0,-r*1.4); c.fill(); c.restore();
}

// A seeded cloud texture wrapped around a sphere. Bake once on resize,
// never sample noise per pixel on the animation path.
function clouds(canvas) {
  const n = canvas.width, c = canvas.getContext('2d');
  const rng = random(7413);
  const grid = Float32Array.from({length:65536},rng);
  const lerp = (a,b,t) => a+(b-a)*t;
  const smooth = t => t*t*(3-2*t);
  function noise(x,y) {
    const a = Math.floor(x), b = Math.floor(y);
    const u = smooth(x-a), v = smooth(y-b);
    const i = ((b<<8)+a)&65535;
    return lerp(lerp(grid[i],grid[(i+1)&65535],u),
      lerp(grid[(i+256)&65535],grid[(i+257)&65535],u),v);
  }
  function mist(x,y) {
    let sum=0;
    for(let i=0,w=.53;i<5;i++,w*=.49) {
      sum += w * noise(x,y);
      const u=x*1.72+y*1.1;
      y = y*1.72-x*1.1; x=u;
    }
    return sum;
  }
  const pixels = c.createImageData(n,n), d=pixels.data;
  for (let j=0;j<n;j++) for (let i=0;i<n;i++) {
    const x=(i+.5)*2/n-1, y=(j+.5)*2/n-1;
    const radius=x*x+y*y;
    if (radius>1) continue;
    // Project the noise onto the visible hemisphere. Warped ridges
    // form bright plasma filaments with a dark cobalt falloff.
    const z=sqrt(1-radius), u=x/(z+.74), v=y/(z+.74);
    const q=v+.34*u+.16*sin(4*u+v*3);
    const swirl=mist(u*3+15,q*4);
    const detail=mist(u*4+swirl*3,q*6+swirl*4);
    const curl=mist(u*6-detail*2,q*10+detail*4);
    const field=.46*swirl+.32*detail+.22*curl;
    const vein=1-abs(sin(14*field+q*5));
    const band=Math.exp(-((q+field*.4-.14)**2)*9);
    const filament=(vein**3*.84+vein**10*.42)*(.26+.74*band);
    const depth=z**1.6;
    const glow=band*(.4+field)*.57+filament;
    const edge=(1-z)**2;
    const k=(j*n+i)*4;
    d[k]=4+26*depth+144*glow**2+78*edge;
    d[k+1]=22+61*depth+143*glow+151*edge;
    d[k+2]=79+132*depth+113*glow+154*edge;
    d[k+3]=255;
  }
  c.putImageData(pixels,0,0);
  return canvas;
}

function drawCore(c, texture, t, size, state, energy) {
  c.save();
  c.scale(size,size);
  const alert=state==='blocked', hearing=state==='listening';
  const tint=alert?'255,115,58':hearing?'75,255,240':'33,163,255';
  light(c,0,0,1.61,tint,.73+energy*.24);
  light(c,0,0,1.18,'79,224,255',.83);
  c.beginPath(); c.arc(0,0,1,0,tau); c.clip();
  c.save(); c.rotate(.21*sin(t*.39));
  c.drawImage(texture,-1.007,-1.007,2.014,2.014); c.restore();
  // Layered translucent caustics. The opposing wave fronts move
  // independently so the horizon folds, instead of spinning like a logo.
  c.globalCompositeOperation='screen';
  for (let layer=0;layer<4;layer++) {
    const a=layer*1.88+t*(layer%2?.46:-.36);
    const level=layer*.078-.12+sin(a)*.091;
    const ink=stops(c.createLinearGradient(0,level-.26,0,level+.38),[
      [0,'#cbfcff04'],[.46,'#8fe8ff40'],[1,'#138fff00']
    ]);
    for(let band=0;band<8;band++) {
      c.beginPath();
      for(let i=0;i<=72;i++) {
        const x=i/36-1, edge=sqrt(max(0,1-x*x));
        const f=band/8;
        const y=(level + (.12+energy*.08)*sin(3.6*x+a+f*.72)
            + .05*cos(6.2*x-a*.7+f) + .017*sin(x*10+a*1.5)
            + .055*f)*edge-.14*x;
        if(!i)c.moveTo(x,y);else c.lineTo(x,y);
      }
      c.lineWidth=band===0?.009:.004;
      c.strokeStyle=band===0?'#c9fdff62':'#acfaff24'; c.stroke();
      if(!band) {
        c.lineTo(1,1);c.lineTo(-1,1);c.closePath();c.fillStyle=ink;c.fill();
      }
    }
  }
  light(c,0,0,.58,tint,.88);
  light(c,0,0,.29,'229,255,255',.79+energy*.2);
  // A thin equatorial flare stays locked to the source as the shell turns.
  c.save();c.rotate(-.115);c.scale(1,.049);
  light(c,0,0,.78,'161,246,255',.84);
  c.restore();
  light(c,0,0,.086,'255,255,243',1);
  light(c,-.37,-.54,.36,'191,243,255',.56);
  light(c,.28,.63,.55,'14,170,255',.74);
  const rng=random(812);
  for(let i=0;i<110;i++){
    const x=rng()*2-1,y=rng()*2-1;
    disc(c,x+.02*cos(t+i),y+.04*sin(.7*t+i),.002+rng()*.006,'#cafaff9a');
  }
  c.globalCompositeOperation='source-over';
  disc(c,0,0,1,stops(c.createRadialGradient(0,0,.67,0,0,1),[
    [0,'#004aca00'],[.66,'#003bb820'],[.91,'#77dfff44'],[1,'#dcffffd9']
  ]));
  c.beginPath();c.arc(0,0,.988,0,tau);
  c.strokeStyle=alert?'#ffb580':hearing?'#93ffef':'#e2ffff';c.lineWidth=.015;c.stroke();
  c.restore();
}

// A latitude on the spherical collector, turned about its polar axis.
// Positive z faces the viewer. Both hemispheres share a slight nod.
export const SHELL_GAP = .027;
export function shellPoint(radius, latitude, longitude, inclination) {
  const row=radius*cos(latitude);
  const depth=row*sin(longitude), height=radius*sin(latitude);
  return {
    x:row*cos(longitude),
    y:height*cos(inclination)+depth*sin(inclination),
    z:depth*cos(inclination)-height*sin(inclination)
  };
}

// Broken courses of collector tiles move over one sphere. As the
// aperture turns toward us the tiles feather away, exposing the source.
function collectors(c, size, t, pulse, front) {
  c.save();
  c.rotate(-.39+.12*sin(t*.22));
  const incline=.18*sin(t*.43+.72);
  const radius=size+SHELL_GAP;
  const trim=stops(c.createLinearGradient(-radius,0,radius,0),[
    [0,'#895630'],[.19,'#ffe79e'],[.27,'#fffde5'],[.43,'#ae671f'],
    [.6,'#ffce66'],[.79,'#fff7bf'],[1,'#b6743e']
  ]);
  const glass=stops(c.createRadialGradient(0,0,radius*.45,0,0,radius),[
    [0,'#0457a3'],[.45,'#073974'],[.75,'#001632'],[.96,'#075082'],[1,'#8dfaff']
  ]);
  for(let row=-5;row<=5;row++) {
    const n=[24,24,24,20,16,10][abs(row)];
    const step=tau/n, angle=t*(.105+.007*row)+row*.53;
    const lat=row*.266;
    const at=(latitude,a)=>shellPoint(radius,latitude,a,incline);
    for(let i=0;i<n;i++) {
      const mid=angle+step*i;
      const centre=at(lat,mid);
      const depth=centre.z/radius;
      if ((depth>=0)!==front || abs(depth)>.79 || (i+row*3)%5===0) continue;
      const strength=min(1,max(0,(.79-abs(depth))/.31));
      const alpha=front?strength:.6*strength;
      c.globalAlpha=alpha;
      const half=.111+.013*pulse;
      const start=mid-step*.445, end=mid+step*.445;
      const a=at(lat-half,start), b=at(lat-half,end);
      const d=at(lat+half,start), e=at(lat+half,end);
      const m=at(lat,end),f=at(lat,start);
      const l=at(lat-half,mid),h=at(lat+half,mid);
      function arc(from,to,via) {
        c.quadraticCurveTo(2*via.x-(from.x+to.x)/2,2*via.y-(from.y+to.y)/2,to.x,to.y);
      }
      c.beginPath();c.moveTo(a.x,a.y);
      arc(a,b,l);arc(b,e,m);arc(e,d,h);arc(d,a,f);c.closePath();
      c.fillStyle=glass;c.fill();
      const specular=max(0,(-centre.x*.53-centre.y*.68+centre.z*.51)/radius)**24;
      if(specular>.01) {
        c.globalAlpha=alpha*specular*.84;c.fillStyle='#bafaff';c.fill();c.globalAlpha=alpha;
      }
      c.lineWidth=.0034;c.strokeStyle=trim;c.stroke();
      if(front) {
        c.beginPath();c.moveTo(f.x,f.y);arc(f,m,centre);
        c.lineWidth=.002;c.strokeStyle='#87cdff98';c.stroke();
        if((i+row)%3===0) {
          disc(c,l.x,l.y,.007,trim);
          disc(c,l.x,l.y,.0038,'#fff');
        }
      }
    }
  }
  c.restore();
}

// Project the occlusion onto the core slightly below the metal. The
// curved contact shadow separates the near rings at their crossing.
function ringShade(c, rings, size) {
  c.save();
  c.beginPath();c.arc(0,0,size,0,tau);c.clip();
  for(const ring of rings){
    c.save();
    c.translate(.004,.016);c.rotate(ring.bank);
    c.beginPath();c.ellipse(0,0,ring.radius,ring.radius*ring.tilt,0,0,PI);
    c.lineWidth=.062;c.strokeStyle='#00123544';c.stroke();
    c.lineWidth=.043;c.strokeStyle='#000a2e88';c.stroke();
    c.restore();
  }
  c.restore();
}

// Square spiral repeat in unwrapped band coordinates. Its two rails
// share exact angular seams at +/- pi. The normal tapers at the poles.
const meander=[[0,3],[7,3],[7,-1],[5,-1],[5,1],[2,1],[2,-3],[9,-3],[9,3],[10,3]];
// Polished gold: a bright, high-contrast metal ramp over deep lapis
// enamel, so the key reads crisp instead of muddy. A wide soft gold
// underlay gives the key a faint glow without canvas shadow blur.
const GOLD=[[0,'#b9782e'],[.1,'#fff6cf'],[.2,'#e9a947'],[.33,'#fff3c2'],
  [.48,'#e3a03f'],[.62,'#ffe597'],[.74,'#fffdf0'],[.86,'#d8903a'],[1,'#ffeaa2']];
function drawHalf(c, ring, front, bank, t) {
  c.save(); c.rotate(bank);
  const r=ring.radius, k=ring.tilt, width=.024;
  const shift=front?0:PI;
  const metal=stops(c.createLinearGradient(-r,0,r,0),GOLD);
  function line(angle,offset,start=false){
    const x=cos(angle),y=sin(angle);
    const normal=offset*width*(.48+.52*abs(y))/sqrt(k*k*x*x+y*y);
    const px=r*x+normal*k*x, py=r*k*y+normal*y;
    if(start)c.moveTo(px,py);else c.lineTo(px,py);
  }
  function rail(offset, color, weight, from=0, to=PI) {
    c.beginPath();
    const n=Math.max(2,Math.ceil((to-from)/PI*100));
    for(let i=0;i<=n;i++)line(shift+from+(to-from)*i/n,offset,i===0);
    c.strokeStyle=color;c.lineWidth=weight;c.stroke();
  }
  // The far half sits deeper in the blue: dimmer and cooler.
  if(!front)c.globalAlpha=.62;
  rail(0,'#020a1a66',.05);
  c.beginPath();
  for(let i=0;i<=100;i++)line(shift+i*PI/100,1,i===0);
  for(let i=100;i>=0;i--)line(shift+i*PI/100,-1);
  c.closePath();
  c.fillStyle=front?'#0b2148':'#081833';c.fill();
  // Enamel sheen: a lighter lapis line along the band's upper half.
  rail(.42,front?'#2c5d9a55':'#1d40703a',width*.9);
  // Clip the first and last repeat at the shared depth seam.
  const step=tau/ring.keys, travel=keyPhase(t,ring.speed);
  c.beginPath();
  for(let j=-1;j<=ring.keys/2+1;j++) {
    let last=null;
    for (const [u,v] of meander) {
      const angle=step*(j+travel+u/10);
      if (last && angle>=0 && last.angle<=PI) {
        if(last.angle<0)line(shift,last.v/4.4,true);
        line(shift+min(PI,angle),v/4.4);
      } else if(angle>=0 && angle<=PI)line(shift+angle,v/4.4,true);
      last={ angle,v };
    }
  }
  c.lineJoin='miter';c.lineCap='butt';
  c.lineWidth=.016;c.strokeStyle=front?'#ffcc6624':'#ffcc6614';c.stroke();
  c.lineWidth=.0062;c.strokeStyle=metal;c.stroke();
  // Bevelled rails: a dark seat, the gold edge, a white-gold catch light.
  for (const side of [1,-1]) {
    rail(side*1.06,'#3a2008',.007);
    rail(side,metal,.0068);
    rail(side*.94,'#fff4d0a8',.0018);
  }
  // Light running along the ring: a bright sweep that travels with
  // the ring's own direction and crosses to the far half in turn.
  const phase=((t*.79*ring.speed+ring.bank)%tau+tau)%tau;
  const local=front?phase:phase-PI;
  if(local>-.5&&local<PI+.5){
    const from=max(0,local-.42), to=min(PI,local+.42);
    if(to>from){
      rail(1,'#fffbe8c0',.0075,from,to);rail(-1,'#fffbe8c0',.0075,from,to);
      rail(0,'#ffe9a51e',width*2.1,from,to);
    }
    if(local>=0&&local<=PI)glint(c,r*cos(local+shift),r*k*sin(local+shift),.026,'255,210,110');
  }
  c.restore();
}
// The stellar clock is separate from the orbital clock. Sampling in
// seconds keeps the meander's speed independent of the display refresh.
export const KEY_RATE = .84;
export function keyPhase(seconds, direction) {
  return ((seconds * KEY_RATE * direction) % 1 + 1) % 1;
}

// Color is stable across the painter, the touch targets and the dock.
// Size only varies with depth. Nothing decorative becomes a shortcut.
const PHASES = [3.91, 1.86, -.27];
const COLORS = ['#b976ff','#ffad45','#28e5ff','#44f6ae','#ff71cb','#598cff'];
export function shortcutPositions(orbits, seconds) {
  return COLORS.map((color,id) => {
    const lane = id >> 1;
    const orbit = orbits[lane];
    const angle = PHASES[lane] + (id % 2)*PI + seconds*.137*orbit.speed;
    const p = orbitPoint(orbit, angle);
    return { ...p, id, color, lane, angle, r:.062*(1+.15*p.z) };
  });
}

// Both faces of both rings and the core use one sample of the pulse.
// Open the bands by changing the tilt more than the outer radius, so
// the shortcut lanes stay clear even on a wide, foreshortened stage.
export function pulsePose(seconds, energy=0) {
  const breath = .5 + .5*sin(seconds*1.65);
  const voice = Number.isFinite(energy) ? max(0,min(1,energy)) : 0;
  const pulse = .68*breath + (1-.68*breath)*voice;
  const rings = HOOPS.map((ring,i) => ({
    ...ring,
    radius:ring.radius*(.93+.054*pulse),
    tilt:.267+.133*pulse,
    bank:ring.bank+ring.speed*(pulse-.48)*.092+.038*sin(seconds*.37+i*2)
  }));
  return { rings, size:CORE*(.97+.096*pulse), pulse };
}

// Tint the light passing through the marble. A narrow, more saturated
// edge keeps the shortcuts identifiable even at phone scale.
function drawShortcut(c, p, selected, stars, orbit) {
  c.save();
  c.translate(p.x,p.y);c.scale(p.r,p.r);
  const color=p.color;
  const halo=selected?2.35:1.78;
  disc(c,0,0,halo,stops(c.createRadialGradient(0,0,.88,0,0,halo),[
    [0,color+'00'],[.14,color+'62'],[.48,color+'1c'],[1,color+'00']
  ]));

  // Magnify this shortcut's patch of the cached star field. The real
  // moving grains and orbital trail remain visible through the tint.
  c.save();
  c.beginPath();c.arc(0,0,.965,0,tau);c.clip();
  const unit=stars.width/2.6, half=p.r*unit*.61;
  c.globalAlpha=.76;
  c.drawImage(stars,(p.x+1.3)*unit-half,(p.y+1.3)*unit-half,2*half,2*half,-1,-1,2,2);
  c.restore();
  // Continue the track through the lens along its projected tangent.
  c.save();
  c.rotate(orbit.bank+Math.atan2(orbit.tilt*cos(p.angle),-sin(p.angle)));
  c.beginPath();c.moveTo(-1,0);c.bezierCurveTo(-.5,.32,.53,.2,1,0);
  c.strokeStyle=color+'90';c.lineWidth=.041;c.stroke();
  c.strokeStyle='#e8ffff93';c.lineWidth=.016;c.stroke();
  c.restore();
  disc(c,0,0,1,stops(c.createRadialGradient(-.08,-.1,0,0,0,1),[
    [0,color+'32'],[.53,color+'51'],[.76,color+'bb'],
    [.86,'#02112b9c'],[.94,color+'dd'],[1,'#e3ffffa8']
  ]));

  // Athena's light is reflected on the near rim and concentrated on
  // the opposite wall. Both follow the direction to Athena.
  const a=Math.atan2(-p.y,-p.x);
  c.save();c.rotate(a);
  disc(c,0,0,.98,stops(c.createRadialGradient(-.68,0,0,-.31,0,.93),[
    [0,'#f0feffd9'],[.12,color+'ee'],[.44,color+'63'],[1,color+'00']
  ]));
  // Taper both ends of each reflected arc into the surface.
  function crescent(r,angle,span,width,ink) {
    c.save();c.rotate(angle);
    const x=r*cos(span),y=r*sin(span);
    c.beginPath();c.moveTo(x,-y);
    c.quadraticCurveTo(2*r-x+width,0,x,y);
    c.quadraticCurveTo(2*r-x-width,0,x,-y);
    c.fillStyle=ink;c.fill();c.restore();
  }
  crescent(.946,0,.82,.069,'#dcfbffbc');
  crescent(.922,-.08,.43,.104,'#f7fffff5');
  crescent(.745,PI,.62,.077,color+'ed');
  crescent(.737,PI-.03,.24,.051,'#faffffc7');
  crescent(.675,-.14,.5,.036,'#ffdf969c');
  c.restore();

  // Fixed studio reflection and a second pin of light on the glass.
  const gloss=stops(c.createLinearGradient(0,-.94,0,-.05),[
    [0,'#ffffffc7'],[.36,'#f6ffff55'],[1,'#baedff00']
  ]);
  c.beginPath();c.ellipse(-.085,-.44,.76,.44,-.23,0,tau);
  c.fillStyle=gloss;c.fill();
  c.beginPath();c.ellipse(-.4,-.59,.244,.097,-.56,0,tau);
  c.fillStyle='#ffffffef';c.fill();
  disc(c,-.648,-.322,.063,'#ffffffed');
  disc(c,.48,.49,.042,'#ffffffba');
  if(selected) {
    c.lineWidth=.083;c.strokeStyle='#ffe09a';
    for(let i=0;i<4;i++) {
      c.beginPath();c.arc(0,0,1.42,i*PI/2-.47,i*PI/2+.47);c.stroke();
    }
  }
  c.restore();
}

// Bake the diffuse bands into the sky. Only the nearer, reflective
// grains need a new projection on each frame.
function dustBand(c, orbit, index) {
  c.save();c.rotate(orbit.bank);c.scale(orbit.radius,orbit.radius*orbit.tilt);
  const tint=index===1?'#ffe4b0':'#89caff';
  disc(c,0,0,1.09,stops(c.createRadialGradient(0,0,.91,0,0,1.09),[
    [0,tint+'00'],[.4,tint+'0e'],[.5,tint+'22'],[.59,tint+'0b'],[1,tint+'00']
  ]));
  const rng=random(421+index);
  for(let i=0;i<3200;i++) {
    const a=tau*rng(),r=1+(rng()+rng()+rng()-1.5)*.082;
    const w=.0018+.004*rng()**4;
    const tint=i%7===0?'#ffdb9057':'#9ad8ff45';
    if (w>.0038) disc(c,r*cos(a),r*sin(a),w*.53,tint);
    else { c.fillStyle=tint;c.fillRect(r*cos(a),r*sin(a),w,w); }
  }
  c.restore();
}

function dustLane(c, orbit, index, seconds, pixels) {
  const rng=random(88+index);
  c.save();c.rotate(orbit.bank);c.scale(orbit.radius,orbit.radius*orbit.tilt);
  for (let layer=0;layer<2;layer++) {
    c.fillStyle=layer===0?'#c3e4ff7c':'#ffedbcd9';
    const drift=seconds*orbit.speed*(layer===0?.101:.073);
    for(let i=0;i<(layer===0?460:66);i++) {
      const a=tau*rng()+drift;
      const r=1+(rng()+rng()-1)*(layer===0?.045:.015);
      const w=.002+rng()**3*.004+layer*.0026;
      const x=r*cos(a),y=r*sin(a);
      // Keep subpixel motes cheap. Only resolve the shape when visible.
      if (pixels*orbit.radius*w<1.8) c.fillRect(x-w/2,y-w/2,w,w);
      else { c.beginPath();c.arc(x,y,w*.52,0,tau);c.fill(); }
    }
  }
  c.restore();
}

function corona(c,t) {
  c.save();c.globalCompositeOperation='screen';
  light(c,0,0,.66,'0,101,255',.7);
  light(c,0,0,.41,'50,202,255',.84);
  for(let i=0;i<3;i++){
    const a=t*(.29+i*.07)+i*2.07;
    const x=CORE*cos(a),y=CORE*sin(a);
    light(c,x,y,.12,'74,200,255',.49);
  }
  const rnd=random(713);
  c.beginPath();
  for(let i=0;i<200;i++){
    const a=tau*rnd()+t*.025, reach=CORE+.007+rnd()**3*.08;
    c.moveTo(CORE*cos(a),CORE*sin(a));c.lineTo(reach*cos(a),reach*sin(a));
  }
  c.strokeStyle='#95efff39';c.lineWidth=.0017;c.stroke();
  c.restore();
}

function space(c) {
  const rng=random(811);
  c.save();
  c.rotate(-.59);c.globalCompositeOperation='screen';
  for(let i=0;i<135;i++){
    const x=rng()*3.6-1.8, y=(rng()+rng()-1)*.28+.13*sin(x*5);
    light(c,x,y,.05+rng()*.23, x<0?'28,90,210':'95,74,190',.035+rng()*.115);
  }
  for(let i=0;i<1800;i++){
    const x=rng()*3.5-1.75, y=(rng()+rng()-1)*.52+.13*sin(x*5);
    disc(c,x,y,.0006+rng()**4*.0028,i%5?'#c2d9ff78':'#ffe0aab5');
  }
  c.restore();
}

function orbitGuide(c, orbit, index, points) {
  // The two marbles are opposite on the same track. Convert each
  // radius to an angular gap using the local projected speed.
  const pair=points.slice(index*2,index*2+2);
  const gaps=pair.map(p=>p.r/(orbit.radius*Math.hypot(sin(p.angle),orbit.tilt*cos(p.angle))));
  c.save();c.rotate(orbit.bank);
  c.beginPath();
  if (!pair.length) {
    // The object map supplies its own targets.
    c.ellipse(0,0,orbit.radius,orbit.radius*orbit.tilt,0,0,tau);
  }
  pair.forEach((p,j)=>{
    const start=p.angle+gaps[j], end=p.angle+PI-gaps[1-j];
    c.moveTo(orbit.radius*cos(start),orbit.radius*orbit.tilt*sin(start));
    c.ellipse(0,0,orbit.radius,orbit.radius*orbit.tilt,0,start,end);
  });
  c.lineWidth=.0024;c.strokeStyle=['#6db9e05f','#96d3fa6a','#bae0ff71'][index];c.stroke();
  c.restore();
  pair.forEach((p,j)=>{
    const a=p.angle, q=orbitPoint(orbit,a-.72);
    const trail=stops(c.createLinearGradient(q.x,q.y,p.x,p.y),
      [[0,'#abe3ff00'],[.7,p.color+'d4'],[1,p.color+'30']]);
    c.save();c.rotate(orbit.bank);c.beginPath();
    c.ellipse(0,0,orbit.radius,orbit.radius*orbit.tilt,0,a-.72,a-gaps[j]);
    c.lineWidth=.005;c.strokeStyle=trail;c.stroke();c.restore();
  });
}
function sky(c) {
  space(c);
  const rng=random(5987);
  light(c,0,0,1.25,'0,104,245',.36);
  for(let i=0;i<540;i++){
    const a=rng()*tau, r=.43+sqrt(rng())*.84;
    const x=r*cos(a), y=r*sin(a);
    if(i%39===0) glint(c,x,y,.009+rng()*.014,'156,229,255');
    else disc(c,x,y,.0009+rng()**3*.004,i%3?'#bbe9ff90':'#ffdfaeb5');
  }
}

// Static sky and cloud base are cached per surface. The map supplies
// its own interactive satellites and fixed planes.
export function spherePainter(canvas, makeCanvas) {
  const c=canvas.getContext('2d');
  if (!c) return null;
  let texture, stars, backdrop;
  return function paint({x,y,radius,t=0,state='idle',energy=0,map=false,rotate=true,orbits=ORBITS,active=-1,orbitTime=t,onPositions}) {
    const pixelRadius=radius;
    if(!texture) texture=clouds(makeCanvas(pixelRadius<200?192:316));
    const view=orbits.map(o=>[o.radius,o.bank,o.tilt.toFixed(2)].join(',')).join('/');
    if (!stars || backdrop!==view) {
      backdrop=view;
      stars=makeCanvas(min(1400,max(400,Math.ceil(pixelRadius*2.5))));
      const s=stars.getContext('2d'), unit=stars.width/2.6;
      s.setTransform(unit,0,0,unit,stars.width*.5,stars.width*.5); sky(s);
      orbits.forEach((o,i)=>dustBand(s,o,i));
    }
    c.clearRect(0,0,canvas.width,canvas.height);
    c.save();c.translate(x,y);c.scale(radius,radius);
    c.drawImage(stars,-1.3,-1.3,2.6,2.6);
    const clock=rotate?t:0;
    const {rings,size,pulse}=pulsePose(clock,energy);
    const time=rotate?orbitTime:0;
    const points=map?[]:shortcutPositions(orbits,time);
    const lift=map?0:.014*sin(clock*1.13);
    orbits.forEach((orbit,i)=>{
      dustLane(c,orbit,i,clock,pixelRadius);
      orbitGuide(c,orbit,i,points);
    });
    c.save();c.translate(0,lift);
    c.save();c.scale(size/CORE,size/CORE);corona(c,clock);c.restore();
    collectors(c,size,clock,pulse,false);
    rings.forEach(ring=>drawHalf(c,ring,false,ring.bank,clock));
    drawCore(c,texture,state==='thinking'?clock*1.5:clock,size,state,energy);
    collectors(c,size,clock,pulse,true);
    ringShade(c,rings,size);
    rings.forEach(ring=>drawHalf(c,ring,true,ring.bank,clock));
    c.restore();
    for(const point of points)drawShortcut(c,point,active===point.id,stars,orbits[point.lane]);
    onPositions?.(points);
    c.restore();
  };
}

// Public and native surfaces share only the painting and clock. State,
// controls and any interactive satellite positions belong to the host.
export function mountSphere(canvas, frameState) {
  const paint=spherePainter(canvas, size => {
    const layer=document.createElement('canvas');
    layer.width=layer.height=size;
    return layer;
  });
  if(!paint) return null;
  let raf=0, last=null, visible=false, elapsed=0, orbitTime=0, stopped=false;
  let width=0, height=0, dpr=1;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function render(now, force=false) {
    raf=0;
    if(stopped || !visible || !width || !height || document.hidden) { last=null; return; }
    const frame=frameState(width,height);
    if(!frame) { last=null; return; }
    const moving=frame.live && !reduce.matches && document.hasFocus();
    if(moving) raf=requestAnimationFrame(render);
    if(!force && last!==null && now-last<32) return;
    if(moving && last!==null) {
      const delta=min(.08,max(0,(now-last)*.001));
      elapsed+=delta;
      if(!frame.holdOrbs) orbitTime+=delta;
    }
    last=moving?now:null;
    const level=Number.isFinite(frame.energy)?max(0,min(1,frame.energy)):0;
    paint({...frame,orbitTime:reduce.matches?0:orbitTime,energy:reduce.matches?0:level, t:reduce.matches?0:elapsed,
      x:frame.x*dpr,y:frame.y*dpr,radius:frame.radius*dpr});
  }
  function sync() {
    cancelAnimationFrame(raf);
    render(performance.now(),true);
  }
  const resize=new ResizeObserver(([entry])=>{
    width=entry.contentRect.width; height=entry.contentRect.height;
    if(width && height) {
      // Bound fill rate even on high-density phones and wide monitors.
      dpr=min(devicePixelRatio || 1,2,1100/max(width,height));
      canvas.width=max(1,Math.round(width*dpr));
      canvas.height=max(1,Math.round(height*dpr));
    }
    sync();
  });
  const visibility=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    sync();
  });
  resize.observe(canvas);visibility.observe(canvas);
  const events=[[window,'focus'],[window,'blur'],[document,'visibilitychange'],[reduce,'change']];
  events.forEach(([target,event])=>target.addEventListener(event,sync));
  return {sync, destroy(){
    stopped=true;cancelAnimationFrame(raf);resize.disconnect();visibility.disconnect();
    events.forEach(([target,event])=>target.removeEventListener(event,sync));
  }};
}
