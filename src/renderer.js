import { clamp, hexToRgb, lerp, mulberry32, shade, truncate, withAlpha } from './utils.js';

/* ================= 3D CORE ================= */
function V(x, y, z) {
  return { x: x, y: y, z: z };
}
var LIGHT = (function () {
  var l = V(-0.44, -0.52, 0.73);
  var n = Math.sqrt(l.x * l.x + l.y * l.y + l.z * l.z);
  return V(l.x / n, l.y / n, l.z / n);
})();
var CAM_F = 1250,
  CAM_D = 1750;

function makeCam(elevDeg) {
  var a = (clamp(elevDeg, 15, 90) * Math.PI) / 180;
  var sa = Math.sin(a),
    ca = Math.cos(a);
  return {
    sa: sa,
    ca: ca,
    /* world-space direction from the scene toward the camera */
    view: V(0, -ca, sa),
  };
}
function projectPt(cam, p) {
  var yc = p.y * cam.ca + p.z * cam.sa;
  var zc = -p.y * cam.sa + p.z * cam.ca;
  var s = CAM_F / Math.max(150, yc + CAM_D);
  return { x: p.x * s, y: -zc * s, d: yc };
}

/* Shading: returns a css rgb() string */
function shadeFace(rgb, nx, ny, nz, mat, flipped, cam) {
  var nd = nx * LIGHT.x + ny * LIGHT.y + nz * LIGHT.z;
  var wrap = (nd + 0.62) / 1.62;
  if (wrap < 0) wrap = 0;
  if (wrap > 1) wrap = 1;
  var diff = nd > 0 ? nd : 0;
  var amb = 0.3;
  var lum = amb + (1 - amb) * (0.42 * diff + 0.58 * wrap);
  var vx = cam.view.x,
    vy = cam.view.y,
    vz = cam.view.z;
  var hx = LIGHT.x + vx,
    hy = LIGHT.y + vy,
    hz = LIGHT.z + vz;
  var hl = Math.sqrt(hx * hx + hy * hy + hz * hz) || 1;
  var nh = (nx * hx + ny * hy + nz * hz) / hl;
  if (nh < 0) nh = 0;
  var spec = mat.gloss * Math.pow(nh, mat.shine);
  var back = mat.trans * Math.pow(nd < 0 ? -nd : 0, 1.4);
  var nv = nx * vx + ny * vy + nz * vz;
  if (nv < 0) nv = -nv;
  var rim = mat.velvet * Math.pow(1 - nv, 2.6);
  if (flipped) {
    lum *= 1.04;
    spec *= 0.35;
  }
  var r = rgb.r * lum + 255 * spec + rgb.r * back * 0.85 + 46 * back + rgb.r * rim * 0.55 + 30 * rim;
  var g = rgb.g * lum + 255 * spec + rgb.g * back * 0.85 + 40 * back + rgb.g * rim * 0.55 + 30 * rim;
  var b = rgb.b * lum + 255 * spec + rgb.b * back * 0.85 + 52 * back + rgb.b * rim * 0.55 + 34 * rim;
  return 'rgb(' + clamp(r | 0, 0, 255) + ',' + clamp(g | 0, 0, 255) + ',' + clamp(b | 0, 0, 255) + ')';
}

/* A scene collects quads: each is 4 world points + colour + material */
function Scene(cam) {
  this.cam = cam;
  this.q = [];
  this.anchors = {};
}
Scene.prototype.quad = function (a, b, c, d, rgb, mat) {
  var ux = b.x - a.x,
    uy = b.y - a.y,
    uz = b.z - a.z;
  var vx = d.x - a.x,
    vy = d.y - a.y,
    vz = d.z - a.z;
  var nx = uy * vz - uz * vy,
    ny = uz * vx - ux * vz,
    nz = ux * vy - uy * vx;
  var nl = Math.sqrt(nx * nx + ny * ny + nz * nz);
  if (nl < 1e-9) return;
  nx /= nl;
  ny /= nl;
  nz /= nl;
  var cv = this.cam.view;
  var flipped = nx * cv.x + ny * cv.y + nz * cv.z < 0;
  if (flipped) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }
  var col = shadeFace(rgb, nx, ny, nz, mat, flipped, this.cam);
  var pa = projectPt(this.cam, a),
    pb = projectPt(this.cam, b),
    pc = projectPt(this.cam, c),
    pd = projectPt(this.cam, d);
  this.q.push({ p: [pa, pb, pc, pd], d: (pa.d + pb.d + pc.d + pd.d) * 0.25, c: col });
};
Scene.prototype.anchor = function (name, p) {
  this.anchors[name] = projectPt(this.cam, p);
};

/* ---------- profile helpers ---------- */
function tri(x) {
  x = x - Math.floor(x);
  return 1 - Math.abs(2 * x - 1);
}
var SHAPE_PROFILE = {
  rounded: { rise: 0.55, fall: 0.42, wmul: 1.0, notch: 0.0 },
  oval: { rise: 0.7, fall: 0.68, wmul: 1.1, notch: 0.0 },
  pointed: { rise: 0.52, fall: 1.05, wmul: 0.98, notch: 0.0 },
  star: { rise: 0.46, fall: 1.55, wmul: 0.92, notch: 0.0 },
  needle: { rise: 0.34, fall: 0.5, wmul: 0.34, notch: 0.0 },
  heart: { rise: 0.58, fall: 0.4, wmul: 1.06, notch: 0.13 },
  bell: { rise: 0.46, fall: 0.52, wmul: 0.86, notch: 0.0 },
  cup: { rise: 0.62, fall: 0.46, wmul: 1.12, notch: 0.0 },
  orchid: { rise: 0.5, fall: 0.6, wmul: 1.02, notch: 0.04 },
};
function widthAt(u, prof, edge, edgeAmt, seedPhase) {
  var w = Math.pow(Math.max(u, 1e-4), prof.rise) * Math.pow(Math.max(1 - u, 1e-4), prof.fall);
  var um = prof.rise / (prof.rise + prof.fall);
  var wm = Math.pow(um, prof.rise) * Math.pow(1 - um, prof.fall);
  w = w / (wm || 1);
  if (prof === SHAPE_PROFILE.orchid) w *= 1 - 0.24 * Math.exp(-Math.pow((u - 0.56) / 0.18, 2));
  if (edge === 'serrated') w *= 1 - (edgeAmt / 100) * 0.16 * tri(u * 9 + seedPhase);
  else if (edge === 'fringed') w *= 1 - (edgeAmt / 100) * 0.3 * tri(u * 20 + seedPhase);
  return Math.max(w, 0);
}

/* Build one petal / leaf surface into the scene. */
function buildBlade(sc, o) {
  var prof = SHAPE_PROFILE[o.shape] || SHAPE_PROFILE.rounded;
  var nu = o.nu,
    nv = o.nv;
  var L = o.len,
    HW = o.halfW * prof.wmul;
  var p0 = (o.pitch0 * Math.PI) / 180,
    p1 = (o.pitch1 * Math.PI) / 180;
  var th = o.theta;
  var ct = Math.cos(th),
    st = Math.sin(th);
  var rx = ct,
    ry = st; /* radial unit  */
  var ax = -st,
    ay = ct; /* azimuthal unit */
  var cupK = o.cup,
    twistK = (o.twist * Math.PI) / 180;
  var frill = o.edge === 'frilled' ? (o.edgeAmt / 100) * 0.42 : 0;
  var notch = prof.notch;
  var seedPhase = o.phase || 0;

  /* spine samples */
  var SP = [];
  var steps = nu,
    dl = L / steps,
    R = 0,
    Z = 0;
  for (var i = 0; i <= steps; i++) {
    var u = i / steps;
    var pitch = p0 + (p1 - p0) * Math.pow(u, o.bendPow || 1.25);
    SP.push({ u: u, R: R, Z: Z, pitch: pitch });
    R += Math.cos(pitch) * dl;
    Z += Math.sin(pitch) * dl;
  }
  function surf(iu, v) {
    var s = SP[iu],
      u = s.u;
    /* heart / notched tip: shorten the midline near the tip */
    var uEff = u;
    if (notch > 0) {
      var k = 1 - notch * Math.exp(-Math.pow(v / 0.34, 2));
      uEff = u * k;
    }
    var idx = uEff * steps,
      i0 = Math.floor(idx),
      fr = idx - i0;
    if (i0 >= steps) {
      i0 = steps - 1;
      fr = 1;
    }
    var s0 = SP[i0],
      s1 = SP[i0 + 1];
    var R = s0.R + (s1.R - s0.R) * fr,
      Z = s0.Z + (s1.Z - s0.Z) * fr;
    var pitch = s0.pitch + (s1.pitch - s0.pitch) * fr;
    var cp = Math.cos(pitch),
      sp = Math.sin(pitch);
    /* frames */
    var nX = -rx * sp,
      nY = -ry * sp,
      nZ = cp;
    var aX = ax,
      aY = ay,
      aZ = 0;
    var tw = twistK * u;
    if (tw) {
      var cw = Math.cos(tw),
        sw = Math.sin(tw);
      var aX2 = aX * cw + nX * sw,
        aY2 = aY * cw + nY * sw,
        aZ2 = aZ * cw + nZ * sw;
      var nX2 = -aX * sw + nX * cw,
        nY2 = -aY * sw + nY * cw,
        nZ2 = -aZ * sw + nZ * cw;
      aX = aX2;
      aY = aY2;
      aZ = aZ2;
      nX = nX2;
      nY = nY2;
      nZ = nZ2;
    }
    var w = widthAt(u, prof, o.edge, o.edgeAmt, seedPhase) * HW;
    var off = w * v;
    var lift = cupK * w * v * v;
    if (frill) lift += frill * HW * Math.sin(u * 7.5 + seedPhase * 3) * Math.pow(Math.abs(v), 2.2);
    return V(
      o.cx + rx * R + aX * off + nX * lift,
      o.cy + ry * R + aY * off + nY * lift,
      o.cz + Z + aZ * off + nZ * lift,
    );
  }
  var grid = [];
  for (var iu = 0; iu <= nu; iu++) {
    var row = [];
    for (var iv = 0; iv <= nv; iv++) row.push(surf(iu, -1 + (2 * iv) / nv));
    grid.push(row);
  }
  for (var i2 = 0; i2 < nu; i2++) {
    for (var j = 0; j < nv; j++) {
      var quadU = (i2 + 0.5) / nu,
        quadV = -1 + (2 * (j + 0.5)) / nv;
      sc.quad(
        grid[i2][j],
        grid[i2 + 1][j],
        grid[i2 + 1][j + 1],
        grid[i2][j + 1],
        o.colorAt(quadU, quadV),
        o.mat,
      );
    }
  }
  return { tip: grid[nu][Math.floor(nv / 2)], mid: grid[Math.floor(nu * 0.7)][Math.floor(nv * 0.25)] };
}

/* A shaded sphere-ish blob, cheap: rings of quads */
function buildBlob(sc, cx, cy, cz, r, rgb, mat, seg) {
  seg = seg || 6;
  var pts = [];
  for (var i = 0; i <= seg; i++) {
    var phi = (Math.PI * i) / seg,
      row = [];
    for (var j = 0; j <= seg; j++) {
      var th = (2 * Math.PI * j) / seg;
      row.push(
        V(
          cx + r * Math.sin(phi) * Math.cos(th),
          cy + r * Math.sin(phi) * Math.sin(th),
          cz + r * Math.cos(phi),
        ),
      );
    }
    pts.push(row);
  }
  for (var a = 0; a < seg; a++)
    for (var b = 0; b < seg; b++)
      sc.quad(pts[a][b], pts[a + 1][b], pts[a + 1][b + 1], pts[a][b + 1], rgb, mat);
}

/* A tube along a 3D polyline */
function buildTube(sc, path, radii, rgb, mat, sides) {
  sides = sides || 7;
  var rings = [];
  for (var i = 0; i < path.length; i++) {
    var p = path[i];
    var q = path[Math.min(i + 1, path.length - 1)],
      o2 = path[Math.max(i - 1, 0)];
    var tx = q.x - o2.x,
      ty = q.y - o2.y,
      tz = q.z - o2.z;
    var tl = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
    tx /= tl;
    ty /= tl;
    tz /= tl;
    var ux = 1,
      uy = 0,
      uz = 0;
    if (Math.abs(tx) > 0.9) {
      ux = 0;
      uy = 1;
      uz = 0;
    }
    var bx = ty * uz - tz * uy,
      by = tz * ux - tx * uz,
      bz = tx * uy - ty * ux;
    var bl = Math.sqrt(bx * bx + by * by + bz * bz) || 1;
    bx /= bl;
    by /= bl;
    bz /= bl;
    var nx = ty * bz - tz * by,
      ny = tz * bx - tx * bz,
      nz = tx * by - ty * bx;
    var ring = [],
      r = radii[i];
    for (var j = 0; j <= sides; j++) {
      var a = (2 * Math.PI * j) / sides,
        ca = Math.cos(a),
        sa2 = Math.sin(a);
      ring.push(
        V(p.x + r * (bx * ca + nx * sa2), p.y + r * (by * ca + ny * sa2), p.z + r * (bz * ca + nz * sa2)),
      );
    }
    rings.push(ring);
  }
  for (var k = 0; k < rings.length - 1; k++)
    for (var m = 0; m < sides; m++)
      sc.quad(rings[k][m], rings[k + 1][m], rings[k + 1][m + 1], rings[k][m + 1], rgb, mat);
}

/* ================= FLOWER ASSEMBLY ================= */
var PLATE_BG = '#F6F3E5',
  PLATE_INK = '#33402F',
  PLATE_SOFT = '#7A7F6C';

function petalMaterial(art) {
  var f = art.finish || { gloss: 20, trans: 22, velvet: 0 };
  return {
    gloss: (f.gloss / 100) * 0.9,
    shine: 14 + (f.gloss / 100) * 46,
    trans: f.trans / 100,
    velvet: f.velvet / 100,
  };
}
var LEAF_MAT = { gloss: 0.16, shine: 18, trans: 0.2, velvet: 0.1 };
var STEM_MAT = { gloss: 0.14, shine: 16, trans: 0.08, velvet: 0.06 };

function petalColorFn(art, rng) {
  var base = hexToRgb(art.palette.base),
    tip = hexToRgb(art.palette.tip);
  var vein = hexToRgb(art.palette.vein),
    spot = hexToRgb(art.palette.spot);
  var pat = art.pattern || 'none',
    amt = (art.patAmt || 50) / 100;
  var jitter = rng() * 10;
  return function (u, v) {
    var t = u * u * (3 - 2 * u);
    var r = base.r + (tip.r - base.r) * t,
      g = base.g + (tip.g - base.g) * t,
      b = base.b + (tip.b - base.b) * t;
    var k;
    if (pat === 'veins') {
      var vv = Math.abs(v);
      k =
        amt *
        0.85 *
        Math.pow(Math.max(0, 1 - Math.abs(tri(vv * 3.1 + 0.02) - 0.5) * 7), 2) *
        (0.35 + 0.65 * u);
      k = Math.max(k, amt * 0.5 * Math.pow(Math.max(0, 1 - Math.abs(v) * 9), 2) * u);
      r = lerp(r, vein.r, k);
      g = lerp(g, vein.g, k);
      b = lerp(b, vein.b, k);
    } else if (pat === 'stripes') {
      k = amt * 0.8 * Math.pow(Math.max(0, 1 - Math.abs(tri(Math.abs(v) * 2.6 + jitter) - 0.5) * 6), 1.6);
      r = lerp(r, vein.r, k);
      g = lerp(g, vein.g, k);
      b = lerp(b, vein.b, k);
    } else if (pat === 'spots') {
      var cu = Math.floor(u * 7 + jitter),
        cv = Math.floor((v + 1) * 3.5);
      var h = ((cu * 73856093) ^ (cv * 19349663)) >>> 0;
      var hf = (h % 1000) / 1000;
      if (hf > 0.62) {
        var du = u * 7 + jitter - cu - 0.5,
          dv = (v + 1) * 3.5 - cv - 0.5;
        var dd = Math.sqrt(du * du + dv * dv);
        k = amt * Math.max(0, 1 - dd * 3.4);
        r = lerp(r, spot.r, k);
        g = lerp(g, spot.g, k);
        b = lerp(b, spot.b, k);
      }
    } else if (pat === 'edged') {
      k = amt * Math.pow(Math.abs(v), 4.5) + amt * Math.pow(u, 7);
      k = Math.min(k, 1);
      r = lerp(r, tip.r, k);
      g = lerp(g, tip.g, k);
      b = lerp(b, tip.b, k);
    }
    return { r: r, g: g, b: b };
  };
}

/* Choose a petal mesh resolution so the whole plate stays within a fixed
   quad budget — otherwise a 28-petal, 4-ring, 3-bloom flower takes seconds. */
function meshFor(art, quality) {
  var perBloom = clamp(art.petals, 3, 28) * clamp(art.rings, 1, 4);
  var total = Math.max(1, perBloom * clamp(art.blooms, 1, 3));
  var budget = quality === 'thumb' ? 2600 : 11000;
  var per = budget / total;
  var nu = clamp(
    Math.round(Math.sqrt(per / 0.68)),
    quality === 'thumb' ? 4 : 6,
    quality === 'thumb' ? 8 : 20,
  );
  var nv = clamp(Math.round(nu * 0.68), quality === 'thumb' ? 3 : 5, 13);
  return { nu: nu, nv: nv };
}
function buildBloom(sc, art, cx, cy, cz, sizeMul, rng, isMain, quality, mesh) {
  var mat = petalMaterial(art);
  var colFn = petalColorFn(art, rng);
  var L0 = 132 * (art.len / 100) * (art.view.scale || 1) * sizeMul;
  var wideR = clamp(1.95 / art.petals + 0.105, 0.11, 0.62) * (art.wide / 100);
  var nu = mesh.nu,
    nv = mesh.nv;
  var spin = ((art.view.spin || 0) * Math.PI) / 180;
  var rings = clamp(art.rings, 1, 4);
  var anchorSet = false;

  for (var ring = 0; ring < rings; ring++) {
    var rf = 1 - ring * 0.235;
    var L = L0 * rf;
    var pitch0 = clamp(art.open, 0, 100);
    var p0deg = lerp(86, 2, pitch0 / 100) + ring * 8;
    var p1deg = p0deg + (art.curl / 100) * 70;
    var cnt = Math.max(3, Math.round(art.petals - ring * (art.petals > 10 ? 2 : 0)));
    var offset = (ring % 2) * (Math.PI / cnt) + spin;
    for (var p = 0; p < cnt; p++) {
      var th = (p / cnt) * Math.PI * 2 + offset + (rng() - 0.5) * 0.055;
      var res = buildBlade(sc, {
        cx: cx,
        cy: cy,
        cz: cz,
        theta: th,
        len: L,
        halfW: L * wideR * rf,
        shape: art.shape,
        edge: art.edge,
        edgeAmt: art.edgeAmt,
        pitch0: p0deg + (rng() - 0.5) * 4,
        pitch1: p1deg + (rng() - 0.5) * 5,
        cup: (art.cup / 100) * 1.5,
        twist: art.twist,
        bendPow: 1.3,
        nu: nu,
        nv: nv,
        mat: mat,
        colorAt: colFn,
        phase: rng() * 6,
      });
      if (isMain && !anchorSet && ring === 0 && p === Math.floor(cnt * 0.12)) {
        sc.anchor('petal', res.mid);
        anchorSet = true;
      }
    }
  }

  /* ---- centre ---- */
  var cr = L0 * 0.2 * ((art.center.size / 100) * 1.8);
  var ctrRGB = hexToRgb(art.palette.center);
  var ctrMat = { gloss: 0.3, shine: 26, trans: 0.06, velvet: 0.15 };
  var type = art.center.type;
  var seg = quality === 'thumb' ? 5 : 11;
  if (type === 'burst') {
    buildBlob(sc, cx, cy, cz - cr * 0.3, cr * 0.78, ctrRGB, ctrMat, seg);
    var nSt = quality === 'thumb' ? 9 : 16;
    var antherRGB = hexToRgb(shade(art.palette.center, 0.34));
    for (var s = 0; s < nSt; s++) {
      var sa = (s / nSt) * Math.PI * 2 + spin;
      var sr = cr * (1.5 + rng() * 0.9),
        sh = cr * (1.5 + rng() * 1.1);
      var path = [
        V(cx, cy, cz),
        V(cx + Math.cos(sa) * sr * 0.5, cy + Math.sin(sa) * sr * 0.5, cz + sh * 0.75),
        V(cx + Math.cos(sa) * sr, cy + Math.sin(sa) * sr, cz + sh),
      ];
      buildTube(sc, path, [cr * 0.1, cr * 0.075, cr * 0.06], ctrRGB, ctrMat, 4);
      buildBlob(sc, cx + Math.cos(sa) * sr, cy + Math.sin(sa) * sr, cz + sh, cr * 0.17, antherRGB, ctrMat, 4);
    }
  } else if (type === 'pompom') {
    var nB = quality === 'thumb' ? 16 : 34;
    for (var q = 0; q < nB; q++) {
      var ga = q * 2.39996,
        gr = cr * 1.15 * Math.sqrt(q / nB);
      buildBlob(
        sc,
        cx + Math.cos(ga) * gr,
        cy + Math.sin(ga) * gr,
        cz + cr * 0.55 * Math.cos((gr / (cr * 1.4)) * 1.3),
        cr * 0.2,
        hexToRgb(shade(art.palette.center, (q % 3) * 0.1 - 0.06)),
        ctrMat,
        4,
      );
    }
  } else if (type === 'rings') {
    for (var rr = 3; rr >= 1; rr--) {
      buildBlob(
        sc,
        cx,
        cy,
        cz - cr * 0.25 + (3 - rr) * cr * 0.18,
        (cr * rr) / 2.7,
        hexToRgb(shade(art.palette.center, (rr - 2) * 0.22)),
        ctrMat,
        seg,
      );
    }
  } else {
    buildBlob(sc, cx, cy, cz - cr * 0.42, cr, ctrRGB, ctrMat, seg);
    var nd = quality === 'thumb' ? 12 : 26;
    var dotRGB = hexToRgb(shade(art.palette.center, -0.4));
    for (var d = 0; d < nd; d++) {
      var da = d * 2.39996,
        dr = cr * 0.86 * Math.sqrt(d / nd);
      var dz = cz - cr * 0.42 + Math.sqrt(Math.max(0, cr * cr - dr * dr));
      buildBlob(sc, cx + Math.cos(da) * dr, cy + Math.sin(da) * dr, dz, cr * 0.1, dotRGB, ctrMat, 4);
    }
  }
  if (isMain) sc.anchor('center', V(cx, cy, cz + cr * 0.9));
  return L0;
}

function buildScene(art, quality) {
  var rng = mulberry32(art.seed);
  var cam = makeCam(art.view.elev);
  var sc = new Scene(cam);
  var sizeM = art.view.scale || 1;
  var stemH = 120 + (art.stem.height / 100) * 185;
  var stemR = 2.3 + (art.stem.thick / 100) * 6.5;
  var bend = art.stem.curve / 100;
  var baseX = (rng() - 0.5) * 40 - bend * 70,
    baseY = (rng() - 0.5) * 30;
  var topX = 0,
    topY = 0,
    topZ = stemH * sizeM;
  var stemRGB = hexToRgb(shade(art.palette.leaf, -0.14));

  /* main stem as a bezier polyline */
  var NSEG = quality === 'thumb' ? 9 : 16;
  function bez(t) {
    var c1 = V(baseX + bend * 120, baseY + bend * 40, stemH * sizeM * 0.38);
    var c2 = V(topX - bend * 90, topY - bend * 20, stemH * sizeM * 0.76);
    var mt = 1 - t;
    return V(
      mt * mt * mt * baseX + 3 * mt * mt * t * c1.x + 3 * mt * t * t * c2.x + t * t * t * topX,
      mt * mt * mt * baseY + 3 * mt * mt * t * c1.y + 3 * mt * t * t * c2.y + t * t * t * topY,
      3 * mt * t * t * c2.z + t * t * t * topZ + 3 * mt * mt * t * c1.z,
    );
  }
  var path = [],
    radii = [];
  for (var i = 0; i <= NSEG; i++) {
    var t = i / NSEG;
    path.push(bez(t));
    radii.push(stemR * (1.25 - 0.5 * t));
  }
  buildTube(sc, path, radii, stemRGB, STEM_MAT, quality === 'thumb' ? 5 : 8);
  sc.anchor('stem', bez(0.32));

  /* thorns */
  if (art.stem.thorns) {
    var nT = quality === 'thumb' ? 4 : 7;
    for (var k = 0; k < nT; k++) {
      var tt = 0.12 + 0.72 * (k / Math.max(1, nT - 1)) + (rng() - 0.5) * 0.05;
      var pp = bez(tt),
        ta = rng() * Math.PI * 2;
      buildTube(
        sc,
        [pp, V(pp.x + Math.cos(ta) * stemR * 2.6, pp.y + Math.sin(ta) * stemR * 2.6, pp.z + stemR * 1.5)],
        [stemR * 0.6, stemR * 0.05],
        hexToRgb(shade(art.palette.leaf, -0.3)),
        STEM_MAT,
        4,
      );
    }
  }

  /* leaves */
  var lc = clamp(art.leaves.count, 0, 5);
  var leafShapeMap = { broad: 'oval', narrow: 'needle', heart: 'heart', lance: 'pointed' };
  var leafMat = LEAF_MAT;
  var leafCol = function (u, v) {
    var g = hexToRgb(shade(art.palette.leaf, -0.1 + 0.22 * u));
    var mid = Math.pow(Math.max(0, 1 - Math.abs(v) * 8), 2);
    var vn = hexToRgb(shade(art.palette.leaf, -0.34));
    return { r: lerp(g.r, vn.r, mid * 0.55), g: lerp(g.g, vn.g, mid * 0.55), b: lerp(g.b, vn.b, mid * 0.55) };
  };
  for (var li = 0; li < lc; li++) {
    var lt = 0.13 + 0.34 * (lc === 1 ? 0.5 : li / Math.max(1, lc - 1));
    var lp = bez(lt);
    /* keep leaves broadside to the camera so they never foreshorten into a blob */
    var laz = (li % 2 ? 0 : Math.PI) + (rng() - 0.5) * 0.55;
    var lLen = (44 + (art.leaves.size / 100) * 62) * sizeM;
    var res = buildBlade(sc, {
      cx: lp.x,
      cy: lp.y,
      cz: lp.z,
      theta: laz,
      len: lLen,
      halfW: lLen * (art.leaves.shape === 'narrow' ? 0.13 : 0.25),
      shape: leafShapeMap[art.leaves.shape] || 'oval',
      edge: art.leaves.serrate ? 'serrated' : 'smooth',
      edgeAmt: 60,
      pitch0: 12 + rng() * 10,
      pitch1: -30 - rng() * 16,
      cup: 0.2,
      twist: 7,
      bendPow: 1.15,
      nu: quality === 'thumb' ? 6 : 12,
      nv: quality === 'thumb' ? 4 : 8,
      mat: leafMat,
      colorAt: leafCol,
      phase: rng() * 6,
    });
    if (li === 0) sc.anchor('leaf', res.tip);
  }

  /* blooms */
  var nB = clamp(art.blooms, 1, 3);
  var mesh = meshFor(art, quality);
  buildBloom(sc, art, topX, topY, topZ, 1, rng, true, quality, mesh);
  for (var b = 1; b < nB; b++) {
    var ba = (b / nB) * Math.PI * 2 + rng();
    var bx = Math.cos(ba) * 95 * sizeM,
      by = Math.sin(ba) * 95 * sizeM;
    var bz = topZ - (55 + rng() * 70) * sizeM;
    var br = bez(0.62);
    buildTube(
      sc,
      [br, V((br.x + bx) / 2, (br.y + by) / 2, (br.z + bz) * 0.55 + bz * 0.45), V(bx, by, bz)],
      [stemR * 0.75, stemR * 0.6, stemR * 0.45],
      stemRGB,
      STEM_MAT,
      5,
    );
    buildBloom(sc, art, bx, by, bz, 0.68, rng, false, quality, mesh);
  }
  return sc;
}

/* ================= PLATE RENDERER ================= */
function renderFlower(canvas, art, opts) {
  opts = opts || {};
  var quality = opts.quality || 'full';
  var ctx = canvas.getContext('2d');
  var W = canvas.width,
    H = canvas.height,
    u = W / 900;
  var rngBG = mulberry32(art.seed ^ 0x9e3779b9);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = PLATE_BG;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(120,110,80,0.05)';
  for (var g = 0; g < 60; g++) ctx.fillRect(rngBG() * W, rngBG() * H, 2 * u, 2 * u);

  /* habitat wash */
  var wash = ctx.createLinearGradient(0, H * 0.42, 0, H * 0.9);
  wash.addColorStop(0, withAlpha(art.habTint, 0));
  wash.addColorStop(1, withAlpha(art.habTint, 0.3));
  ctx.fillStyle = wash;
  ctx.fillRect(34 * u, H * 0.42, W - 68 * u, H * 0.44);

  ctx.strokeStyle = withAlpha('#5E6650', 0.8);
  ctx.lineWidth = 2 * u;
  ctx.strokeRect(20 * u, 20 * u, W - 40 * u, H - 40 * u);
  ctx.lineWidth = 1 * u;
  ctx.strokeRect(30 * u, 30 * u, W - 60 * u, H - 60 * u);

  var sc = buildScene(art, quality);
  var quads = sc.q;
  if (!quads.length) return;

  /* fit projected geometry into the plate area */
  var minX = 1e9,
    maxX = -1e9,
    minY = 1e9,
    maxY = -1e9;
  for (var i = 0; i < quads.length; i++) {
    var p = quads[i].p;
    for (var j = 0; j < 4; j++) {
      var v = p[j];
      if (v.x < minX) minX = v.x;
      if (v.x > maxX) maxX = v.x;
      if (v.y < minY) minY = v.y;
      if (v.y > maxY) maxY = v.y;
    }
  }
  var boxL = art.showLabels !== false && opts.labels !== false ? 150 * u : 62 * u;
  var availW = W - boxL * 2,
    availH = H * 0.72;
  var sw = maxX - minX || 1,
    sh = maxY - minY || 1;
  var k = Math.min(availW / sw, availH / sh);
  var ox = W / 2 - ((minX + maxX) / 2) * k;
  var oy = H * 0.46 - ((minY + maxY) / 2) * k;

  /* ground shadow */
  var gy = maxY * k + oy;
  var gx = W / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(70,80,60,.16)';
  ctx.beginPath();
  ctx.ellipse(gx, gy + 6 * u, sw * k * 0.4, 13 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  /* ambient glow behind the bloom */
  if (art.glow) {
    var ga = sc.anchors.center || { x: 0, y: 0 };
    var gcx = ga.x * k + ox,
      gcy = ga.y * k + oy,
      gr = sw * k * 0.72;
    var halo = ctx.createRadialGradient(gcx, gcy, gr * 0.05, gcx, gcy, gr);
    halo.addColorStop(0, withAlpha(shade(art.palette.base, 0.35), 0.55));
    halo.addColorStop(0.55, withAlpha(art.palette.base, 0.18));
    halo.addColorStop(1, withAlpha(art.palette.base, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(gcx, gcy, gr, 0, Math.PI * 2);
    ctx.fill();
  }

  /* painter's algorithm */
  quads.sort(function (a, b) {
    return b.d - a.d;
  });
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(0.6, 0.7 * u);
  for (var q = 0; q < quads.length; q++) {
    var Q = quads[q],
      P = Q.p;
    ctx.beginPath();
    ctx.moveTo(P[0].x * k + ox, P[0].y * k + oy);
    ctx.lineTo(P[1].x * k + ox, P[1].y * k + oy);
    ctx.lineTo(P[2].x * k + ox, P[2].y * k + oy);
    ctx.lineTo(P[3].x * k + ox, P[3].y * k + oy);
    ctx.closePath();
    ctx.fillStyle = Q.c;
    ctx.strokeStyle = Q.c;
    ctx.fill();
    ctx.stroke();
  }
  ctx.lineJoin = 'miter';

  /* sparkles */
  if (art.sparkle || art.glow) {
    var sa2 = sc.anchors.center || { x: 0, y: 0 };
    var scx = sa2.x * k + ox,
      scy = sa2.y * k + oy,
      srad = sw * k * 0.55;
    ctx.fillStyle = withAlpha(shade(art.palette.tip, 0.55), 0.92);
    var nSp = art.sparkle ? 11 : 5;
    for (var s = 0; s < nSp; s++) {
      var an = rngBG() * Math.PI * 2,
        rr = srad * (0.75 + rngBG() * 0.7);
      var sx = scx + Math.cos(an) * rr,
        sy = scy + Math.sin(an) * rr * 0.75;
      var ss = (3 + rngBG() * 5) * u;
      ctx.beginPath();
      ctx.moveTo(sx, sy - ss);
      ctx.quadraticCurveTo(sx, sy, sx + ss, sy);
      ctx.quadraticCurveTo(sx, sy, sx, sy + ss);
      ctx.quadraticCurveTo(sx, sy, sx - ss, sy);
      ctx.quadraticCurveTo(sx, sy, sx, sy - ss);
      ctx.fill();
    }
  }

  /* ---- labels ---- */
  if (opts.labels !== false && art.showLabels !== false) {
    ctx.font = '600 ' + 20 * u + 'px "Gill Sans","Segoe UI",system-ui,sans-serif';
    ctx.strokeStyle = withAlpha(PLATE_INK, 0.62);
    ctx.lineWidth = 1.3 * u;
    var margL = 50 * u,
      margR = W - 50 * u;
    var used = [];
    function place(y) {
      var yy = y;
      for (var t = 0; t < 40; t++) {
        var hit = false;
        for (var i3 = 0; i3 < used.length; i3++)
          if (Math.abs(used[i3] - yy) < 46 * u) {
            hit = true;
            break;
          }
        if (!hit) break;
        yy += 46 * u;
      }
      used.push(yy);
      return yy;
    }
    function callout(anch, side, text, prefY) {
      if (!anch || !text) return;
      var axp = anch.x * k + ox,
        ayp = anch.y * k + oy;
      var tx = side > 0 ? margR : margL;
      var ty = place(clamp(prefY, 80 * u, H - 150 * u));
      ctx.fillStyle = PLATE_INK;
      var m = wrapText(ctx, text, tx, ty, 190 * u, 23 * u, side > 0 ? 'right' : 'left');
      /* the leader starts where the text ends, so it never strikes through it */
      var edgeX = side > 0 ? tx - m.width - 10 * u : tx + m.width + 10 * u;
      var edgeY = ty + (m.lines - 1) * 11 * u;
      ctx.beginPath();
      ctx.arc(axp, ayp, 4 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(edgeX, edgeY);
      ctx.lineTo(axp, ayp);
      ctx.stroke();
    }
    var A = sc.anchors;
    callout(A.petal, 1, art.labels.petals, (A.petal ? A.petal.y * k + oy : H * 0.3) - 40 * u);
    callout(A.center, -1, art.labels.center, (A.center ? A.center.y * k + oy : H * 0.3) - 30 * u);
    if (A.leaf)
      callout(A.leaf, A.leaf.x * k + ox > W / 2 ? 1 : -1, art.labels.leaf, A.leaf.y * k + oy - 16 * u);
    if (A.stem) callout(A.stem, A.stem.x * k + ox > W / 2 ? 1 : -1, art.labels.stem, A.stem.y * k + oy);
  }

  /* footer */
  if (opts.name) {
    ctx.fillStyle = PLATE_INK;
    ctx.font = 'italic 600 ' + 40 * u + 'px "Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif';
    ctx.textAlign = 'center';
    ctx.fillText(truncate(opts.name, 34), W / 2, H - 88 * u);
  }
  if (opts.caption) {
    ctx.fillStyle = PLATE_SOFT;
    ctx.font = '600 ' + 17 * u + 'px "Gill Sans","Segoe UI",system-ui,sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(truncate(opts.caption.toUpperCase(), 60), W / 2, H - 54 * u);
  }
  if (opts.plateNo) {
    ctx.fillStyle = PLATE_SOFT;
    ctx.font = '600 ' + 17 * u + 'px "Gill Sans","Segoe UI",system-ui,sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('PLATE No. ' + opts.plateNo, W - 44 * u, 62 * u);
  }
  ctx.textAlign = 'left';
}

function wrapText(ctx, text, x, y, maxW, lineH, align) {
  var words = String(text).split(/\s+/),
    line = '',
    lines = [];
  for (var i = 0; i < words.length; i++) {
    var test = line ? line + ' ' + words[i] : words[i];
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = words[i];
    } else line = test;
  }
  if (line) lines.push(line);
  if (lines.length > 2) {
    lines = lines.slice(0, 2);
    lines[1] = truncate(lines[1], Math.max(2, lines[1].length - 1));
  }
  ctx.textAlign = align;
  var wmax = 0;
  for (var j = 0; j < lines.length; j++) {
    ctx.fillText(lines[j], x, y + j * lineH);
    var lw = ctx.measureText(lines[j]).width;
    if (lw > wmax) wmax = lw;
  }
  return { width: wmax, lines: lines.length };
}

export { renderFlower };
