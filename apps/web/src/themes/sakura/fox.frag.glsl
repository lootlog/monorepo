#version 300 es
precision highp float;
in vec3 color;
in vec2 brush;
in vec2 eyeUV;
uniform vec3 ears;
flat in float pigment;
out vec4 pixel;

float grain(vec2 cell) {
  vec3 p = fract(cell.xyx * vec3(.1031, .1030, .0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.x+p.y)*p.z);
}

float wash(vec2 uv) {
  vec2 cell = floor(uv);
  vec2 t = smoothstep(vec2(.0), vec2(1.), fract(uv));
  return mix(mix(grain(cell), grain(cell+vec2(1,0)), t.x),
             mix(grain(cell+vec2(0,1)), grain(cell+vec2(1,1)), t.x), t.y);
}

void main() {
  vec3 paint = color;
  if (pigment < 0.) {
    float iris = 1.-smoothstep(3.,4.,length(eyeUV));
    float pupil = 1.-smoothstep(1.3,2.4,length(eyeUV*vec2(1.2,.72)));
    float light = 1.-smoothstep(1.25,2.3,length(eyeUV-vec2(-.8,1.65)));
    vec3 amber = mix(vec3(.88,.4,.14),vec3(.29,.1,.16),smoothstep(-2.,1.,eyeUV.y));
    paint = mix(color,amber,iris*(1.-pupil)*(1.-ears.z));
    paint = mix(paint,vec3(1.,.98,.86),light*(1.-ears.z));
  } else if (pigment > 0.) {
    float base = wash(brush / vec2(11., 19.));
    float stroke = wash(brush / vec2(4., 13.) + vec2(base*1.6, 0.));
    float dry = smoothstep(.49, .68, stroke + .36*(base-.5));
    float tone = pigment*(.12*(base-.5)+.07*(dry-.45)+.055*(stroke-.5));
    paint += tone * vec3(1., .78, .54);
  }
  pixel = vec4(paint, 1.);
}
