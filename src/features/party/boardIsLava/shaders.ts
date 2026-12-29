// The two textures are authored in display space. Keep the hot end of the
// gradient below white so the surface still has detail under the flashes.
export const groundVertex = /* glsl */ `
  varying vec2 world;
  void main() {
    world = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`;

export const groundFragment = /* glsl */ `
  uniform sampler2D crater;
  uniform sampler2D noiseMap;
  uniform highp float seconds;
  uniform vec4 impact;
  varying vec2 world;

  float field(vec2 p) { return texture2D(noiseMap, p).r; }
  vec3 molten(float heat) {
    vec3 c = mix(vec3(.51,.093,.041), vec3(.818,.221,.062), smoothstep(.01,.38,heat));
    c = mix(c, vec3(.971,.418,.078), smoothstep(.32,.57,heat));
    c = mix(c, vec3(1.,.66,.102), smoothstep(.47,.79,heat));
    return mix(c, vec3(1.,.926,.221), smoothstep(.70,1.04,heat));
  }
  void main() {
    vec2 p = world;
    float r = length(p);
    vec2 uv = p/6.4 + .5;
    highp float t = seconds;
    float pulse = field(.28*p + t*vec2(.045,-.066));
    vec2 shimmer = (pulse-.5)*vec2(.002,-.0012)*(1.-smoothstep(1.4,2.,r));
    vec4 rim = texture2D(crater, uv+shimmer);
    float edge = 1. - smoothstep(2.77,3.19,max(abs(p.x),abs(p.y)));
    vec3 color = rim.rgb * (.61 + .21*pulse);
    if (rim.a < .999 && edge > .0) {
      // Advect coarse convection cells and a faster skin of cooling slag
      // along different paths. The two flows never share a short loop.
      vec2 q = p*vec2(.242,.376);
      vec2 shift = vec2(pulse,field(.23*p - t*vec2(.025,.037))) - .5;
      q += shift*.107;
      float warm = field(q + vec2(.026,-.017)*t);
      float cool = field(q.yx*1.41 + vec2(-.021,.013)*t);
      float flecks = field(p*1.86 + .127*shift - t*vec2(.041,.032));
      float skin = field(p*4.6 + shift*.14 + vec2(.048,-.057)*t);
      float heat = .554 + (warm-.5)*.78 + (cool-.5)*.49 + (flecks-.5)*.164 + (skin-.5)*.085;
      heat += .14*smoothstep(.58,.71,flecks)*smoothstep(.45,.57,warm);
      heat -= .09*smoothstep(1.15,1.46,r);
      heat += .24*smoothstep(1.42,1.66,r);

      float splash = max(0.,1. - impact.z*1.48)*impact.w;
      if (splash > .0) {
        float d = distance(p,impact.xy);
        heat += splash*(.73*exp(-abs(d-impact.z*.54)*35.) + .42*exp(-d*9.));
      }
      vec3 lava = molten(heat);
      color = mix(lava, color, rim.a);
    }
    // A soft veil above the rocks and occasional reflected fire.
    float veil = field(p*.194 - vec2(.039,.015)*t);
    vec3 ash = vec3(.108,.070,.034)*smoothstep(.51,.96,veil);
    color += ash * smoothstep(1.26,1.99,r);
    color += vec3(.122,.032,.006)*(1. - smoothstep(1.24,1.96,r))*pulse*rim.a;
    gl_FragColor = vec4(mix(vec3(.029,.021,.029), color,edge),1.);
  }
`;

export const stoneVertex = /* glsl */ `
  attribute vec4 tile;
  uniform float sink[21];
  varying vec2 coord;
  varying vec4 bed;
  varying vec3 face;
  varying float melt;
  void main() {
    coord = position.xy;
    bed = tile;
    face = normal;
    melt = sink[int(tile.x)];
    vec3 pos = position;
    float tilt = (1. - cos(melt*3.141593))*.5;
    pos.z -= tilt*(.034 + .042*length(coord));
    pos.xy *= 1. - tilt*.025;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos,1.);
  }
`;

export const stoneFragment = /* glsl */ `
  uniform sampler2D noiseMap;
  uniform float seconds;
  uniform vec4 impact;
  uniform vec4 shadows[3];
  uniform int shadowCount;
  varying vec2 coord;
  varying vec4 bed;
  varying vec3 face;
  varying float melt;
  void main() {
    if (melt >= 1.) discard;
    vec2 p = coord;
    float grain = texture2D(noiseMap,p*1.5).r;
    float fine = texture2D(noiseMap,p*6.2).r;
    float r = length(p);
    float split = .0;
    if (melt > .0) {
      float limit = mix(-.28,1.23,melt);
      float rock = grain*.64 + fine*.24 + texture2D(noiseMap,p*.6).r*.12;
      if (rock < limit) discard;
      split = 1. - smoothstep(.0,.075,rock-limit);
    }
    float light = texture2D(noiseMap,p*.35 + seconds*vec2(.033,-.027)).r;
    float angle = bed.x*.314159265;
    vec2 axis = vec2(sin(angle),cos(angle));
    float side = .15643447*dot(p,axis) - .98768834*abs(dot(p,vec2(axis.y,-axis.x)));
    float radial = min(r-bed.y,bed.z-r);
    bool bull = bed.x > 19.5;
    if (bull) {
      side = .4;
      if (bed.y == 0.) radial = bed.z - r;
    }
    float seam = bull ? radial : min(side,1.-r);
    float border = min(seam,radial);
    vec3 c = mix(vec3(.203,.167,.195),vec3(.361,.32,.334),mod(bed.x,2.));
    if (bull) c = bed.y == 0. ? vec3(.475,.159,.079) : vec3(.229,.16,.179);
    c += vec3(.085,.094,.094)*(grain-.5) + .055*(fine-.5);
    c += vec3(.021,.017,.025)*(p.y-p.x);
    c *= 1. - .51*exp(-radial*103.);
    c += vec3(.036,.024,.038)*bed.w;
    c += vec3(.165,.137,.116)*dot(face.xy,vec2(-.72,.69));
    c *= .72 + .28*max(.0,face.z);
    // Warm bounce light along the broken edges, cooler shadow at a wire.
    c += vec3(.35,.122,.022)*(.37+light)*exp(-max(.0,seam)*122.);
    c += vec3(.094,.029,.006)*exp(-max(.0,seam)*19.);
    c += vec3(.134,.061,.014)*pow(1.-r,2.)*(.6+light);
    c += vec3(.046,.032,.029)*(1. - smoothstep(.004,.018,border));
    if (bull) c += vec3(.48,.196,.034)*exp(-radial*195.);
    for (int i=0; i<3; i++) {
      if (i>=shadowCount) break;
      vec2 offset = p-shadows[i].xy;
      vec2 shaft = shadows[i].zw;
      float h = clamp(dot(offset,shaft)/max(.001,dot(shaft,shaft)),.0,1.);
      float spread = .017 + .043*h + .025*smoothstep(.64,.95,h);
      float shade = 1. - smoothstep(.0,spread,length(offset-shaft*h));
      c *= 1. - shade*mix(.57,.13,h);
    }
    if (impact.z < .39) {
      float d = distance(p,impact.xy);
      float flash = (1. - smoothstep(.0,.39,impact.z))*exp(-d*11.);
      c += vec3(1.,.63,.24)*flash;
      c += vec3(.89,.41,.13)*exp(-abs(d-impact.z*.76)*107.)*max(0.,1.-impact.z*2.7);
    }
    gl_FragColor = vec4(mix(c,vec3(1.,.84,.36),split),1.);
  }
`;
