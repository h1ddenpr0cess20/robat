/**
 * The camera: behind the plate, over the robot's shoulder, looking down the cage at the machine (the stat screen above
 * the far end); then after the ball as it flies; close on the ball for the slow-motion replay of a barrel; and on the
 * ball, the bat or the robot while the locker is open.
 */
import { damp } from './util.js';

export function createDirector(GFX, stage, ctx) {
  const cam = { pos: new GFX.Vector3(0.55, 1.6, 3.0), look: new GFX.Vector3(0, 1.3, -10) };
  const want = { pos: new GFX.Vector3(), look: new GFX.Vector3(), rate: 3 };
  const d = { mode: 'plate', cam, focus: null, showAt: [0.75, 1.3, 1.9] };

  function shot() {
    const { batter, ballPos } = ctx;
    const b = ballPos;
    switch (d.mode) {
      case 'flight': {
        // Following it down the cage, a little behind and above.
        if (b) {
          want.pos.set(b[0] * 0.4 + 0.5, Math.max(1.5, b[1] * 0.5 + 1.2), Math.min(2.9, b[2] + 6));
          want.look.set(b[0] * 0.8, Math.max(0.5, b[1]), b[2] - 3);
          want.rate = 3.2;
        }
        break;
      }
      case 'replay': {
        // Close beside the ball, as it leaves the bat.
        if (b) {
          want.pos.set(b[0] + 0.9, b[1] + 0.25, b[2] + 0.6);
          want.look.set(b[0], b[1], b[2]);
          want.rate = 14;
        }
        break;
      }
      // The locker's shots: what is shown sits left of middle, clear of the menu on the right.
      case 'ball': { // close on the ball, held up in front of the camera
        const [x, y, z] = d.showAt;
        want.pos.set(x + 0.07, y + 0.03, z + 0.36); want.look.set(x + 0.19, y, z); want.rate = 4;
        break;
      }
      case 'bat': {
        const p = batter.group.position;
        want.pos.set(p.x + 1.5, 1.45, p.z + 1.2); want.look.set(p.x + 0.75, 1.15, p.z - 0.4); want.rate = 4;
        break;
      }
      case 'robot': {
        const p = batter.group.position;
        want.pos.set(p.x + 0.9, 1.35, p.z - 2.9); want.look.set(p.x - 0.7, 0.95, p.z); want.rate = 4;
        break;
      }
      default: // the plate: over the robot's shoulder, down the cage
        // On a tall, narrow screen the robot (standing to the left of the plate) falls out of frame: slide the whole
        // view toward it, keeping the line down the cage, until it and the strike zone both fit.
        const slide = Math.max(0, Math.min(1, (1 - stage.camera.aspect) / 0.5));
        want.pos.set(0.45 - 1.05 * slide, 1.62, 2.95);
        want.look.set(0.05 - 1.05 * slide, 1.45, -12);
        want.rate = 3;
    }
  }

  const baseLook = stage.look;
  stage.look = () => {
    baseLook();
    stage.camera.position.copy(cam.pos);
    if (stage.shake > 0.002) stage.camera.position.addScalar((Math.random() - 0.5) * stage.shake);
    stage.camera.lookAt(cam.look);
    stage.camera.updateMatrixWorld();
  };

  d.update = (dt) => {
    shot();
    const k = damp(want.rate, dt);
    cam.pos.lerp(want.pos, k);
    cam.look.lerp(want.look, k);
    // The shadows and the key follow what is looked at.
    stage.target.set(cam.look.x * 0.3, 0, Math.max(-12, Math.min(0, cam.look.z * 0.4)));
  };
  d.cut = () => { shot(); cam.pos.copy(want.pos); cam.look.copy(want.look); };
  return d;
}
