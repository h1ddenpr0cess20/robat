/**
 * A baseball in the air: gravity, drag and the Magnus lift of its spin. Pure functions on plain arrays, so the cage
 * (cage.js), the pitching machine's aiming and the tests all fly the same ball. And the open field the cage's screen
 * projects a hit onto: where it would have come down, fair or foul, over the fence or not (`flyBatted`).
 *
 * The field's frame: meters, y up, home plate's back point at the origin, the pitching machine down −z, first base on
 * the +x side. The ball is `{ p: [x, y, z], v: [vx, vy, vz], w: [wx, wy, wz] }` (w the spin, radians a second).
 */
export const BALL = Object.freeze({ r: 0.0369, m: 0.145 });
const AREA = Math.PI * BALL.r * BALL.r;
const RHO = 1.2;
export const G = 9.81;
/** Spin fades slowly in flight, about 3% a second. */
const SPIN_LIFE = 30;

/** Lift coefficient for spin factor S = rω / v (Sawicki, Hubbard & Stronge's fit to wind-tunnel data). */
export const liftOf = (S) => (S < 0.1 ? 1.5 * S : 0.09 + 0.6 * S);
/** Drag coefficient: about 0.35 for a baseball at game speeds, a little more with a lot of spin. */
export const dragOf = (S) => 0.33 + 0.1 * Math.min(S, 0.4);

const len = (a) => Math.hypot(a[0], a[1], a[2]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** The acceleration on a ball moving at `v` spinning at `w` (with `extra`, a force per kilogram, for a knuckleball's flutter). */
export function accel(v, w, extra = null) {
  const speed = len(v) || 1e-9, spin = len(w);
  const S = (BALL.r * spin) / speed;
  const kd = (0.5 * RHO * AREA * dragOf(S) * speed) / BALL.m;
  const a = [-kd * v[0], -G - kd * v[1], -kd * v[2]];
  if (spin > 1e-6) {
    // Lift along ω̂ × v̂, in proportion to the speed squared.
    const kl = (0.5 * RHO * AREA * liftOf(S) * speed * speed) / BALL.m;
    const c = cross(w, v), cl = len(c) || 1;
    for (let i = 0; i < 3; i++) a[i] += (kl * c[i]) / cl;
  }
  if (extra) for (let i = 0; i < 3; i++) a[i] += extra[i];
  return a;
}

/** One step of `dt` in the air (midpoint rule). */
export function stepAir(ball, dt, extra = null) {
  const { p, v, w } = ball;
  const a0 = accel(v, w, extra);
  const vm = [v[0] + a0[0] * dt / 2, v[1] + a0[1] * dt / 2, v[2] + a0[2] * dt / 2];
  const a1 = accel(vm, w, extra);
  for (let i = 0; i < 3; i++) { p[i] += vm[i] * dt; v[i] += a1[i] * dt; }
  const fade = Math.exp(-dt / SPIN_LIFE);
  for (let i = 0; i < 3; i++) w[i] *= fade;
  return ball;
}

export const clone = (b) => ({ p: [...b.p], v: [...b.v], w: [...b.w] });

// ———————————————————————————————————————————————— the pitch

/**
 * Where a pitch thrown from `from` at `speed` m/s in direction (yaw, pitch) with spin `w` crosses the plane z = `atZ`,
 * and when. Null if it falls short.
 */
export function crossing(from, speed, yaw, pitch, w, atZ, extra = null, dt = 1 / 600) {
  const b = { p: [...from], v: [Math.sin(yaw) * Math.cos(pitch) * speed, Math.sin(pitch) * speed, Math.cos(yaw) * Math.cos(pitch) * speed], w: [...w] };
  let t = 0;
  while (b.p[2] < atZ) {
    const z0 = b.p[2], x0 = b.p[0], y0 = b.p[1];
    stepAir(b, dt, typeof extra === 'function' ? extra(t) : extra);
    t += dt;
    if (b.p[1] < 0 || t > 5) return null;
    if (b.p[2] >= atZ) {
      const f = (atZ - z0) / (b.p[2] - z0);
      return { x: x0 + (b.p[0] - x0) * f, y: y0 + (b.p[1] - y0) * f, t: t - dt + dt * f };
    }
  }
  return { x: b.p[0], y: b.p[1], t };
}

/**
 * Aims a pitch: the direction (yaw, pitch) that brings a ball thrown from `from` at `speed` with spin `w` through
 * (x, y) on the plane z = `atZ`. A few rounds of Newton's method on the flight itself, so the break is allowed for.
 */
export function aimPitch(from, speed, w, target, atZ, extra = null) {
  const dz = atZ - from[2];
  let yaw = Math.atan2(target.x - from[0], dz), pitch = Math.atan2(target.y - from[1], dz) + 0.02;
  for (let i = 0; i < 8; i++) {
    const c = crossing(from, speed, yaw, pitch, w, atZ, extra);
    if (!c) { pitch += 0.05; continue; }
    const ex = target.x - c.x, ey = target.y - c.y;
    if (Math.abs(ex) < 0.001 && Math.abs(ey) < 0.001) break;
    const h = 1e-3;
    const cy = crossing(from, speed, yaw + h, pitch, w, atZ, extra), cp = crossing(from, speed, yaw, pitch + h, w, atZ, extra);
    if (!cy || !cp) break;
    const dxdYaw = (cy.x - c.x) / h, dydPitch = (cp.y - c.y) / h;
    yaw += ex / dxdYaw;
    pitch += ey / dydPitch;
  }
  return { yaw, pitch, velocity: [Math.sin(yaw) * Math.cos(pitch) * speed, Math.sin(pitch) * speed, Math.cos(yaw) * Math.cos(pitch) * speed] };
}

// ———————————————————————————————————————————————— the projected field (the screen's)

/** The fence the screen projects onto: 100 m down the lines, 122 m to center, 3 m high. `spray` is the angle from straight away (+ to right field). */
export const FIELD = Object.freeze({ lines: 100, center: 122, fenceHeight: 3, foul: Math.PI / 4, bases: 27.43 });
export const fenceAt = (spray) => FIELD.lines + (FIELD.center - FIELD.lines) * Math.cos(2 * Math.min(Math.abs(spray), FIELD.foul)) ** 1.4;
/** The angle out from home toward (x, z): 0 straight away (−z), + toward right field (+x). */
export const sprayOf = (x, z) => Math.atan2(x, -z);
export const fair = (x, z) => Math.abs(sprayOf(x, z)) <= FIELD.foul;

/** Grass: how much of the ball's fall it keeps on a bounce, what it keeps along the ground, and how fast it slows rolling. */
const GRASS = { bounce: 0.42, keep: 0.68, roll: 3.2 };

/**
 * Flies a batted ball in the open, as the cage's screen projects it: to rest (or, out of the park, to where it comes
 * down). Returns what happened: where it first
 * came down (`carry`, the distance; `landing`, [x, z]), where it stopped (`rest`), the highest it went (`apex`), its
 * hang time, whether it was a home run (over the fence in fair territory), fair or foul, and the path, sampled.
 */
export function flyBatted(start, { dt = 1 / 240, record = 1 / 60, maxTime = 14, extra = null } = {}) {
  const b = clone(start);
  const path = [];
  let t = 0, nextRecord = 0, landing = null, hang = 0, apex = b.p[1], homeRun = false, fence = null, judged = null, rolling = false, bounces = 0;
  while (t < maxTime) {
    if (t >= nextRecord) { path.push([t, b.p[0], b.p[1], b.p[2]]); nextRecord += record; }
    const r0 = Math.hypot(b.p[0], b.p[2]);
    if (rolling) {
      const h = Math.hypot(b.v[0], b.v[2]);
      if (h < 0.15) break;
      const k = Math.max(0, h - GRASS.roll * dt) / h;
      b.v[0] *= k; b.v[2] *= k; b.v[1] = 0;
      b.p[0] += b.v[0] * dt; b.p[2] += b.v[2] * dt;
    } else {
      stepAir(b, dt, extra);
      apex = Math.max(apex, b.p[1]);
      if (b.p[1] <= BALL.r) {
        b.p[1] = BALL.r;
        bounces++;
        if (!landing) { landing = [b.p[0], b.p[2]]; hang = t; }
        if (fence === 'over') break;
        const down = -b.v[1];
        b.v[1] = down * GRASS.bounce;
        b.v[0] *= GRASS.keep; b.v[2] *= GRASS.keep;
        for (let i = 0; i < 3; i++) b.w[i] *= 0.5;
        if (b.v[1] < 0.8) rolling = true;
      }
    }
    t += dt;
    // The fence: over it is gone, into it comes back.
    const r1 = Math.hypot(b.p[0], b.p[2]), spray = sprayOf(b.p[0], b.p[2]), wall = fenceAt(spray);
    if (!fence && r0 < wall && r1 >= wall && Math.abs(spray) <= FIELD.foul + 0.03) {
      // Over it: a home run if fair; it flies on to where it comes down, for the distance.
      if (b.p[1] > FIELD.fenceHeight && !landing) { homeRun = Math.abs(spray) <= FIELD.foul; fence = 'over'; judged ??= homeRun ? 'fair' : 'foul'; continue; }
      fence = 'wall';
      // Off the wall: the part toward it turned back, and most of it lost.
      const nx = b.p[0] / r1, nz = b.p[2] / r1, into = b.v[0] * nx + b.v[2] * nz;
      b.v[0] -= 1.35 * into * nx; b.v[2] -= 1.35 * into * nz;
      b.v[0] *= 0.6; b.v[2] *= 0.6;
    }
    // Fair or foul: where it first comes down past the bases, or where it passes them (or stops) if it lands short.
    if (!judged) {
      if (landing && Math.hypot(landing[0], landing[1]) > FIELD.bases) judged = fair(landing[0], landing[1]) ? 'fair' : 'foul';
      else if (landing && r1 >= FIELD.bases) judged = fair(b.p[0], b.p[2]) ? 'fair' : 'foul';
    }
  }
  path.push([t, b.p[0], b.p[1], b.p[2]]);
  if (!judged) judged = fair(b.p[0], b.p[2]) && b.p[2] < 0 ? 'fair' : 'foul';
  const carry = landing ? Math.hypot(landing[0], landing[1]) : Math.hypot(b.p[0], b.p[2]);
  return {
    carry, landing, rest: [b.p[0], b.p[2]], restDistance: Math.hypot(b.p[0], b.p[2]), apex, hang, homeRun, fence, fair: judged === 'fair',
    spray: landing ? sprayOf(landing[0], landing[1]) : sprayOf(b.p[0], b.p[2]), bounces, path, time: t,
  };
}

/** The flight's height and place at time `t`, interpolated from its recorded path. */
export function pathAt(path, t) {
  if (t <= path[0][0]) return path[0].slice(1);
  for (let i = 1; i < path.length; i++) {
    if (path[i][0] >= t) {
      const a = path[i - 1], b = path[i], f = (t - a[0]) / (b[0] - a[0] || 1);
      return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f];
    }
  }
  return path.at(-1).slice(1);
}

export const MPH = 0.44704;
export const toMph = (ms) => ms / MPH;
export const toFeet = (m) => m / 0.3048;
