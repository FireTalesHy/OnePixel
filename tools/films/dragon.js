// Le dragon du 7 : sept sphères s'allument, un dragon de nacre en jaillit, s'enroule autour des nuages, puis vient nous regarder en face.
// Modèle sculpté par une fonction de distance, converti en triangles, éclairé en WebGL. Rendu image par image (voir rendu.cjs).
const { sin, cos, abs, min, max, PI, sqrt, hypot, floor, pow, exp } = Math;
const TAU = PI * 2, cl = (x, a = 0, b = 1) => max(a, min(b, x)), mix = (a, b, k) => a + (b - a) * k, sm = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const V = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: (a) => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)] };
let seed = 7; const rnd = (a = 0, b = 1) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return a + (seed / 4294967296) * (b - a); };

// ---------- sculpture de la tête ----------
export const smin = (a, b, k) => { const h = cl(0.5 + (0.5 * (b - a)) / k); return mix(b, a, h) - k * h * (1 - h); };
export const ell = (p, c, r) => { const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2], k = hypot(x, y, z); return (k - 1) * min(...r); };
export const cap = (p, a, b, ra, rb) => { const ab = V.sub(b, a), ap = V.sub(p, a), h = cl(V.dot(ap, ab) / V.dot(ab, ab)); return hypot(ap[0] - ab[0] * h, ap[1] - ab[1] * h, ap[2] - ab[2] * h) - mix(ra, rb, h); };
export const chain = (p, pts, ra, rb) => { let d = 9; for (let i = 0; i < pts.length - 1; i++) d = min(d, cap(p, pts[i], pts[i + 1], mix(ra, rb, i / (pts.length - 1)), mix(ra, rb, (i + 1) / (pts.length - 1)))); return d; };
// matières : 0 écailles · 1 or · 2 ivoire · 3 œil · 4 gueule · 5 ventre clair
function headTop(P) {
  const p = [abs(P[0]), P[1], P[2]]; let d = ell(p, [0, 0.22, -0.4], [0.74, 0.6, 0.85]);
  d = smin(d, cap(p, [0, 0.12, 0.2], [0, -0.02, 1.2], 0.42, 0.31), 0.22);
  d = smin(d, ell(p, [0.18, 0.1, 1.33], [0.2, 0.17, 0.2]), 0.1);
  d = smin(d, cap(p, [0.3, -0.16, 0.2], [0.24, -0.17, 1.25], 0.16, 0.11), 0.1);            // lèvre
  d = smin(d, ell(p, [0.56, -0.02, -0.12], [0.34, 0.36, 0.42]), 0.16);                     // joue
  d = smin(d, chain(p, [[0.13, 0.36, 0.72], [0.3, 0.5, 0.56], [0.52, 0.62, 0.34], [0.84, 0.9, -0.12]], 0.1, 0.045), 0.07); // arcade
  d = smin(d, cap(p, [0, 0.36, 0.95], [0, 0.6, 0.1], 0.07, 0.12), 0.12);                   // arête du nez
  for (let k = 0; k < 4; k++) d = smin(d, ell(p, [0, 0.4 + k * 0.045, 0.92 - k * 0.2], [0.1, 0.06, 0.05]), 0.05); // plis
  d = -smin(-d, ell(p, [0.45, 0.4, 0.4], [0.2, 0.13, 0.16]), 0.05);                        // orbite
  d = max(d, -ell(p, [0.19, 0.13, 1.5], [0.07, 0.05, 0.1]));                               // narine
  d = max(d, -(P[1] + 0.27 + 0.05 * sin(P[2] * 5)) * 1.0 + (P[2] < -0.05 ? -9 : 0));       // plafond de la gueule
  let m = P[1] < -0.2 && P[2] > 0 && p[0] < 0.26 ? 4 : 0;
  const put = (e, mm, k = 0.02) => { if (e < d) m = mm; d = smin(d, e, k); };
  for (let k = 0; k < 4; k++) put(chain(p, [[0.62, 0.15 - k * 0.2, -0.3], [1.0 + k * 0.03, 0.32 - k * 0.26, -0.62], [1.42 - k * 0.1, 0.62 - k * 0.36, -0.82]], 0.13, 0.015), 0, 0.07); // collerette
  put(chain(p, [[0.36, 0.68, -0.4], [0.5, 1.1, -0.72], [0.62, 1.6, -0.86], [0.88, 2.1, -0.72], [0.92, 2.5, -0.5]], 0.15, 0.02), 1, 0.04); // bois
  put(chain(p, [[0.54, 1.25, -0.78], [0.9, 1.5, -0.6], [1.12, 1.86, -0.5]], 0.09, 0.015), 1, 0.04);
  put(chain(p, [[0.66, 1.72, -0.84], [0.5, 2.0, -1.1], [0.52, 2.35, -1.15]], 0.07, 0.015), 1, 0.04);
  put(cap(p, [0, 0.62, 0.3], [0, 0.98, 0.2], 0.1, 0.01), 1, 0.04);                          // corne frontale
  const T = [[0.21, 1.34, 0.3, 0.07], [0.1, 1.42, 0.16, 0.045], [0.28, 1.12, 0.15, 0.05], [0.3, 0.94, 0.2, 0.055], [0.32, 0.74, 0.14, 0.05], [0.34, 0.55, 0.13, 0.045], [0.36, 0.36, 0.11, 0.04]];
  for (const [x, z, l, r] of T) put(cap(p, [x, -0.2, z], [x + 0.01, -0.24 - l, z + 0.03], r, 0.008), 2, 0.012);
  const eye = ell(p, [0.45, 0.38, 0.33], [0.17, 0.15, 0.15]); if (eye < d) { d = eye; m = 3; }
  return [d, m];
}
function headJaw(P) { // pivote autour de (0, -0.25, -0.2)
  const p = [abs(P[0]), P[1], P[2]]; let d = cap([p[0] * 0.8, p[1], p[2]], [0, -0.42, -0.2], [0, -0.45, 1.12], 0.26, 0.19), m = 0;
  d = smin(d, cap(p, [0.4, -0.3, -0.3], [0.22, -0.42, 0.6], 0.2, 0.12), 0.14);
  d = max(d, P[1] + 0.33 - 0.02 * sin(P[2] * 6) + (P[2] < 0 ? -0.4 : 0)); d = -smin(-d, ell(p, [0, -0.28, 0.55], [0.16, 0.09, 0.62]), 0.04);
  if (P[1] > -0.4 && p[0] < 0.17 && P[2] > 0) m = 4;
  const put = (e, mm, k) => { if (e < d) m = mm; d = smin(d, e, k); };
  for (const [x, z, l, r] of [[0.16, 1.22, 0.24, 0.055], [0.2, 1.0, 0.13, 0.045], [0.22, 0.82, 0.16, 0.048], [0.24, 0.62, 0.12, 0.042], [0.26, 0.42, 0.1, 0.04]]) put(cap(p, [x, -0.38, z], [x + 0.015, -0.34 + l, z + 0.02], r, 0.008), 2, 0.012);
  put(chain(p, [[0, -0.36, 0.1], [0, -0.3, 0.6], [0, -0.3, 1.0]], 0.1, 0.05), 4, 0.02);
  for (const [x, z, l] of [[0, 1.2, 0.5], [0.12, 1.05, 0.36], [0.2, 0.75, 0.3], [0.28, 0.4, 0.28]]) put(chain(p, [[x, -0.55, z], [x * 1.2, -0.6 - l * 0.6, z - 0.05], [x * 1.3, -0.6 - l, z + 0.1]], 0.08, 0.008), 1, 0.04); // barbiche
  return [d, m];
}
/** Fonction de distance → triangles (« surface nets »). */
export function nets(f, lo, hi, n) {
  const s = (hi[0] - lo[0]) / n, N = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / s) + 1), g = new Float32Array(N[0] * N[1] * N[2]), id = (x, y, z) => x + N[0] * (y + N[1] * z);
  for (let z = 0; z < N[2]; z++) for (let y = 0; y < N[1]; y++) for (let x = 0; x < N[0]; x++) g[id(x, y, z)] = f([lo[0] + x * s, lo[1] + y * s, lo[2] + z * s])[0];
  const vi = new Int32Array(g.length).fill(-1), pos = [], nor = [], mat = [], idx = [];
  for (let z = 0; z < N[2] - 1; z++) for (let y = 0; y < N[1] - 1; y++) for (let x = 0; x < N[0] - 1; x++) {
    let c = 0, a = [0, 0, 0]; const v = []; for (let k = 0; k < 8; k++) v.push(g[id(x + (k & 1), y + ((k >> 1) & 1), z + (k >> 2))]);
    for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) { const j = i | b; if (j === i || v[i] < 0 === v[j] < 0) continue; const t = v[i] / (v[i] - v[j]), q = [i & 1, (i >> 1) & 1, i >> 2]; q[b >> 1] = t; a = V.add(a, q); c++; }
    if (!c) continue;
    const p = [lo[0] + (x + a[0] / c) * s, lo[1] + (y + a[1] / c) * s, lo[2] + (z + a[2] / c) * s], e = 0.012, q = f(p);
    vi[id(x, y, z)] = pos.length / 3; pos.push(...p); mat.push(q[1]);
    nor.push(...V.norm([0, 1, 2].map((k) => { const A = [...p], B = [...p]; A[k] += e; B[k] -= e; return f(A)[0] - f(B)[0]; })));
  }
  for (let z = 1; z < N[2] - 1; z++) for (let y = 1; y < N[1] - 1; y++) for (let x = 1; x < N[0] - 1; x++) {
    const a = g[id(x, y, z)] < 0, quad = (p, q, r, t) => (a ? idx.push(p, q, r, p, r, t) : idx.push(p, r, q, p, t, r));
    if (a !== g[id(x + 1, y, z)] < 0) quad(vi[id(x, y - 1, z - 1)], vi[id(x, y, z - 1)], vi[id(x, y, z)], vi[id(x, y - 1, z)]);
    if (a !== g[id(x, y + 1, z)] < 0) quad(vi[id(x - 1, y, z - 1)], vi[id(x - 1, y, z)], vi[id(x, y, z)], vi[id(x, y, z - 1)]);
    if (a !== g[id(x, y, z + 1)] < 0) quad(vi[id(x - 1, y - 1, z)], vi[id(x, y - 1, z)], vi[id(x, y, z)], vi[id(x - 1, y, z)]);
  }
  return { pos, nor, mat, uv: mat.flatMap((m, i) => (m === 3 ? [abs(pos[i * 3]) - 0.45, pos[i * 3 + 1] - 0.38] : [pos[i * 3] * 5.5 + pos[i * 3 + 1] * 2 + 90, pos[i * 3 + 2] * 5.5 - pos[i * 3 + 1] * 3 + 90])), idx };
}

// ---------- WebGL ----------
const VS = `#version 300 es
in vec3 p;in vec3 n;in vec2 uv;in float m;uniform mat4 vp,md;out vec3 P,N;out vec2 U;flat out float M;
void main(){vec4 w=md*vec4(p,1.);P=w.xyz;N=mat3(md)*n;U=uv;M=m;gl_Position=vp*w;}`;
const FS = `#version 300 es
precision highp float;in vec3 P,N;in vec2 U;flat in float M;uniform vec3 eye,glowP;uniform float t,bolt,wake,glow;out vec4 o;
vec3 hue(float h){return .5+.5*cos(6.283*(h+vec3(0.,.33,.67)));}
void main(){vec3 n=normalize(N),v=normalize(eye-P);if(dot(n,v)<0.)n=-n;vec3 base=vec3(.8);float spec=.6,sh=40.;float irid=0.;
 if(M>5.5){float k=fract(U.x*.37);base=hue(.55+k*.45+U.y*.02+t*.05)*.75+.25;irid=.5;spec=.5;sh=18.;}
 else if(M<.5||M>4.5){ // écailles de nacre
  vec2 g=U*vec2(1.,1.);float r=floor(g.y);g.x+=.5*mod(r,2.);vec2 c=fract(g)-vec2(.5,.15);float d=length(c*vec2(1.,.9));float e=smoothstep(.62,.45,d);
  float ridge=smoothstep(.08,.0,abs(d-.5));base=mix(vec3(.16,.2,.42),vec3(.78,.86,1.),e*(.55+.45*(1.-c.y)));base*=1.-.5*ridge;irid=.75*e;sh=70.;spec=1.1;
  if(U.x>60.){base=mix(base,vec3(.56,.66,.9),.6)*.82;irid*=.7;spec=.7;}
  if(M>4.5){float s=fract(U.y*.5);base=mix(vec3(.98,.86,.62),vec3(.62,.42,.28),smoothstep(.82,1.,s));irid=.12;}}
 else if(M<1.5){base=mix(vec3(.75,.42,.08),vec3(1.,.86,.42),.5+.5*sin(P.y*9.+P.z*7.));spec=1.8;sh=50.;}
 else if(M<2.5){base=vec3(1.,.97,.88);}
 else if(M<3.5){base=vec3(.05,.02,.0);}
 else {base=vec3(.42,.05,.09);}
 vec3 L1=normalize(vec3(.45,.8,.55)),L2=normalize(vec3(-.8,.1,-.5));float dif=max(dot(n,L1),0.);dif=mix(dif,smoothstep(.15,.55,dif),.5);
 float f=pow(1.-max(dot(n,v),0.),3.);vec3 c=base*(vec3(.13,.14,.26)+dif*vec3(1.,.95,.86)+max(dot(n,L2),0.)*vec3(.35,.2,.7));
 c+=spec*pow(max(dot(n,normalize(L1+v)),0.),sh);c+=f*mix(vec3(.35,.55,1.),hue(U.y*.04+t*.08+dot(n,v)*.6),.7)*1.1;
 c+=irid*hue(dot(n,v)*1.1+U.y*.025+t*.05)*.28*(.35+dif);
 vec3 q=glowP-P;float a=glow/(1.+dot(q,q)*.22);c+=base*a*vec3(1.,.82,.5)*max(dot(n,normalize(q)),.1);
 c+=base*bolt*vec3(.7,.75,1.)*(.4+max(dot(n,normalize(vec3(-.4,.9,-.1))),0.));
 if(M>2.5&&M<3.5){vec2 e=vec2(0.);float d=length(U*vec2(1.,1.1)),pu=smoothstep(.02,.034,abs(U.x)+abs(U.y)*.12);vec3 ir=mix(vec3(1.,.85,.3),vec3(.95,.25,.05),smoothstep(.02,.15,d));c=ir*(.35+1.25*wake)*pu*(.8+.2*sin(atan(U.y,U.x)*22.))+pow(max(dot(n,normalize(L1+v)),0.),60.)*1.5;}
 if(M>3.5&&M<4.5)c+=vec3(1.,.45,.12)*wake*.35;
 float fog=exp(-max(0.,length(eye-P)-7.)*.028);o=vec4(mix(vec3(.02,.02,.06)+bolt*.12,c,fog),1.);}`;
const CVS = `#version 300 es
in vec2 q;uniform mat4 vp;uniform vec3 c,R,Up;uniform float s,a0;out vec2 U;void main(){float k=cos(a0),z=sin(a0);vec2 r=vec2(q.x*k-q.y*z,q.x*z+q.y*k);U=q;gl_Position=vp*vec4(c+(R*r.x+Up*r.y*.72)*s,1.);}`;
const CFS = `#version 300 es
precision highp float;in vec2 U;uniform sampler2D tx;uniform vec3 col,lit;uniform float al;out vec4 o;void main(){vec4 k=texture(tx,U*.5+.5);float a=k.a*al;o=vec4(mix(col,lit,clamp(k.r*1.15+U.y*.3,0.,1.))*a,a);}`;
export const M4 = {
  mul: (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; },
  persp: (f, asp, n, fr) => { const k = 1 / Math.tan(f / 2); return new Float32Array([k / asp, 0, 0, 0, 0, k, 0, 0, 0, 0, (fr + n) / (n - fr), -1, 0, 0, (2 * fr * n) / (n - fr), 0]); },
  look: (e, c, roll = 0) => { const z = V.norm(V.sub(e, c)), x = V.norm(V.cross([sin(roll), cos(roll), 0], z)), y = V.cross(z, x); return [new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, e), -V.dot(y, e), -V.dot(z, e), 1]), x, y]; },
  basis: (x, y, z, p, s = 1) => new Float32Array([x[0] * s, x[1] * s, x[2] * s, 0, y[0] * s, y[1] * s, y[2] * s, 0, z[0] * s, z[1] * s, z[2] * s, 0, p[0], p[1], p[2], 1]),
  id: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
};
/** Tube le long d'une suite de points, avec ses repères. mat(angle) choisit la matière. */
export function tube(out, pts, rad, sides, matOf, uk = 1, uv0 = 0) {
  const base = out.pos.length / 3; let len = uv0;
  for (let i = 0; i < pts.length; i++) {
    const { p, x, y } = pts[i], r = rad(i / (pts.length - 1)); if (i) len += hypot(...V.sub(p, pts[i - 1].p));
    for (let k = 0; k <= sides; k++) { const a = (k / sides) * TAU, c = cos(a), s = sin(a), n = [x[0] * c + y[0] * s, x[1] * c + y[1] * s, x[2] * c + y[2] * s]; out.pos.push(p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r); out.nor.push(...n); out.uv.push((k / sides) * 14 * uk, len * 4.2); out.mat.push(matOf(a)); }
  }
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < sides; k++) { const a = base + i * (sides + 1) + k, b = a + sides + 1; out.idx.push(a, b, a + 1, a + 1, b, b + 1); }
}
export const frames = (P, up) => P.map((p, i) => { const z = V.norm(V.sub(P[min(i + 1, P.length - 1)], P[max(i - 1, 0)])), y0 = typeof up === 'function' ? up(i) : up, x = V.norm(V.cross(y0, z)), y = V.cross(z, x); return { p, x, y, z }; });
export const fresh = () => ({ pos: [], nor: [], uv: [], mat: [], idx: [] });

export class Dragon {
  static T = { boom: 11.6, end: 16.5 };
  constructor(W, H) {
    this.W = W; this.H = H; this.cv = document.createElement('canvas'); this.cv.width = W; this.cv.height = H; const g = (this.g = this.cv.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true, alpha: true }));
    const prog = (v, f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); } return { p, u }; };
    this.body = prog(VS, FS); this.puff = prog(CVS, CFS);
    this.top = this.mesh(nets(headTop, [-1.6, -0.7, -1.4], [1.6, 2.6, 1.7], 104)); this.jaw = this.mesh(nets(headJaw, [-0.75, -1.4, -0.75], [0.75, 0.0, 1.5], 64)); this.dyn = this.mesh(fresh(), true);
    this.quad = g.createVertexArray(); g.bindVertexArray(this.quad); const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); const l = g.getAttribLocation(this.puff.p, 'q'); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, 2, g.FLOAT, false, 0, 0);
    this.tex = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, this.cloud()); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    // nuages : une colonne au centre (le dragon s'enroule autour), une mer en bas, quelques-uns devant
    this.puffs = [];
    for (let k = 0; k < 120; k++) { const y = rnd(3, 15.5), a = rnd(0, TAU), r = pow(rnd(), 0.6) * (1.7 + 0.5 * sin(y * 1.3)); this.puffs.push({ p: [cos(a) * r, y, sin(a) * r], s: rnd(1, 2), a: rnd(0, TAU), v: rnd(-0.1, 0.1), al: 0.62 }); }
    for (let k = 0; k < 70; k++) { const a = rnd(0, TAU), r = rnd(6, 17); this.puffs.push({ p: [cos(a) * r, rnd(1.2, 4) + (r - 6) * 0.12, sin(a) * r - 3], s: rnd(2, 4.2), a: rnd(0, TAU), v: rnd(-0.06, 0.06), al: 0.5 }); }
    for (let k = 0; k < 26; k++) { const s = k % 2 ? 1 : -1; this.puffs.push({ p: [s * rnd(3.2, 6.5), rnd(6.2, 13), rnd(1, 9)], s: rnd(1.1, 2.3), a: rnd(0, TAU), v: rnd(-0.08, 0.08), al: 0.5 }); }
    this.route(); this.strands = Array.from({ length: 120 }, (_, k) => ({ k: rnd(0.05, 0.3), a: rnd(-2.5, 2.5), back: rnd(-0.15, -1.1), l: rnd(1.4, 3.6), ph: rnd(0, TAU), w: rnd(0.05, 0.1) }));
  }
  cloud() { // une volute de nuage : des boules qui se fondent, avec un peu de bruit, éclairées par le haut
    const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n), B = Array.from({ length: 34 }, () => { const a = rnd(0, TAU), r = pow(rnd(), 0.7) * 0.5; return [cos(a) * r, sin(a) * r * 0.7, rnd(0.16, 0.34)]; });
    const hs = (a, b) => { const v = sin(a * 127.1 + b * 311.7) * 43758.5453; return v - floor(v); }, ns = (a, b) => { const i = floor(a), j = floor(b), u = sm(0, 1, a - i), v = sm(0, 1, b - j); return mix(mix(hs(i, j), hs(i + 1, j), u), mix(hs(i, j + 1), hs(i + 1, j + 1), u), v); }, fb = (a, b) => ns(a, b) * 0.5 + ns(a * 2.1, b * 2.1) * 0.3 + ns(a * 4.3, b * 4.3) * 0.2;
    const D = (u, v) => { let d = 0; for (const [a, b, r] of B) { const k = 1 - ((u - a) ** 2 + (v - b) ** 2) / (r * r); if (k > 0) d += k * k * 0.55; } return d; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = (i / n) * 2 - 1, v = (j / n) * 2 - 1, f = fb(u * 4 + 9, v * 4 + 9), d = max(0, D(u, v) - (f - 0.3) * 0.9), a = sm(0.02, 0.7, d) * sm(1, 0.8, hypot(u, v)), l = cl(0.62 + (D(u, v + 0.12) < d ? 0.2 : 0) - (D(u - 0.05, v - 0.16) - d) * 0.4 - v * 0.25 + (f - 0.5) * 0.5), q = (j * n + i) * 4; im.data[q] = im.data[q + 1] = im.data[q + 2] = l * 255; im.data[q + 3] = a * 255; }
    x.putImageData(im, 0, 0); return c;
  }
  mesh(d, dyn) {
    const g = this.g, vao = g.createVertexArray(); g.bindVertexArray(vao); const m = { vao, b: {}, dyn };
    for (const [k, n] of [['pos', 3], ['nor', 3], ['uv', 2], ['mat', 1]]) { const b = (m.b[k] = g.createBuffer()); g.bindBuffer(g.ARRAY_BUFFER, b); const l = g.getAttribLocation(this.body.p, { pos: 'p', nor: 'n', uv: 'uv', mat: 'm' }[k]); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, n, g.FLOAT, false, 0, 0); }
    m.e = g.createBuffer(); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, m.e); this.fill(m, d); return m;
  }
  fill(m, d) { const g = this.g; g.bindVertexArray(m.vao); for (const k of ['pos', 'nor', 'uv', 'mat']) { g.bindBuffer(g.ARRAY_BUFFER, m.b[k]); g.bufferData(g.ARRAY_BUFFER, new Float32Array(d[k]), g.DYNAMIC_DRAW); } g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, m.e); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint32Array(d.idx), g.DYNAMIC_DRAW); m.n = d.idx.length; }
  /** Le chemin : il sort du sol, monte en spirale autour des nuages, passe au-dessus, puis plonge vers nous. */
  route() {
    const K = []; for (let y = -34; y <= 2; y += 2) K.push([0, y, 0]);
    const turns = 2.6; for (let i = 1; i <= 42; i++) { const s = i / 42, a = -0.6 + s * turns * TAU, r = 3.5 * sm(0, 0.16, s); K.push([cos(a) * r, 2 + s * 11.2 + (1 - sm(0, 0.15, s)) * 0.4, sin(a) * r]); }
    const e = K[K.length - 1]; K.push([e[0] * 0.85 - 0.6, 14.4, e[2] - 1.5], [-1.4, 14.9, -2.2], [0.6, 14.4, 0.4], [1.0, 12.7, 3.0], [0.45, 11.2, 4.9], [0.0, 10.5, 6.4], [0, 10.3, 7.6]);
    const P = []; const cr = (a, b, c, d, t) => [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
    for (let i = 0; i < K.length - 1; i++) for (let j = 0; j < 24; j++) P.push(cr(K[max(0, i - 1)], K[i], K[i + 1], K[min(K.length - 1, i + 2)], j / 24)); P.push(K[K.length - 1]);
    const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + hypot(...V.sub(P[i], P[i - 1]))); this.P = P; this.L = L; this.len = L[L.length - 1]; this.s0 = L[P.findIndex((p) => p[1] > -0.5)];
  }
  on(s) { const { P, L } = this; s = cl(s, 0, this.len); let a = 0, b = L.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (L[m] <= s) a = m; else b = m; } return V.mix(P[a], P[b], (s - L[a]) / (L[b] - L[a] || 1)); }

  frame(t) {
    const g = this.g, { W, H } = this, out = fresh(), B = Dragon.T.boom;
    // tête le long du chemin
    const go = t < 3.6 ? 0 : t < 9.6 ? 0.9 * ((t - 3.6) / 6) + 0.0 : 0.9 + 0.1 * sm(9.6, 11.1, t), q = go < 0.9 ? 0.9 * (0.35 * (go / 0.9) + 0.65 * sm(0, 1, go / 0.9)) : go, h = mix(this.s0 - 2, this.len, q), LEN = 33;
    const breathe = sm(10.8, 11.6, t), wob = [0.1 * sin(t * 1.3) * breathe, 0.09 * sin(t * 1.9) * breathe, 0];
    // corps
    const n = 300, pts = []; for (let i = 0; i <= n; i++) { const s = h - LEN * (1 - i / n), p = this.on(s), k = (1 - i / n) * LEN, a = 0.16 * sm(1, 6, k) * (1 - breathe * 0.3), w = k * 0.9 - t * 4.2; pts.push(V.add([p[0] + a * sin(w), p[1] + a * 0.6 * cos(w * 0.8), p[2] + a * cos(w)], V.mul(wob, i / n))); }
    const upOf = (i) => { const p = pts[i], z = V.norm(V.sub(pts[min(i + 1, n)], pts[max(i - 1, 0)])), rad = V.norm([p[0], 0, p[2] + 0.001]), hz = 1 - abs(z[1]); return V.norm(V.add(V.mul(rad, 1 - 0.8 * hz), [0, 1.2 * hz + 0.02, 0])); };
    const F = frames(pts, upOf), R = (s) => (s < 0.12 ? mix(0.02, 0.3, pow(s / 0.12, 0.8)) : mix(0.3, 0.6, sm(0.12, 0.5, s)) * (s > 0.93 ? mix(1, 0.86, (s - 0.93) / 0.07) : 1));
    const vis = F.filter((_, i) => pts[i][1] > -1.2), skip = F.length - vis.length;
    if (vis.length > 4) {
      tube(out, vis, (s) => R((s * (vis.length - 1) + skip) / n), 26, (a) => (sin(a) < -0.62 ? 5 : 0), 1, skip * (LEN / n));
      for (let i = skip + 4; i < n - 6; i += 4) { const f = F[i], r = R(i / n), l = r * (0.85 + 0.25 * sin(i)), A = V.add(f.p, V.mul(f.y, r * 0.8)), tip = V.add(V.add(f.p, V.mul(f.y, r * 0.9 + l)), V.mul(f.z, -l * 0.9)); tube(out, frames([A, V.mix(A, tip, 0.5), tip], f.x), (s) => r * 0.26 * (1 - s) + 0.004, 5, () => 1, 0.2); } // crête
      for (const at of [0.8, 0.46]) for (const sd of [-1, 1]) { // pattes
        const i = floor(at * n); if (i < skip + 2) continue; const f = F[i], r = R(at), sw = sin(t * 3 + at * 9 + sd), dir = (x, y, z) => V.add(V.add(V.mul(f.x, x * sd), V.mul(f.y, y)), V.mul(f.z, z)); const a = V.add(f.p, dir(r * 0.7, -r * 0.4, 0)), b = V.add(a, dir(0.62, -0.3, -0.35 + sw * 0.12)), c = V.add(b, dir(0.25, -0.5, 0.55 + sw * 0.16));
        tube(out, frames([a, V.mix(a, b, 0.5), b, V.mix(b, c, 0.5), c], f.y), (s) => mix(0.27, 0.12, s), 10, () => 0, 0.35);
        for (let k = -1; k < 3; k++) { const d = k === 2 ? dir(-0.1, -0.12, -0.3) : dir(0.16 * k + 0.08, -0.16, 0.34), e = V.add(c, d), u = V.add(e, V.add(V.mul(d, 0.5), dir(0, -0.16, 0))); tube(out, frames([c, e], f.y), () => 0.065, 6, () => 0, 0.2); tube(out, frames([e, V.mix(e, u, 0.6), u], f.y), (s) => 0.06 * (1 - s) + 0.004, 6, () => 1, 0.2); }
      }
      { const f = F[Math.max(skip, 0)]; if (skip < 2) for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU, d = V.add(V.mul(f.z, -1.3), V.add(V.mul(f.x, cos(a) * 0.5), V.mul(f.y, sin(a) * 0.5 + 0.2 * sin(t * 3)))); tube(out, frames([f.p, V.add(f.p, V.mul(d, 0.5)), V.add(f.p, d)], f.y), (s) => 0.12 * sin(s * PI * 0.8 + 0.5) * (1 - s * 0.8), 6, () => 1, 0.2); } } // queue
    }
    // repère de la tête : à la fin elle nous fait face
    const N = F[n], face = sm(9.9, 11.0, t), z = V.norm(V.mix(N.z, [0.1 * sin(t * 0.9) * breathe, -0.02 + 0.05 * sin(t * 1.4) * breathe, 1], face)), x = V.norm(V.cross(V.mix(N.y, [0.05 * sin(t * 0.7), 1, 0], face), z)), y = V.cross(z, x), hs = 0.92, hp = V.add(N.p, V.mul(z, 0.55));
    const head = M4.basis(x, y, z, hp, hs), W2 = (a) => [0, 1, 2].map((k) => hp[k] + hs * (x[k] * a[0] + y[k] * a[1] + z[k] * a[2]));
    const vel = [0, 1, 2].map((k) => -N.z[k]);
    if (h > this.s0 + 0.5) {
      for (const s of this.strands) { // crinière
        const a0 = s.a, o = [sin(a0) * 0.62, cos(a0) * 0.58 + 0.2, s.back], Q = []; for (let i = 0; i <= 9; i++) { const u = i / 9, wv = sin(t * 4 - u * 4 + s.ph) * 0.2 * u; Q.push(V.add(W2([o[0] * (1 + u * 1.15) + wv, o[1] * (1 + u * 0.95) - 0.5 * u * u * breathe + wv * 0.6, o[2] - s.l * u * (0.85 - 0.35 * breathe)]), V.mul(vel, 0))); }
        tube(out, frames(Q, y), (u) => s.w * (0.5 + 1.3 * sin(min(1, u * 1.4 + 0.25) * PI) * 0.6) * (1 - u * 0.93) * 1.6, 6, () => 6, s.k, s.ph * 3);
      }
      for (const sd of [-1, 1]) for (const [oy, l, w] of [[0.06, 3.6, 0.052], [-0.06, 2.1, 0.034]]) { const Q = []; for (let i = 0; i <= 22; i++) { const u = i / 22; Q.push(W2([sd * (0.26 + u * l * 0.72 + 0.16 * sin(u * 7 - t * 3)), oy + 0.62 * sin(u * 3.0) * (oy > 0 ? 1 : -0.6) + 0.22 * u * sin(u * 6 - t * 3.4 + sd), 1.28 - u * l * (0.62 - 0.36 * breathe)])); } tube(out, frames(Q, y), (u) => w * (1 - u * 0.85), 7, () => 1, 0.15); } // moustaches
    }
    this.fill(this.dyn, out);
    // caméra : près des sphères, puis elle monte en tournant autour du dragon, puis se pose en face de lui
    const up1 = sm(3.4, 8.6, t), up2 = sm(9.0, 11.0, t), ca = 0.35 + (t - 3) * 0.26 * sm(2.6, 4.5, t), far = mix(11.5, 14.6, up1);
    let E = [sin(ca) * far, mix(6.4 - 2.2 * sm(0, 3, t), 9.4, up1), cos(ca) * far], C = [0, mix(0.6, 8.6, up1), 0]; const tr = sm(6.4, 8, t) * (1 - up2 * 0.2); C = V.mix(C, V.mix(hp, [0, hp[1] - 1.2, 0], 0.45), tr * 0.8); E = V.mix(E, [E[0] * 1.12, hp[1] + 0.6, E[2] * 1.12], tr); E = V.mix(E, [0, 10.25, 14.4 - 0.25 * sin((t - 11) * 0.5)], up2); { const a = Math.atan2(E[0], E[2]), want = mix(14.5, 14.4, up2), l = hypot(E[0], E[2]); if (t > 8) { const k = mix(1, want / max(l, 0.1), sm(8, 9, t)); E[0] *= k; E[2] *= k; } } C = V.mix(C, [0, 9.42, 6], up2);
    const roar = sm(11.1, 11.6, t) * (1 - sm(12.6, 13.4, t)), qk = (t > 3.3 && t < 4.4 ? 0.1 : 0) + roar * 0.07; E = V.add(E, [sin(t * 71) * qk, cos(t * 63) * qk, 0]);
    const [view, rx, ry] = M4.look(E, C, 0.12 * sin(t * 0.8) * (1 - up2)), vp = M4.mul(M4.persp(0.86, W / H, 0.1, 80), view); this.vp = vp; this.rx = rx; this.ry = ry;
    const bolt = (this.bolt = [4.1, 5.6, 7.3, 8.1, 9.5, 11.6, 12.1, 14.2].reduce((a, b) => a + (t > b ? exp(-(t - b) * 7) * (0.6 + 0.4 * sin(t * 90)) : 0), 0));
    g.viewport(0, 0, W, H); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.enable(g.DEPTH_TEST); g.disable(g.BLEND); g.depthMask(true);
    const S = this.body; g.useProgram(S.p); g.uniformMatrix4fv(S.u.vp, false, vp); g.uniform3fv(S.u.eye, E); g.uniform1f(S.u.t, t); g.uniform1f(S.u.bolt, min(1.4, bolt)); g.uniform1f(S.u.wake, 0.35 + 0.65 * sm(10.6, 11.6, t) + roar * 0.5); g.uniform3fv(S.u.glowP, [0, 1 + 3 * up1, 0]); g.uniform1f(S.u.glow, 2.4 * (1 - up1 * 0.75));
    const draw = (m, md) => { if (!m.n) return; g.bindVertexArray(m.vao); g.uniformMatrix4fv(S.u.md, false, md); g.drawElements(g.TRIANGLES, m.n, g.UNSIGNED_INT, 0); };
    draw(this.dyn, M4.id);
    if (h > this.s0 + 0.5) { draw(this.top, head); const a = 0.1 + 0.09 * sin(t * 2) * breathe + 0.42 * roar + 0.16 * sm(4, 5, t) * (1 - up2), ya = V.add(V.mul(y, cos(a)), V.mul(z, sin(a))), za = V.add(V.mul(z, cos(a)), V.mul(y, -sin(a))), piv = W2([0, -0.25, -0.2]), o = [0, 1, 2].map((k) => piv[k] - hs * (ya[k] * -0.25 + za[k] * -0.2)); draw(this.jaw, M4.basis(x, ya, za, o, hs)); }
    this.head = hp; this.mouth = W2([0, -0.35, 1.3]); this.eyes = [W2([0.45, 0.38, 0.46]), W2([-0.45, 0.38, 0.46])]; this.roar = roar; this.hv = h > this.s0 + 0.5;
    // nuages
    const pv = sm(2.6, 4.6, t), C2 = this.puff; g.useProgram(C2.p); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false); g.bindVertexArray(this.quad); g.bindTexture(g.TEXTURE_2D, this.tex); g.uniformMatrix4fv(C2.u.vp, false, vp); g.uniform3fv(C2.u.R, rx); g.uniform3fv(C2.u.Up, ry);
    const L = this.puffs.map((p) => { const r = p.v * t, c = cos(r * 2), s = sin(r * 2), q = [p.p[0] * c - p.p[2] * s, p.p[1] + 0.12 * sin(t + p.a), p.p[0] * s + p.p[2] * c]; return { p, q, d: hypot(...V.sub(q, E)) }; }).sort((a, b) => b.d - a.d);
    for (const { p, q, d } of L) { const al = p.al * pv * cl((d - 2.2) / 3) * (q[2] > 5 ? 0.75 : 1); if (al < 0.01) continue; const hi = cl((q[1] - 2) / 12); g.uniform3fv(C2.u.c, q); g.uniform1f(C2.u.s, p.s * (1 + 0.04 * sin(t * 0.8 + p.a))); g.uniform1f(C2.u.a0, p.a + p.v * t); g.uniform3fv(C2.u.col, [0.05 + bolt * 0.25, 0.05 + bolt * 0.26, 0.15 + bolt * 0.4]); g.uniform3fv(C2.u.lit, [mix(0.75, 0.42, hi) + bolt * 0.5, mix(0.5, 0.46, hi) + bolt * 0.5, mix(0.62, 0.86, hi) + bolt * 0.5]); g.uniform1f(C2.u.al, al); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
    g.depthMask(true); g.bindVertexArray(null);
  }
  to2d(p) { const m = this.vp, w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w * 0.5 + 0.5) * this.W, (0.5 - ((m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w) * 0.5) * this.H, w]; }
}
