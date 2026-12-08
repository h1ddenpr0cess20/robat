/**
 * The ball in play (the engine's baseball, in the locker's colors and stitching), turned by its spin as it flies, its
 * seams laid across the spin as a four-seam grip has them; and the dead balls on the turf, left where they stopped
 * until the round is over (they share the ball's meshes, so they cost a draw each and nothing more).
 */
import { createBaseball } from 'madness-engine/props/baseball';

const MAX_DEAD = 18;

export function createBall(GFX, scene, look) {
  let ball = createBaseball(GFX, optionsOf(look));
  const holder = new GFX.Group();
  holder.add(ball.group);
  scene.add(holder);
  ball.group.traverse((o) => { o.castShadow = true; });
  holder.visible = false;

  const dead = [];
  const spinQ = new GFX.Quaternion(), axis = new GFX.Vector3();

  function optionsOf(lk) {
    const o = { palette: lk.palette, detail: 1 };
    if (lk.custom) {
      o.colors = { leather: lk.leather, cover2: lk.cover2, stitches: lk.stitches, stitches2: lk.stitches2, ink: lk.ink };
      o.stitches = lk.count; o.pattern = lk.pattern; o.style = lk.style;
    }
    return o;
  }

  const me = {
    get model() { return ball; },
    holder,
    /** Puts it at `p`, showing. */
    at(p) { holder.position.set(...p); holder.visible = true; },
    hide() { holder.visible = false; },
    /** Lines the four-seam axis up with spin `w` (world), so the seams cross the front four times a turn. */
    orient(w) {
      const n = Math.hypot(...w);
      if (n < 1e-6) return;
      const from = new GFX.Vector3(...ball.axes.fourSeam).normalize();
      holder.quaternion.setFromUnitVectors(from, new GFX.Vector3(w[0] / n, w[1] / n, w[2] / n));
    },
    /** Turns it by its spin over `dt`. */
    spin(w, dt) {
      const n = Math.hypot(...w);
      if (n < 1e-6) return;
      axis.set(w[0] / n, w[1] / n, w[2] / n);
      spinQ.setFromAxisAngle(axis, n * dt);
      holder.quaternion.premultiply(spinQ);
    },
    /** Turns it as a ball rolling over the floor by `dx`, `dz`. */
    roll(dx, dz) {
      const d = Math.hypot(dx, dz);
      if (d < 1e-6) return;
      axis.set(dz / d, 0, -dx / d);
      spinQ.setFromAxisAngle(axis, d / ball.radius);
      holder.quaternion.premultiply(spinQ);
    },
    /** Leaves a copy of it on the turf where it stopped. */
    drop(p) {
      // The same tree, the same meshes' geometry and materials.
      const copy = (o) => {
        const c = o.isMesh ? new GFX.Mesh(o.geometry, o.material) : new GFX.Group();
        c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale); c.visible = o.visible; c.castShadow = true;
        for (const k of o.children) c.add(copy(k));
        return c;
      };
      const g = new GFX.Group();
      g.add(copy(ball.group));
      g.position.set(p[0], ball.radius, p[2]);
      g.quaternion.copy(holder.quaternion);
      scene.add(g);
      dead.push(g);
      if (dead.length > MAX_DEAD) scene.remove(dead.shift());
    },
    /** Clears the turf (the round is over: the balls are picked up). */
    sweep() { for (const g of dead) scene.remove(g); dead.length = 0; },
    /** The locker changed it: rebuilt in the new look (the balls on the turf, made of the old one, are picked up). */
    restyle(lk) {
      const next = createBaseball(GFX, optionsOf(lk));
      next.group.traverse((o) => { o.castShadow = true; });
      me.sweep();
      holder.remove(ball.group);
      ball.dispose();
      holder.add(next.group);
      ball = next;
    },
  };
  return me;
}
