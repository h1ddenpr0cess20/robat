# Robat

A robot in a batting cage, built on the [Madness engine](https://github.com/h1ddenpr0cess20/madness-engine). The sequel
to [Robobowl](https://github.com/h1ddenpr0cess20/robobowl).

Your robot stands in a netted cage under the lights. At the far end a two-wheel pitching machine sits behind its
L-screen and feeds you 15 pitches a round. Aim, time the swing, and drive the ball into the nets. The stat screen
beside the cage shows how hard you hit it, how high, and how far it would have gone. Three target pads hang on the
far net for bonus points.

```sh
npm install
npm run dev        # play
npm test           # flight, hitting, cage, scoring and save tests
npm run calibrate  # remake the swing table (src/swing-table.js) after the engine's robot, swing or bat changes
```

Controls: the mouse aims (the ring is where your sweet spot will meet the ball). The arrows or WASD also move the
aim. Space, Enter or a click swings. L opens the locker, M toggles sound, Esc closes the menu. On a phone, drag to aim
and press SWING.

**Controller** (standard browser layout; e.g. Xbox or DualShock/DualSense): connect it, focus the game and press a
button. Left stick or D-pad aims; hold LB / L1 for faster aim. A / Cross starts a round, swings, and selects
menu items. X / Square and RT / R2 also swing. Start / Options starts a round or opens Machine during play;
Y / Triangle opens the locker, B / Circle goes back. In menus, use the D-pad or stick to move focus and left/right
to adjust a focused slider. Custom color pickers use the mouse or touch. If the browser blocks sound until a
click or key press, click the game once.

## Hitting

The hitting is physics, not dice:

- **Pitches.** The machine's pitches fly with drag and with Magnus lift from their spin: backspin on the fastball,
  topspin on the curve, sidespin on the slider, and a wandering push on the knuckleball. Each pitch is aimed through
  its spot with the break allowed for.
- **The swing.** The swing is the engine's robot swinging the engine's bat, through its `swing` move. The bat's
  position through the swing comes from a table measured off that same robot (`scripts/calibrate-swing.mjs`), so the
  bat you see is the bat that hits.
- **Contact.** Contact is a collision between the ball and the bat's surface. The ball comes off with the bat's
  collision efficiency (best on the sweet spot, dead on the handle), friction, and the backspin or sidespin that
  friction gives it.
- **Timing and height.** Early swings pull the ball, late swings push it the other way. Meet it under its middle and
  it lifts; over it and it goes into the ground.
- **Projected distance.** The open-field flight behind the screen's projected distance uses the same air.

Easier machine settings help you: they draw your aim part of the way onto the ball and correct part of a timing
error. Robo gives no help.

## Scoring

A ball put in play scores a point for every 10 ft of projected distance, plus a point for every mph of exit speed
over 80. Bonuses on top:

- barrel: +25
- projected home run: +50
- side target pad: +50
- center pad: +100

A run of fair balls multiplies the points, up to ×2. A foul keeps the run going; a miss or a called strike ends it.
Taking a ball out of the zone is worth 5.

Each machine setting awards bronze, silver and gold medals for a round. A medal opens the next setting: Rookie, Pro,
All-Star, Robo.

## The locker

The ball's colors and stitching are yours from the start:

- leather and second cover
- both threads and the ink
- the stitch count (40 to 160)
- one thread, split by side, or alternating
- raised or flat seams

The preset balls, bat woods and stains, and robot finishes (resin, steel, chrome, gold, walnut) unlock as your
numbers grow. The locker shows each one close up.

The engine branch this depends on (`package.json`) adds the baseball (`props/baseball`) and the American football.
Switch the dependency to `main` once that branch is merged.
