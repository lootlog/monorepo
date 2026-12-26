#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 detail;
uniform vec4 motion;
uniform vec4 stroke;
uniform vec4 grooming;
uniform vec4 bend;
uniform vec4 recovery;
uniform float ruffBreath;
uniform vec4 pose;
uniform vec3 ears;
uniform vec3 tail;
out vec3 color;
out vec2 brush;
out vec2 eyeUV;
flat out float pigment;

const float BODY = 0.;
const float FACE = 1.;
const float EAR = 2.;
const float HAUNCH = 3.;
const float TAIL = 4.;
const float EYE = 5.;
const float CHEEK = 6.;
const float PAW = 7.;
const float NOSE = 8.;
const float HIGHLIGHT = 9.;
const float FORELEG = 10.;
const float HIND_PAW = 11.;
const float TONGUE = 12.;

mat2 rotation(float angle) {
  float c = cos(angle), s = sin(angle);
  return mat2(c, s, -s, c);
}

vec3 shadeFur(float part, vec3 p, vec3 n, vec3 fur, float shadow) {
  float sky = dot(n, normalize(vec3(.46, .79, .27)));
  float edge = 1.-abs(n.z);
  float lamp = dot(n, normalize(vec3(-.87, .52, -.12)));
  float falloff = 1.-smoothstep(160., 342., p.x);
  float warm = lamp+.29*edge+.26*falloff;
  float moon = sky+.34*edge;
  if (part == FACE) warm -= .51*smoothstep(8., 31., position.x);
  float strand = part == EAR ? 0. : detail.z;
  float value = sky + strand*.38;
  vec3 coat = mix(vec3(.33,.21,.34), vec3(.64,.53,.67), smoothstep(-.55,-.16,value));
  coat = mix(coat, vec3(.815,.70,.79), smoothstep(.24,.48,value));
  coat += vec3(.06,.018,.01)*max(0.,lamp);
  if (part == FACE) {
    float muzzle = smoothstep(20.,36.,position.x);
    float cheek = smoothstep(0.,22.,abs(position.z));
    float ridge = position.y + 3. + .17*position.x;
    float blaze = smoothstep(-3.,0.,ridge)*(1.-smoothstep(1.,6.,ridge));
    coat += vec3(.19,.15,.13)*blaze*cheek;
    float lowerLid = length((vec3(position.xy,abs(position.z))-vec3(27.,-.9,18.))/vec3(6.,2.8,7.));
    coat += vec3(.31,.26,.18)*(1.-smoothstep(.35,1.3,lowerLid))*(1.-ears.z);
    coat += vec3(.13,.12,.10)*muzzle;
    float brow = 1.-smoothstep(1.,6.,abs(position.y-10.+.24*(position.x-23.)));
    coat += vec3(.2,.16,.13)*brow*smoothstep(9.,22.,position.x);
    coat += vec3(.08,.065,.09)*smoothstep(6.,21.,-position.y);
  }
  float occlusion = shadow*(1.+.45*strand+.046*detail.w);
  vec3 lit = coat*fur*occlusion;
  float glow = smoothstep(.61,.86,warm);
  if (part == FORELEG) glow *= .18;
  if (part == HAUNCH) {
    glow = 0.;
    warm *= .41;
    moon *= .53;
    float ridge = position.y + .47*(position.x-237.);
    float fold = smoothstep(25.,65.,ridge);
    vec3 flank = mix(vec3(.41,.30,.43),vec3(.62,.49,.59),fold);
    float front = smoothstep(239.,274.,position.x);
    flank -= vec3(.16,.14,.14)*front;
    lit = mix(lit,flank*fur*(1.+strand*.68+.07*detail.w),.82);
  }
  lit = mix(lit, vec3(1.,.48,.46)*fur, glow*.87);
  lit = mix(lit, vec3(1.,.945,.764), smoothstep(1.,1.16,warm));
  lit = mix(lit, vec3(1.,.925,.9), smoothstep(.87,1.08,moon)*(.36+.64*shadow));
  if (part == TAIL) {
    float crest = smoothstep(.5,.91,n.y);
    float warmth = smoothstep(.58,1.05,warm);
    vec3 silk = mix(vec3(.48,.35,.49),vec3(.75,.63,.74),smoothstep(-.8,.52,n.y));
    silk = mix(silk,vec3(1.,.72,.60),warmth*.64+crest*.31);
    float lantern = (1.-smoothstep(.12,.42,detail.y))*smoothstep(15.,43.,p.y);
    silk = mix(silk,vec3(1.,.84,.7),lantern*.84);
    lit = mix(silk*occlusion,lit,.21+.52*crest);
  }
  if (part == EAR) {
    float cup = smoothstep(.47,.81,detail.z)*smoothstep(.1,.36,detail.y)*(1.-smoothstep(.76,.97,detail.y));
    vec3 velvet = mix(vec3(.32,.08,.2),vec3(.92,.29,.34),smoothstep(.19,.85,detail.y));
    float rim = smoothstep(.09,.47,detail.z)*(1.-cup)*smoothstep(.19,.62,detail.y);
    lit = mix(lit,vec3(1.,.93,.84),max(rim, smoothstep(.58,.93,edge)));
    lit = mix(lit,velvet + vec3(.09,.033,.02)*max(0.,lamp),cup);
  }
  if (part == BODY || part == FORELEG) {
    float sideLight = smoothstep(.35,.91,n.x)*smoothstep(.21,.85,edge)*smoothstep(269.,299.,p.x);
    lit = mix(lit, vec3(1.,.818,.698), sideLight*.86);
  }
  if (part == PAW || part == HIND_PAW) {
    float sun = smoothstep(.44,.9,n.y);
    vec3 ivory = part == HIND_PAW ? vec3(1.,.79,.66) : vec3(.96,.84,.83);
    float toe = smoothstep(9.,13.,p.x-(304.-sign(p.z)*6.));
    float seam = part == PAW ? toe*(1.-smoothstep(.0,.48,n.y)) : 0.;
    lit = mix(lit,ivory,sun*.62)*(1.-.24*seam);
    if (part == HIND_PAW) lit *= .73+.27*smoothstep(302.,342.,p.x);
    lit *= .51+.49*smoothstep(.15,5.5,p.y);
  }
  if (part == TAIL || part == HAUNCH || part == FORELEG || part == BODY) {
    lit *= .75+.25*smoothstep(-7.,16.,p.y);
  }
  if (part == BODY || part == HAUNCH) {
    float seam = position.y+.45*(position.x-237.)+detail.w*4.;
    float blend = (1.-smoothstep(3.,22.,abs(seam-65.)))*smoothstep(194.,222.,position.x)*(1.-smoothstep(264.,282.,position.x));
    vec3 flank = mix(vec3(.59,.47,.59),vec3(.445,.34,.47),smoothstep(233.,270.,position.x));
    lit = mix(lit,flank*fur*(1.+strand*.73+.065*detail.w),blend*.81);
  }
  if (part == BODY || part == FORELEG) {
    float socket = (1.-smoothstep(7.,23.,abs(p.x-288.)))*(1.-smoothstep(8.,26.,abs(p.y-73.+pose.w*9.)));
    float nearSide = smoothstep(0.,14.,p.z);
    vec3 shoulderCoat = mix(vec3(.33,.21,.33),vec3(.54,.42,.55),nearSide);
    lit = mix(lit,shoulderCoat,socket*.69);
  }
  if (part == CHEEK) {
    float crest = smoothstep(-8.,1.,position.y);
    lit = mix(lit, vec3(1.,.79,.65), crest*smoothstep(.55,.95,detail.y)*.86);
  }
  if (part == NOSE) lit = vec3(.095, .048, .125)+.065*max(sky, 0.);
  if (part == HIGHLIGHT) lit = vec3(.4, .31, .38);
  return lit;
}

void main() {
  float time = motion.x, breath = motion.y, sleep = motion.z, energy = motion.w;
  float look = pose.x, shoulder = pose.y, pitch = pose.z, bow = pose.w;
  float part = detail.x;
  vec3 p = position, n = normal;
  eyeUV = vec2(0.);
  vec3 fur = vec3(1.);
  float shadow = 1.;
  float twist = .46*shoulder;
  float jaw = stroke.x, extension = stroke.y, drag = stroke.z, pressure = stroke.w;
  float load = bend.x, neckTurn = bend.y, gaze = bend.z, gather = bend.w;
  float dip = grooming.x, pull = grooming.y, recoil = grooming.z, tipRipple = grooming.w;
  float brace = recovery.x, liftPaw = recovery.y, plant = recovery.z;
  float settle = smoothstep(.08,.76,sleep) + .222*load + .032*dip + .009*pull + .046*plant;
  float tuck = smoothstep(.15,.98,sleep);
  float reach = smoothstep(.0,.4,sleep);
  vec2 hip = vec2(239.,57.);
  vec2 withers = vec2(282.,112.);
  vec2 shift = vec2(-17.*reach-6.*load+5.*bow-7.*brace,-5.*settle-3.*load*(1.-bow));
  mat2 spine = rotation(-1.04*settle);
  vec2 shoulderPoint = hip + shift + spine*(withers-hip);
  mat2 lowerNeck = rotation(-.17*settle-.95*tuck-.98*bow-.147*dip-.026*pull);
  mat2 curlNeck = rotation(1.94*smoothstep(.03,.94,sleep)+1.755*neckTurn+.136*pull-.046*dip);
  vec3 skull = vec3(lowerNeck*vec2(28.,79.),0.);
  skull.xz = curlNeck*skull.xz;
  skull.xy += shoulderPoint;
  vec3 arch = vec3(-9.*neckTurn*(1.-bow),0.,-16.*bow+3.*dip-3.*pull);
  skull += arch;
  skull.z += 13.*look;
  vec3 chest = vec3(-4.*shoulder+breath*1.6, 3.5*breath-5.*shoulder, 9.*shoulder-6.*liftPaw+2.*plant);
  vec3 neck = vec3(2.*look, -2.*look, 14.*look);
  vec2 stepOffset = vec2(6.*recovery.w,13.*liftPaw);
  float strokeX = 265.-16.*drag;
  float yieldY = -1.6*pressure-1.5*pull+1.9*recoil;
  float yieldX = -2.8*pull;
  if (part == TAIL) {
    float u = detail.y;
    float base = smoothstep(.18,.58,u);
    float tip = smoothstep(.51,.96,u);
    float wave = sin(1.63*time-3.8*u+.42*sin(time*.8))*energy*(1.-gather);
    float lift = .23*tail.x + .055*shoulder + .12*gather + .034*wave;
    float curl = .38*tail.y - .31*tail.x + .13*tail.z + .085*wave + .14*tipRipple-.095*pull;
    mat2 tailBend = rotation(base*lift);
    mat2 flick = rotation(tip*curl);
    vec2 joint = vec2(249.,11.);
    vec2 root = vec2(196.,11.);
    p.xy = joint + flick*(p.xy-joint);
    p.xy = root + tailBend*(p.xy-root);
    n.xy = tailBend*flick*n.xy;
    p.x += base*(10.*gather-3.*shoulder) - tip*(2.*tail.y+1.5*wave);
    p.z += base*(10.*tail.x-15.*tail.y+3.*wave);
    p.y += base*(breath*.85+3.*gather) + detail.w*tip*(1.9*tail.z+.75*wave);
    p.x += tuck*tip*14.+(1.-base)*shift.x;
    p.y += tuck*(base*5.+tip*8.);
    p.z += tuck*base*14.;
    float tuft = smoothstep(186.,239.,p.x)*smoothstep(-6.,30.,p.y);
    p.xy += tuft*vec2(yieldX,yieldY);
    float dent = (1.-smoothstep(3.,16.,abs(p.x-strokeX-yieldX)))*smoothstep(23.,39.,p.y);
    p.y -= 3.6*dent*pressure;
    p.x -= 2.2*dent*pressure;
    float contact = min(0.,p.y+8.);
    p.y += contact/(1.-.19*contact)-contact;
    shadow = .92+.08*u-.23*dent*pressure;
  } else if (part == HAUNCH) {
    float hock = smoothstep(6.,38.,position.y)*(1.-smoothstep(269.,304.,position.x));
    float pelvis = smoothstep(45.,91.,position.y+.22*(position.x-237.));
    float knee = hock*(1.-pelvis);
    float side = sign(position.z);
    float flex = smoothstep(.02,.68,sleep);
    float roll = flex*(1.-tuck);
    vec2 thigh = p.xy + hock*shift;
    thigh.x += knee*(9.*flex+5.*roll+(6.+side)*load);
    thigh.y -= knee*(7.*flex+2.*load-.8*breath);
    p.xy = mix(thigh,hip+shift+spine*(p.xy-hip),pelvis);
    p.z += side*knee*(4.*roll+2.*load-3.*tuck);
    n.xy = rotation(-.35*flex-.14*load)*n.xy;
    shadow = .84+.05*n.y;
  } else if (part == FORELEG) {
    float upper = smoothstep(25.,112.,position.y);
    p += upper*chest;
    if (sleep > 0. || load > 0. || neckTurn > 0.) {
      float foot = 304.-sign(position.z)*6.;
      float lead = position.z > 0. ? .0 : .065;
      float fold = smoothstep(.085+lead,.76+lead,sleep)+load*(.27+lead);
      vec2 pad = vec2(foot,8.);
      vec2 wrist = pad + rotation(1.12*fold)*vec2(-1.,13.);
      vec2 shoulderJoint = shoulderPoint + vec2(foot-294.,0.);
      vec2 axis = shoulderJoint-wrist;
      vec2 perpendicular = normalize(vec2(-axis.y,axis.x));
      vec2 elbow = wrist + .5*axis + perpendicular*sqrt(max(0.,47.*47.-.25*dot(axis,axis)));
      float y = position.y;
      vec2 pastern = wrist-pad;
      vec2 forearm = elbow-wrist;
      vec2 arm = shoulderJoint-elbow;
      vec2 center = pad + min(1.,(y-8.)/13.)*pastern
                   + clamp((y-21.)/44.,0.,1.)*forearm + max(0.,(y-65.)/48.)*arm;
      vec2 direction = mix(normalize(pastern),normalize(forearm),smoothstep(11.,33.,y));
      direction = normalize(mix(direction,normalize(arm),smoothstep(51.,80.,y)));
      mat2 joint = mat2(direction.y,-direction.x,direction.x,direction.y);
      float offset = position.x-foot+smoothstep(8.,21.,y)+6.*smoothstep(21.,65.,y)+5.*smoothstep(65.,113.,y);
      float weight = max(smoothstep(.0,.25,sleep),smoothstep(.0,.85,load))*smoothstep(6.,16.,y);
      p.xy = mix(p.xy,center+joint*vec2(offset,0.),weight);
      float socket = bow*smoothstep(57.,110.,y);
      p.xy -= socket*vec2(23.,10.);
      p.z *= 1.-socket*.54;
      n.xy = mix(n.xy,joint*n.xy,weight);
    }
    float wrist = 1.-smoothstep(15.,65.,position.y);
    if (position.z > 0.) {
      p.xy += wrist*stepOffset;
      p.x -= liftPaw*6.*smoothstep(10.,32.,position.y)*wrist;
    } else {
      p.x -= 4.*smoothstep(7.,28.,position.y)*wrist*liftPaw;
    }
    float join = smoothstep(46.,88.,position.y);
    n = normalize(mix(n,vec3(.18,-.34,sign(p.z)),join*.79));
    shadow = .92-.2*step(p.z,0.)-.13*join;
  } else if (part == PAW || part == HIND_PAW) {
    if (part == PAW && position.z > 0.) {
      p.xy = vec2(298.,8.) + stepOffset + rotation(-.19*liftPaw)*(p.xy-vec2(298.,8.));
    }
    if (part == HIND_PAW) {
      float heel = smoothstep(4.,18.,position.y)*(1.-smoothstep(305.,330.,position.x));
      p.xy += heel*vec2(-4.*reach+bow,-2.*settle);
    }
    shadow = part == HIND_PAW ? .94 : .94-.23*step(p.z,0.);
    p.y = max(0.,p.y);
  } else if (part == BODY) {
    float upper = smoothstep(38., 138., p.y);
    float collar = smoothstep(94., 190., p.y);
    mat2 spin = rotation(twist*upper+look*.53*collar);
    p.xz = spin*(p.xz-vec2(299., 0.))+vec2(299., 0.);
    n.xz = spin*n.xz;
    p += upper*chest+collar*neck;
    float ruff = smoothstep(78.,112.,position.y)*(1.-smoothstep(153.,178.,position.y));
    float layer = sin(position.y*.29+position.x*.16+abs(position.z)*.11);
    float fluff = ruff*(1.-bow*.78);
    float trail = detail.w*(.68+.32*layer);
    float expansion = fluff*(3.1*breath + 1.9*layer + trail*(2.1+2.2*ruffBreath));
    p.xz += n.xz*expansion;
    p.y += fluff*(1.6*breath+trail*(2.1*ruffBreath-1.));
    if (sleep > 0. || load > 0. || neckTurn > 0.) {
      float back = smoothstep(25.,98.,position.y);
      float throat = smoothstep(91.,173.,position.y);
      float bibFold = bow*smoothstep(279.,356.,position.x)*smoothstep(67.,122.,position.y);
      p.x -= bibFold*19.;
      p.y -= bibFold*3.;
      vec2 rib = hip + shift + spine*(p.xy-hip);
      vec2 hind = p.xy + shift*smoothstep(13.,52.,position.y);
      vec3 scruff = vec3(lowerNeck*(p.xy-withers),p.z);
      scruff.xz = curlNeck*scruff.xz;
      scruff.xy += shoulderPoint;
      scruff += arch*throat;
      p.xy = mix(hind,rib,back);
      p = mix(p,scruff,throat);
      p.y = max(4.,p.y);
      n.xy = mix(n.xy,spine*n.xy,back);
      vec3 mane = vec3(lowerNeck*normal.xy,normal.z);
      mane.xz = curlNeck*mane.xz;
      n = normalize(mix(n,mane,throat));
    }
    float shoulderFur = smoothstep(58.,82.,position.y)*(1.-smoothstep(92.,114.,position.y));
    float bibEdge = shoulderFur*smoothstep(260.,298.,position.x);
    p.y -= bibEdge*(4.+detail.w*4.);
    float edgeRoll = bow*smoothstep(295.,350.,p.x)*smoothstep(66.,91.,position.y);
    float underChest = bow*smoothstep(274.,330.,p.x)*(1.-smoothstep(68.,114.,p.y));
    p.x -= edgeRoll*(14.+detail.w*3.)+underChest*11.;
    p.y += edgeRoll*(8.+detail.w*3.)-underChest*1.5;
    p.z += bibEdge*normal.z*5.;
    float belly = (1.-smoothstep(66., 119., position.y))*smoothstep(228., 279., position.x);
    float foldedRuff = bow*smoothstep(290.,327.,p.x)*smoothstep(68.,100.,p.y);
    n = normalize(mix(n,vec3(.62,.04,.78),foldedRuff));
    float jaw = smoothstep(143., 175., position.y)*(1.-.55*settle);
    shadow = .865+.14*upper-.41*jaw-.31*belly;
    float hem = position.y+.62*(position.x-291.)+3.*sin(position.x*.35+position.z*.21);
    float bib = 1.-smoothstep(2., 9., abs(hem-139.));
    shadow -= .18*bib;
    shadow -= .13*(1.-smoothstep(0., 8., abs(hem-119.)));
  } else {
    if (part == EAR) {
      float side = sign(p.z);
      float flick = side>0.?ears.x:ears.y;
      vec3 hinge = vec3(-6.,15.,side*20.);
      mat2 swivel = rotation(side*(.33*flick-.08*sleep+.15*bow));
      mat2 lean = rotation((.29-.18*sleep)*flick+.12*sleep+.4*bow);
      mat2 splay = rotation(side*((.24+.20*sleep)*flick+.19*sleep+.19*bow));
      p -= hinge;
      p.xz = swivel*p.xz;
      p.xy = lean*p.xy;
      p.yz = splay*p.yz;
      p += hinge;
      n.xz = swivel*n.xz;
      n.xy = lean*n.xy;
      n.yz = splay*n.yz;
    }
    if (part == CHEEK) {
      n = normalize(vec3(.08, .11 + .42*normal.y*sign(p.z), sign(p.z)));
      shadow = .72+.35*smoothstep(-12.,1.,position.y);
    }
    if (part == EYE) {
      float openEye = 1.-ears.z;
      float aperture = .24+.76*openEye;
      p.y += aperture*detail.z;
      p.z += aperture*detail.w + sign(p.z)*ears.z*.28;
      eyeUV = vec2((detail.y-.53)*19.+sign(p.z)*(shoulder-look)*2.,detail.z*aperture-1.);
    }
    if (part == FACE) {
      float mandible = smoothstep(25.,49.,p.x)*smoothstep(9.,15.,-p.y);
      p.y -= jaw*5.2*mandible;
      p.x -= jaw*1.5*mandible;
      float eye = length((vec3(p.x, p.y, abs(p.z))-vec3(27., 4., 17.))/vec3(11., 8., 12.));
      shadow = 1.-(.4-.28*ears.z)*(1.-smoothstep(.2, 1.25, eye))-.08*smoothstep(0., 35., -p.y);
      float jawBlend = .66*smoothstep(5., 29., -p.y)*(1.-smoothstep(0., 27., p.x));
      n = normalize(mix(n, normalize(vec3(-.2, .0, 1.)), jawBlend));
    }
    mat2 tilt = rotation(.06*look*sin(time*1.55)-.085*tuck-.085*gaze+.14*pull-.05*dip);
    mat2 lift = rotation(pitch);
    mat2 turn = rotation(mix(.26,1.570796,look)+2.05*gaze+.18*pull-.06*dip+1.68*smoothstep(.22,.96,sleep));
    if (part == TONGUE) p = vec3(47.,-11.-2.*jaw,2.);
    p.yz = tilt*p.yz;
    n.yz = tilt*n.yz;
    p.xy = lift*p.xy;
    n.xy = lift*n.xy;
    p.xz = turn*p.xz;
    n.xz = turn*n.xz;
    p += skull+neck+chest;
    p.y -= tuck*breath*2.4;
    if (part == TONGUE) {
      float u = position.x;
      vec3 target = vec3(strokeX+yieldX,36.3+breath*.85+yieldY,76.);
      vec3 handle = mix(p,target,.5)+vec3(-1.-2.*drag,-5.+3.*drag,6.);
      vec3 path = mix(mix(p,handle,u),mix(handle,target,u),u);
      vec3 tangent = normalize(mix(handle-p,target-handle,u));
      vec3 across = normalize(cross(tangent,vec3(0.,0.,1.)));
      vec3 thickness = cross(across,tangent);
      p = mix(p,path + across*position.z + thickness*position.y,extension);
    }
  }
  if (part == FACE) {
    float ruff = detail.w*smoothstep(6., 21., -position.y)*(1.-smoothstep(4., 25., position.x));
    p.y -= ruff*3.;
    p.z += ruff*2.;
  }
  pigment = part < EYE || part == PAW || part == HIND_PAW || part == FORELEG ? .62 : 0.;
  brush = position.xy + position.z*vec2(.36,.21);
  if (part == EYE) pigment = -1.;
  if (part == FACE || part == CHEEK) {
    brush = vec2(position.y+.25*position.x, position.x+.6*abs(position.z));
    pigment = .65-.43*smoothstep(9.,32.,position.x);
  } else if (part == TAIL) {
    brush = vec2(position.y+.43*position.x, position.x-.38*position.z);
    pigment = .51;
  } else if (part == BODY) {
    brush.x -= .51*position.y;
    pigment *= .86;
  } else if (part == HAUNCH) {
    brush.x += .44*position.y;
    pigment = .38;
  }
  color = part == EYE ? vec3(.09,.035,.115) : shadeFur(part, p, n, fur, shadow);
  if (part == TONGUE) {
    color = mix(vec3(.47,.055,.15),vec3(.97,.41,.49),smoothstep(.05,.69,position.x));
    color += .08*smoothstep(.1,1.8,abs(position.z))-.16*smoothstep(2.,4.5,abs(position.z));
  }
  gl_Position = vec4((p.x-264.)/160., (p.y-144.)/192., -p.z/220., 1.);
}
