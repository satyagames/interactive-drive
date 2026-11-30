/**
 * Single source of truth for every tunable in the prototype.
 *
 * Everything in `settings` is read live each frame, so lil-gui can mutate it
 * without a rebuild. The few values that only take effect when the vehicle or
 * world is (re)built are grouped under `rebuild` and marked in the debug panel.
 *
 * Axis convention (matches three.js Object3D defaults):
 *   local -Z = forward, +X = right, +Y = up
 * A GLTF car exported with the glTF +Z-forward convention needs a 180 deg yaw
 * when parented to the chassis group -- see `rebuild.model.yawOffset`.
 */

export const settings = {
  vehicle: {
    /** Peak drive force per driven wheel, newtons. Main "how punchy" knob. */
    engineForce: 5000,
    /** Drive force when reversing (deliberately weaker than forward). */
    reverseForce: 2400,
    /** Force applied per wheel when braking against current motion. */
    brakeForce: 5200,
    /** Soft speed cap, m/s. Drive force fades to zero as it is approached. */
    topSpeed: 34,

    /** Max road-wheel angle at full lock, radians. */
    maxSteerAngle: 0.58,
    /** How fast the steering angle chases the input, 1/s. */
    steerSpeed: 5.0,
    /** How fast it recentres when the input is released, 1/s. */
    steerReturnSpeed: 7.0,
    /** Steering authority multiplier at a standstill (ramps to 1). */
    lowSpeedSteerScale: 0.55,
    /** Speed (m/s) at which full steering authority is reached. */
    steerRampSpeed: 7,
    /** Steering authority multiplier once `topSpeed` is reached. 1 = no taper. */
    highSpeedSteerScale: 0.45,

    /** Fraction of sideways wheel velocity cancelled per step. 0..1 */
    lateralGrip: 0.85,
    /** Friction-circle limit: max tyre force as a multiple of wheel load. */
    tireFriction: 2.4,
    /** Rolling drag per wheel, N per m/s. Stops it coasting forever. */
    rollingResistance: 20,
    /** Quadratic air drag on the chassis: F = -airDrag * |v| * v. */
    airDrag: 1.6,
    /** Extra downforce, N per (m/s)^2. Keeps it planted at speed. */
    downforce: 9,

    /** Handbrake: lateral grip multiplier on the rear axle (low = drifty). */
    handbrakeGripScale: 0.22,
    /** Handbrake: longitudinal braking force per rear wheel. */
    handbrakeForce: 3600,

    /** 'rwd' | 'fwd' | 'awd' */
    drivetrain: 'rwd',
  },

  /**
   * The 'arcade2019' preset (`src/vehicle/arcadePhysics.js`): Rapier's
   * DynamicRayCastVehicleController driven by the 2019 folio's control model.
   *
   * Every value here is in **reference units**, exactly as recorded in
   * docs/pursuit-arena/01-reference-analysis.md §7, and is scaled by
   * `rebuild.worldScale` at use time following the rules in
   * docs/pursuit-arena/07-feel-targets.md §3: lengths, speeds, forces and
   * impulses x s; times, rates, angles, stiffness (1/s^2, Rapier multiplies it
   * by chassis mass -- verified in Phase 1), damping (1/s) and friction
   * coefficients unscaled. Keeping the reference units means the debug panel
   * and the doc can be compared number for number.
   */
  arcade: {
    /** Drive force per rear wheel. Constant: the reference has no ramp-in. */
    engineForce: 272,
    boostEngineForce: 476,
    /** Speed gate, units/s: drive force is cut at or above it (not faded). */
    maxSpeed: 9.706,
    boostMaxSpeed: 19.41,
    /**
     * Game-feel change from the reference: instead of switching the drive
     * force off at the cap (which toggles every step at full throttle and makes
     * the car surge), fade it over the last `capSoftness` of the cap. Top speed
     * stays within about 1% of the gate; 0 restores the hard gate.
     */
    capSoftness: 0.04,
    /** Brake applied to all four wheels while Space/Ctrl is held. */
    brakeForce: 1.35,
    /**
     * With neither throttle nor reverse held, an impulse of
     * `coastImpulse * |v|` opposes the direction of travel every 1/60 s step.
     * This, not rolling friction, is what slows a coasting car.
     */
    coastImpulse: 0.1,

    /** Steering angle change rate, rad/s (the reference's 0.015 rad/ms). */
    steerRate: 15,
    /** Max road-wheel angle, rad (pi * 0.17). */
    maxSteer: 0.534,

    suspensionStiffness: 50,
    dampingRelaxation: 1.8,
    dampingCompression: 1.5,
    maxSuspensionTravel: 0.3,
    maxSuspensionForce: 100000,
    frictionSlip: 10,
    sideFrictionStiffness: 1,
    /**
     * Our addition, not in the reference: rear side-friction multiplier while
     * the handbrake (Q) is held, for a deliberate drift. 1 disables it.
     */
    handbrakeSideFriction: 0.3,

    /** Visual wheel spin while a driven wheel slides, rad/s. */
    slidingWheelSpin: -30,
    /** Sideways speed (units/s) above which a wheel counts as sliding. */
    slideSpeed: 1,

    /** Auto-flip when the chassis up axis . world up stays below this... */
    flipUpDot: 0.5,
    /** ...for this long, s. */
    flipDelay: 1,
    /** Time after a flip before another can trigger, s. */
    flipCooldown: 1,
    /** Upward impulse, applied 0.1 units off-centre so it rolls the car over. */
    flipImpulse: 150,
    flipLever: 0.1,

    /** Horn (H) hop impulse and its minimum spacing, s. */
    hopImpulse: 150,
    hopCooldown: 0.4,
    /** Respawn drops the car from this height above the spawn point. */
    respawnDrop: 12,

    /** Antenna spring, per 1/60 s step (reference `Car.js` values). */
    antennaStrength: 10,
    antennaDamping: 0.035,
    antennaPullBack: 0.02,
  },

  suspension: {
    /** Uncompressed distance from the wheel anchor to the wheel centre, m. */
    restLength: 0.34,
    /** Spring rate per wheel, N/m. Higher = stiffer, less body roll. */
    stiffness: 34000,
    /** Shock damping per wheel, N per m/s. Higher = less bounce. */
    damping: 3400,
    /** Safety clamp on a single wheel's spring force, N. */
    maxForce: 90000,
    /** Anti-roll bar rate, N per m of left/right travel difference. */
    antiRoll: 7000,
  },

  body: {
    /** Global linear damping on the chassis rigid body. */
    linearDamping: 0.06,
    /** Global angular damping. Raise if the car feels twitchy in yaw. */
    angularDamping: 0.75,
    /** Mid-air self-righting torque, N.m per radian of tilt. */
    airRighting: 3200,
  },

  camera: {
    /** Near clip plane, m. The chase view sits close to the car, so it stays small. */
    near: 0.3,
    /** Horizontal distance the camera trails behind the car, m. */
    distance: 9.5,
    /** Height above the car, m. */
    height: 4.0,
    /** Position follow rate, 1/s. Higher = tighter, lower = laggier. */
    positionSmoothing: 4.0,
    /** Look-at follow rate, 1/s. Keep above positionSmoothing. */
    lookSmoothing: 7.0,
    /** How far ahead of the car the camera aims, m. */
    lookAhead: 5.0,
    /** Height of the aim point above the car, m. */
    lookHeight: 1.1,
    /**
     * 0 = always sit behind the car's nose, 1 = always sit behind its velocity.
     * Blending in some velocity makes reversing and drifting read better.
     */
    velocityBlend: 0.35,
    /** Base vertical field of view, degrees. */
    fov: 62,
    /** Extra FOV added at `topSpeed` for a sense of speed. */
    speedFovBoost: 10,
    /**
     * A portrait phone has a narrow horizontal FOV, so the car ends up filling
     * the frame. When true, the camera eases back and widens on tall viewports
     * to restore roughly the framing you tuned on desktop.
     */
    portraitFraming: true,
  },

  /** Which camera drives the view: 'iso' (default, the reference's) or 'chase'. C toggles. */
  cameraMode: 'iso',

  /**
   * The reference's camera (docs/pursuit-arena/07 §2): fixed world yaw and
   * pitch, narrow FOV, never rotates with the car. Distances are reference
   * units, scaled by `rebuild.worldScale` like the arcade car.
   */
  isoCamera: {
    fov: 40,
    /**
     * Near clip plane, m. The iso view is never closer than ~11 m to what it
     * looks at, and depth precision scales with this: 1 m (the reference's
     * value) is ten times finer than the old 0.1 m at the overview distance.
     */
    near: 1,
    /**
     * Far clip plane, m (V4): the fog's end (`rendering.sky.fogFar`), past
     * which everything is fully fogged, so nothing can pop. The reference's
     * 80 u (128 m) visibly clipped districts along the top of the frame when
     * zoomed out (lookdev/V4 farplane/), so it isn't used. Was 1000.
     */
    far: 240,
    /** Degrees below horizontal (C2: atan(1.15 / hypot(1.135, 1.45))). */
    pitch: 32.0,
    /** Camera position seen from the car, degrees east of due south (C3). */
    azimuth: 38.05,
    /** distance = minDistance + zoomRange * zoom, zoom in 0..1 (C4). */
    minDistance: 14,
    zoomRange: 15,
    defaultZoom: 0.5,
    /** Exponential follow / zoom rates, 1/s (C5, C6: 0.15 and 0.1 per 60 Hz frame). */
    followRate: 9.75,
    zoomRate: 6.32,
    /** Zoom change per wheel deltaY pixel (C6). */
    wheelSensitivity: 0.001,
    /**
     * Seconds of velocity added to the aim point. 0 = the reference (no
     * look-ahead); a small value (~0.15) leads the car slightly at speed.
     */
    /**
     * Seconds of the car's velocity the aim point leads by (smoothed), capped
     * at `lookAheadMax` m. The reference has none; a little lets you see where
     * you are going at boost speed without changing the framing at rest.
     */
    lookAhead: 0.12,
    lookAheadMax: 5,
    lookAheadRate: 3,
    /** Highest wheel/pinch zoom (1 = the reference's max distance). Above 1 is an overview. */
    maxZoom: 1.8,
    /**
     * Drag the floor to look around (the reference's camera pan). The grabbed
     * point stays under the pointer; any driving input eases the view back.
     */
    pan: {
      enabled: true,
      /** Furthest the view may wander from the arena centre, m. */
      maxRadius: 150,
      /**
       * The glide back to the car (driving, F, a double-click, the Back to car
       * chip) and to a minimap or Overview point: `returnDuration` s plus
       * `returnPerMetre` s for every metre to go, never more than
       * `returnMaxDuration`. Instant under reduced motion.
       */
      returnDuration: 0.7,
      returnPerMetre: 0.008,
      returnMaxDuration: 1.3,
      /** Pixels the pointer must move before a press becomes a drag (taps stay clicks). */
      dragThreshold: 6,
      /** Two taps or clicks this close together (ms, CSS px) re-centre the view. */
      doubleTapMs: 350,
      doubleTapSlop: 30,
      /** A press within this many CSS px of the touch joystick never pans. */
      joystickMargin: 28,
      /** Alt + arrow keys: camera distances per second (so it is faster when zoomed out). */
      keySpeed: 0.9,
    },
    /**
     * Camera zones (the reference tilts steeper over its project boards and
     * turns its blur off there). While the car is inside a zone the pitch
     * eases to `pitch` (optional) and the tilt-shift blur to `tiltShift` x
     * its normal strength (optional; 0 = none, for places with boards to
     * read); leaving restores both. Circles in game space (x, z, radius m);
     * the first zone that contains the car wins. Zoom stays the visitor's.
     */
    zoneRate: 1.6,
    zones: [
      { id: 'decade_drive', x: 0, z: 70, radius: 26, pitch: 46, tiltShift: 0 },
      { id: 'hq', x: 0, z: 0, radius: 24, pitch: 38 },
      { id: 'memory_lane', x: -91, z: -52, radius: 22, pitch: 42, tiltShift: 0 },
      // The Intelligence Update kiosk in the Innovation Lab: no tilt, just sharp covers.
      { id: 'newsstand', x: -10.5, z: -107, radius: 9, tiltShift: 0 },
    ],
    /** Explore-mode camera flight to a district, and back to the car, s. */
    flyDuration: 1.2,
    /** Same idea as the chase camera's: pull back on tall (portrait) viewports. */
    portraitFraming: true,
  },

  /**
   * Screen-space floor gradient (doc 16 V1.3; `render/floorGradient.js`,
   * `render/sky.js`): four corner colours of the *screen*, shared by the
   * ground and the background, so the floor is always even and has no
   * horizon. Same structure as the reference (darker, more saturated top,
   * lightest bottom right) in our warm-neutral sand family instead of its
   * orange (CLAUDE.md rule 4). Until V1 this was a world-space map (doc 02 §2).
   */
  floor: {
    topLeft: 0xd8b98e,
    topRight: 0xe2c49a,
    bottomRight: 0xf4e6cb,
    bottomLeft: 0xe6cca3,
  },

  /**
   * The 2019-style shading model (doc 16 V1; `src/render/shading/`). Values
   * from folio-2019 scaled by `rebuild.worldScale` (1.6 m per unit) where
   * they are lengths; colours from our palette.
   */
  shading: {
    /**
     * The one shadow colour: a *multiplier*. Full AO occlusion multiplies by
     * it, and blob / car shadows multiply the floor toward it by their alpha,
     * so every shadow is the same warm umber, never grey.
     */
    shadowColor: 0x9c6a45,
    /**
     * The shared sun: horizontal shadow shift per metre of height (prop
     * blobs and the car's blob). Reference sun (-2.5, -2.65, 3.75) in its
     * Z-up frame -> (0.667, -0.707) here.
     */
    sun: { x: 0.667, z: -0.707 },
    /**
     * Warm floor bounce on low surfaces facing down or sideways:
     * mix(colour, bounce, (1 - y/distance)^power * clamp(-n.y * angleStrength + angleOffset) * strength).
     */
    bounce: {
      enabled: true,
      color: 0xc88a4e,
      strength: 0.5,
      /** m (reference 1.75 units). */
      distance: 2.8,
      power: 2,
      angleStrength: 1.5,
      angleOffset: 0.6,
    },
    /**
     * The world reveal: a front expanding from the RFP Gate; geometry behind
     * it rises out of the floor. Then the baked and blob shadows fade in.
     */
    reveal: {
      /** s for the front to cross `radius`. */
      duration: 3,
      /** Exponent on time: > 1 lingers near the origin, where the camera is. */
      curve: 1.6,
      /** m: far enough from the gate to cover the arena. */
      radius: 260,
      /** m over which a point goes from fully sunk to in place. */
      width: 24,
      /** m (reference 3.2 units). */
      amplitude: 5.1,
      /** Shadows wait this long after the front, s, then fade in over `shadowFade` s. */
      shadowDelay: 0.5,
      shadowFade: 3,
    },
  },

  /**
   * Instanced floor blobs for props (`render/blobShadows.js`), modelled on the
   * reference's: no raycasts, offset along a fixed sun direction by height,
   * faded by height and by tilt. The car keeps its own raycast blob below.
   */
  blobShadows: {
    enabled: true,
    /** Overall opacity (reference: 0.5 after the intro fade-in). Colour and sun: `shading`. */
    opacity: 0.5,
    /** Fully faded at this height above the floor, m (3 reference units x 1.6). */
    fadeHeight: 4.8,
    fadePower: 2,
  },

  /** Arena dynamic props (`world/dynamicProps.js`). */
  props: {
    /** Most bodies one district keeps awake; the slowest extra ones are put to sleep. */
    awakeBudget: 60,
    /** Angular damping on free props (rolling resistance stand-in). Read when a district loads. */
    angularDamping: 0.3,
  },

  /**
   * Collision impacts (`world/impacts.js`): Rapier contact-force events,
   * shared by the VFX (sparks, paper, chips) and the Phase 8 SFX.
   * The two thresholds are baked into the colliders when they are created.
   */
  impacts: {
    /** A prop contact counts once it could change the prop's speed by this much in one step, m/s. */
    minDeltaV: 1.5,
    /** The same for the car's own body against walls (it's heavier and scrapes more). */
    carMinDeltaV: 2.5,
    /** Speed change that counts as a full-strength impact, m/s. */
    fullDeltaV: 10,
    /** At most one impact per body this often, ms (doc 05 §3). */
    perBodyMs: 80,
  },

  /**
   * Sound (`src/audio/`, doc 05 §3). Nothing plays -- no AudioContext even
   * exists -- until the first click, tap or key press. Every sound is
   * synthesised (oscillators and noise) until the real files listed in
   * public/audio/MANIFEST.md arrive.
   */
  audio: {
    /** Bus levels, 0..1. The visitor's own choice (the Sound panel) is saved and wins over these. */
    volumes: { master: 0.8, music: 0.45, sfx: 0.8, ambience: 0.6 },
    muted: false,
    /** Most one-shot sounds playing at once (doc 05 §3); more are dropped. */
    maxVoices: 12,
    /** Music level under an open station panel or the Passport. */
    duck: 0.3,
    /** Impacts and one-shots further than this from the car are not played, m. */
    hearing: 60,
    engine: {
      /**
       * The reference's engine "progress" (folio-2019 Sounds.js / Car.js), 0..1:
       *   |forward speed| x speedMultiplier + throttle x accelMultiplier
       * with speed in reference units per 60 Hz frame (m/s / worldScale / 60)
       * and throttle counted as 0.5, or 1 while boosting. It rises fast and
       * falls slowly (`easeUp` / `easeDown` are the reference's per-frame
       * factors at 60 Hz, applied frame-rate independently), and it drives
       * the layer crossfade, the pitch, the level and the brightness.
       * Cruising at the cap is about 0.61, boosting 1, coasting at the cap 0.41.
       */
      speedMultiplier: 2.5,
      accelMultiplier: 0.4,
      easeUp: 0.3,
      easeDown: 0.15,
      /** Pitch multiplier at progress 0 and 1 (doc 05 §3: 0.8 -> 1.8). */
      pitchMin: 0.8,
      pitchMax: 1.8,
      /** Engine level at full progress, and the share of it left at progress 0 (the reference: 0.4 -> 1). */
      gain: 0.52,
      volumeMin: 0.4,
      volumeMax: 1,
      /** Sideways speed (m/s) where the skid starts, and where it is at full level. */
      skidFrom: 2,
      skidFull: 7,
      /** A landing this fast (downward, m/s) thuds; full level 8 m/s above it. */
      landingSpeed: 3.5,
    },
    /**
     * Tyre screech (the reference plays one when forward acceleration spikes,
     * at most once per 5 s). Ours fires on a hard launch (forward acceleration
     * past `accel`, smoothed over `accelSmoothing` s, while a tyre is on the
     * ground and the throttle is down) and on a hard handbrake slide (sideways
     * speed past `handbrakeSlip` with the handbrake held). One shared cooldown,
     * so it can never machine-gun. Level runs from `volumeMin` to `volumeMax`
     * with the slip (how far past the threshold, up to `slipFull` x it); the
     * pitch is random in `rateMin`..`rateMax` so two never sound the same.
     */
    screech: {
      enabled: true,
      /** m/s². Measured peaks (smoothed): a standing start 21.7, a boost start 35.5. */
      accel: 18,
      accelSmoothing: 0.05,
      /**
       * Only from low speed, m/s: the drive force is constant up to the cap, so
       * acceleration alone cannot tell a launch from throttle re-applied at speed.
       */
      launchMaxSpeed: 6,
      /** After the threshold is crossed, the launch is judged for this long (s) and the peak sets the volume. */
      judgeTime: 0.08,
      /** m/s sideways with the handbrake held. Measured: about 2.2 at the cap, 6 to 8 at boost speed. */
      handbrakeSlip: 1.8,
      /** Below this speed (m/s) a handbrake slide makes no screech. */
      handbrakeMinSpeed: 8,
      slipFull: 2,
      /** Seconds between screeches, whatever caused them (the reference: 5). */
      cooldown: 5,
      volumeMin: 0.75,
      volumeMax: 1,
      rateMin: 0.9,
      rateMax: 1.1,
      /** Level of the one-shot at volume 1. */
      gain: 0.3,
    },
    /**
     * Impact sounds per material class (the reference's per-sound table;
     * speeds here are m/s, its units x worldScale). For each hit:
     *   skipped if the same class played less than `minDelta` ms ago,
     *   or if the hit's speed change is not above `velocityMin`;
     *   volume = clamp((speed - velocityMin) x velocityMultiplier, volumeMin, volumeMax)²
     *   rate   = random in rateMin..rateMax (pitch; this is what stops repetition).
     * `car` is the car's own body against something that does not move.
     */
    impacts: {
      metal: { minDelta: 60, velocityMin: 1.5, velocityMultiplier: 0.3, volumeMin: 0.35, volumeMax: 0.9, rateMin: 0.8, rateMax: 1.25 },
      wood: { minDelta: 30, velocityMin: 1.5, velocityMultiplier: 0.6, volumeMin: 0.5, volumeMax: 1, rateMin: 0.75, rateMax: 1.5 },
      paper: { minDelta: 80, velocityMin: 1.5, velocityMultiplier: 0.4, volumeMin: 0.35, volumeMax: 0.8, rateMin: 0.8, rateMax: 1.3 },
      plastic: { minDelta: 60, velocityMin: 1.5, velocityMultiplier: 0.4, volumeMin: 0.35, volumeMax: 0.85, rateMin: 0.8, rateMax: 1.35 },
      brick: { minDelta: 100, velocityMin: 1.6, velocityMultiplier: 0.47, volumeMin: 0.45, volumeMax: 0.92, rateMin: 0.8, rateMax: 1.2 },
      rubber: { minDelta: 80, velocityMin: 1.5, velocityMultiplier: 0.4, volumeMin: 0.4, volumeMax: 0.9, rateMin: 0.85, rateMax: 1.2 },
      car: { minDelta: 100, velocityMin: 3.2, velocityMultiplier: 0.6, volumeMin: 0.45, volumeMax: 0.78, rateMin: 0.8, rateMax: 1.25 },
    },
    music: {
      bpm: 108,
      /**
       * Adaptive music (doc 05 §3): each stem joins once this many passport
       * stamps are earned; the Decade Finale brings in everything.
       */
      unlock: { keys: 0, bass: 2, drums: 5, lead: 8 },
    },
  },

  /**
   * Visual effects (`src/vfx/`, doc 05 §2). Everything is pooled: these caps
   * are allocated once at boot and never grow.
   */
  vfx: {
    enabled: true,
    /**
     * Spawn-count multiplier, set by the quality tier (`qualityTiers`).
     * Caps and pools stay the same size; fewer particles are asked for.
     */
    density: 1,
    /** 'auto' follows prefers-reduced-motion; true / false force it (testing). */
    reducedMotion: 'auto',
    /**
     * HDR multiplier for emissive effects. Matcap surfaces never exceed 1.0
     * (see `post.bloom`), so anything drawn above the bloom threshold is,
     * by construction, an emissive -- that is the bloom "layer".
     */
    emissive: 2.6,
    dust: {
      /** Puffs per second per sliding rear wheel. */
      slideRate: 22,
      /** A landing this fast (downward, m/s) throws a ring of dust. */
      landingSpeed: 3.5,
      landingPuffs: 12,
      color: '#A89C86',
    },
    boost: {
      /** Exhaust flame sprites per second, per pipe. */
      flameRate: 45,
      /** Speed-line opacity at full boost speed. */
      lines: 0.55,
    },
    skid: { width: 0.3, opacity: 0.32, fade: 6, color: '#2B2B2B' },
    /** Paint Trail (doc 02 §3, Studio): green tyre paint inside `radius` m of the Studio. */
    paint: { width: 0.42, opacity: 0.85, fade: 10, color: '#86BC25', radius: 15, minSpeed: 2 },
    confetti: { max: 400, burst: 260 },
    /** Idle twinkles on collectibles within this many metres. */
    sparkleRange: 26,
    /** Golden skin: tiny 10s per second while moving (the Konami egg). */
    tensRate: 14,
    camera: {
      /** FOV punch when boost starts, degrees (doc 05 §2: ±4°). */
      boostKick: 4,
      /** Landings punch inwards. */
      landingKick: -2.5,
      maxKick: 4,
      kickDecay: 3.5,
      landingShake: 0.45,
      impactShake: 0.35,
      stampShake: 0.5,
      /** Metres of shake at full trauma. */
      maxShake: 0.35,
      /** Trauma lost per second. */
      shakeDecay: 1.6,
    },
  },

  /** Landmark level of detail (`world/world.js` updateLod). Set by the quality tier. */
  lod: {
    /** Camera distance to a district's landmarks past which their LOD1 shows, m. */
    distance: 95,
  },

  /** The HUD corners (`ui/hud.js`, doc 05 §5). */
  hud: {
    /** Seconds of driving with nothing new before the corners fade. */
    idleHide: 4,
  },

  /** Enter areas (`world/areas.js`, doc 05 §4). */
  areas: {
    /** Ring fill on entering, s. */
    fillTime: 0.4,
    /** Standing still this long opens the station too, s (0 disables). */
    dwellTime: 1.5,
    /** Below this speed counts as standing still, m/s. */
    dwellSpeed: 0.6,
    /** After opening, the car is held with a soft brake this long unless you accelerate, s. */
    holdTime: 0.6,
    /** Leaving the area closes the panel it opened after this delay, s. */
    closeDelay: 1.0,
    /**
     * The fence that pops up round an active area or exhibit hotspot
     * (`world/areaMarkers.js`; the reference's Area fence: 0.5 units high,
     * back.out(2), 250 ms; 0.5 units x worldScale = 0.8 m here).
     */
    fence: {
      enabled: true,
      height: 0.8,
      riseTime: 0.25,
      dropTime: 0.18,
      overshoot: 2,
      /** Raised this far off the floor so its foot never fights the area's own border, m. */
      lift: 0.1,
      /** Wall opacity at the floor, and what the stripes add (the reference: 0.5 and 0.25). */
      borderAlpha: 0.5,
      strikeAlpha: 0.25,
      /** Stripe period, m, and how many periods pass per second. */
      strikeWidth: 0.9,
      strikeSpeed: 0.35,
      /** Side of the fence round an exhibit hotspot that gives no size of its own, m. */
      hotspotSize: 3,
    },
    /** ENTER / TAP written on the floor beside the active area, on the camera's side. */
    label: {
      enabled: true,
      /**
       * V5: a standing board facing the camera beside the area, so its word reaches the 18 px title rule
       * (flat on the floor it would need 1.2 m capitals). Height of the board, m (width follows the cell).
       */
      height: 1.46,
      /** Gap between the area's edge and the board, m. */
      gap: 0.35,
      /** The board's bottom edge above the floor, m. */
      lift: 0.15,
      /** Fade rate, 1/s. */
      fadeRate: 12,
    },
  },

  /**
   * In-world signs (doc 16 V5): every sign's text is drawn to a target capital height in metres. At default zoom
   * (1280 x 720) a sign facing the camera shows ~26 px per metre (measured, lookdev/V5), the floor ~14 px/m, so
   * the 18 px title and 14 px secondary rules need these capitals (with a little margin). `density` is canvas
   * px per metre (~4x the on-screen size).
   */
  signs: {
    titleCap: 0.74,
    secondaryCap: 0.56,
    floorTitleCap: 1.25,
    density: 128,
  },

  /**
   * The content-driven exhibits (`src/showcase/`, phase LD-C): hotspots you
   * open with Enter, and how the mascots react to the car.
   */
  showcase: {
    /**
     * Hotspot reach is the fence it draws (doc 16 V3): live while the car's
     * footprint touches that square (`areas.fence.hotspotSize` unless the
     * exhibit gives its own). `hotspotSearch` only bounds the candidates, m.
     */
    hotspotSearch: 8,
    /**
     * Boards with pictures on them (Memory Lane, the newsstand, the wins
     * board) fade their images in as the car comes within `boardRevealRadius`
     * m, over `boardRevealTime` s (power4 in/out, as the reference's project
     * boards do), and back out when it leaves. Instant under reduced motion.
     */
    boardRevealRadius: 24,
    boardRevealTime: 1,
    /** A reset pad's fence (its reach), m square; the rebuilt props drop from `resetDropHeight` m. */
    resetPadSize: 3.2,
    resetDropHeight: 5,
    resetStagger: 0.035,
    /** Galleries pick the item nearest the car within this, m (Memory Lane). */
    galleryReach: 4,
    /** Mascots turn to watch the car inside this radius, m. */
    mascotLookRadius: 18,
    /** ... wave inside this one, m. */
    mascotWaveRadius: 9,
    /** ... and speak (the speech bubble) inside this one, m. */
    mascotTalkRadius: 8,
    /** Turn rate towards the car, 1/s (exponential). */
    mascotTurnRate: 4,
    /** Idle squash-and-stretch amplitude (fraction of height). */
    mascotSquash: 0.035,
    /** Seconds between the HQ wins board's flips. */
    winsFlipInterval: 7,
    /** A trophy counts as knocked once moved this far from home, m (or tipped past 50°). */
    trophyKnockDistance: 0.6,
    /** Memory Lane loads its album photos once the car is this close, m. */
    streamRadius: 40,
    /** A champion plate is found within this radius, m. */
    championPickup: 2.4,
  },

  /**
   * Mouse, tap and keyboard interaction with things in the world (doc 16 V7, `world/pointer.js`): hover lights an
   * object (cursor, a soft brighten, a tick, a tooltip); a click does what driving in and pressing Enter does.
   * Targets are analytic boxes, picked once a frame at most and only when the pointer or the camera moved.
   */
  pointer: {
    enabled: true,
    /** Things further than this from the camera never hover or click, m. */
    maxDistance: 90,
    /** A click is a press and release within `pan.dragThreshold` px and under this many ms. */
    clickMs: 250,
    /** Touch: a still press this long shows the tooltip (and never activates), ms. */
    longPressMs: 450,
    /** How far the hovered object is lifted toward white (stays <= 1: nothing new blooms), and the ease time, s. */
    brighten: 0.14,
    fade: 0.12,
    /** An area pad's hover box rises this high, so the pod standing on it hovers too, m. */
    padHeight: 3,
    /** A mascot clicked waves and speaks for this long, s. */
    greetTime: 3.5,
    /** Hover ticks no closer together than this, s. */
    tickGap: 0.12,
    /** The keyboard list (Tab from the game): rebuilt this often, s, with at most `listMax` entries. */
    listInterval: 0.25,
    listMax: 12,
    /**
     * Optional: a click that hits no target but a light dynamic prop gives it a nudge along the ray
     * (one Rapier ray cast per click). Off by default.
     */
    nudge: { enabled: false, impulse: 2.5, maxMass: 40 },
  },

  /** District reveals and the intro (`world/reveal.js`). */
  reveal: {
    /** A district reveals when the car comes within its radius + this, m. */
    distance: 40,
    /** Landmark scale-in, s (with overshoot). */
    scaleTime: 0.9,
    /** Props drop in from this high, m, over `dropTime` s, staggered by distance from the centre. */
    dropHeight: 8,
    dropTime: 0.7,
    stagger: 0.6,
  },

  /**
   * The opening at the RFP Gate (doc 16 V6, lookdev/V6/storyboard.md;
   * `world/opening.js`). Times are seconds after Start. `full` plays the first
   * time a browser sees it, `short` afterwards, `reduced` under reduced motion.
   */
  opening: {
    full: {
      /** Camera start pose: this much steeper (deg) and this much further out; held, then craned down. */
      pitchAdd: 16,
      distanceScale: 1.5,
      craneAt: 1.5,
      craneTime: 2.0,
      /** The golden "10": from this high, a gravity-like fall over `tenTime`. */
      tenAt: 0.4,
      tenHeight: 14,
      tenTime: 0.55,
      /** PURSUIT then ARENA, letter by letter in reading order. */
      lettersAt: 0.8,
      letterStagger: 0.09,
      letterHeight: 10,
      letterTime: 0.45,
      /** The cart is released here from `arcade.respawnDrop` (12 u): it falls ~1.7 s (to its wheels' rest) and lands before `liveAt`. */
      cartAt: 1.3,
      liveAt: 3.0,
      ringSpeed: 1,
    },
    short: { cartAt: 0.05, cartDrop: 4, liveAt: 0.6, ringSpeed: 2, whooshGain: 0.5 },
    reduced: { fade: 0.6, liveAt: 0.6 },
    /** After landing: headlights blink `blinks` times (`blinkOn` s each), then the horn. */
    blinkDelay: 0.1,
    blinks: 2,
    blinkOn: 0.12,
    hornDelay: 0.25,
    /** The HTML caption shows from control-live until `captionOut` s after Start. */
    captionOut: 7.5,
    /** Painted controls: fade time, gone after the car drives this far (m) or after `controlsMax` s. */
    controlsFade: 0.4,
    controlsDistance: 12,
    controlsMax: 15,
    /** Painted controls' offset from the spawn: screen-right and towards the camera, m. */
    controlsRight: 9,
    controlsNear: 1,
    /** Floor label at the gate: capital height (m; the start pose is further out and steeper), pulse Hz. */
    labelCap: 1.5,
    pulseHz: 0.8,
  },

  /** Collectibles (`game/collectibles.js`, doc 03 §2.3). */
  collectibles: {
    /** Pickups within this many metres fly to the car. */
    magnet: 2.0,
    flyTime: 0.18,
    /** Dots within this many seconds of the last one extend the combo. */
    comboWindow: 2.0,
    spinSpeed: 2.0,
    bob: 0.15,
  },

  /** Gameplay tunables that aren't content (`game/`). */
  game: {
    /** "First Drive": metres driven. */
    firstDriveDistance: 25,
    /**
     * "Airtime" badge threshold, s. Doc 03 says 2 s, but doc 07 §1 V15 shows
     * the arena's 15° ramps give 0.39 s (0.77 s boosted), so 2 s is
     * unreachable; 1 s needs a boosted ramp jump plus a horn hop. Decided in
     * Phase 6 (CHANGELOG); change here if a launch pad is ever built.
     */
    airtimeSeconds: 1.0,
    /** Deadline Dash. */
    dash: {
      countdown: 3,
      /** Reaching a checkpoint: within this many metres of it. */
      checkpointRadius: 7,
      /** A "heavy collision": speed drops by more than this in one frame (m/s)... */
      penaltySpeedDrop: 6,
      /** ...at most once per this many seconds. */
      penaltyCooldown: 1,
      /** Give up a run that takes longer than bronze x this. */
      timeoutFactor: 3,
    },
    /** Coin Run: knock every Tax coin within this many seconds of the first. */
    coinRunSeconds: 20,
    /** Paint Trail: seconds of driving in the Studio for the paint-splash skin. */
    paintSeconds: 60,
    /** Easter eggs. */
    hornsAtHq: 10,
    loopsForTrophy: 10,
  },

  /** On-screen touch pad (`input/touch.js`). */
  touch: {
    /** Joystick travel radius, CSS px. */
    joystickRadius: 52,
    /** Fraction of the radius ignored around the centre. */
    deadZone: 0.18,
  },

  /** Gamepad (`input/gamepad.js`), standard mapping. */
  gamepad: {
    stickDeadZone: 0.15,
    triggerDeadZone: 0.05,
  },

  /**
   * Fake contact shadow under the car. Not a shadow map -- a single faded
   * quad placed by a downward raycast, which is all a stylised scene needs
   * and costs one ray plus one transparent quad per frame.
   */
  shadow: {
    enabled: true,
    /**
     * Half-size across the car, m. The falloff texture is an ellipse
     * inscribed in the quad, so anything sized to the car's own footprint is
     * invisible -- every texel that isn't hidden under the bodywork is out at
     * the transparent rim. These are deliberately half a metre oversized.
     */
    radiusX: 1.95,
    /** Half-size along the car, m. */
    radiusZ: 3.35,
    /** Opacity with the wheels on the ground. */
    maxOpacity: 0.82,
    /* Colour: `shading.shadowColor` (a multiplier, shared with the bakes and prop blobs). */
    /** Height above the ground at which the shadow has faded out entirely, m. */
    fadeHeight: 9,
    /** Extra spread per metre of altitude. 0 = the blob never grows. */
    growth: 0.16,
    /** Ride height of the chassis origin at rest, m. Subtracted from the
     *  raycast distance so a grounded car reads as height 0. */
    groundClearance: 0.62,
    /** Lift off the surface, m. Just enough to beat z-fighting. */
    offset: 0.03,
    /** Give up past this drop, m -- off the edge of the world, no shadow. */
    maxDrop: 50,
  },

  /**
   * Post-processing. Every pass is individually switchable and `enabled`
   * bypasses the composer entirely (straight `renderer.render`), so the cost
   * of the whole chain can be measured against zero in one click.
   */
  post: {
    enabled: true,
    /**
     * Anti-aliasing strategy for the composer's render target.
     *
     * Routing through `EffectComposer` bypasses the canvas's own
     * `antialias: true`, and hardware MSAA on the composer's own target used
     * to be the only thing standing in for it -- at a real cost, since MSAA
     * multiplies the target's memory and blend bandwidth by its sample count.
     *
     * Measured with `src/debug/benchmark.js` on this machine (Apple M2, GPU
     * timer queries -- see that file for why wall-clock + `gl.finish()` is
     * *not* trustworthy here, it was tried first and gave physically
     * impossible numbers), full composer chain, bloom off / vignette on:
     *
     * | mode  | 0.79 Mpx | 4096x3072 (12.58 Mpx) |
     * |-------|----------|------------------------|
     * | none  |  1.21 ms |  18.0 ms               |
     * | msaa  |  7.96 ms |  91.2 ms               |
     * | smaa  |  3.03 ms |  41.9 ms               |
     * | fxaa  |  1.72 ms |  24.1 ms               |
     *
     * (no-post baseline, i.e. `renderer.render()` with no composer at all:
     * 0.05 ms / 0.42 ms -- confirms the scene itself is not the cost centre.)
     *
     * Re-measured after the look pass (bevels on every mesh, +1.4k vertices
     * scene-wide; a new gradient sky dome; same texture count, one of them
     * larger). Three runs, same machine:
     *
     * | mode  | 0.79 Mpx      | 4096x3072       |
     * |-------|---------------|-----------------|
     * | none  | 1.40-1.45 ms  | 19.0-20.8 ms    |
     * | msaa  | 8.29-9.69 ms  | 100.5-103.5 ms  |
     * | smaa  | 2.92-3.18 ms  | 44.1-46.3 ms    |
     * | fxaa  | 1.65-2.03 ms  | 25.9-26.7 ms    |
     * | (no post) | 0.04-0.06 ms | 0.43-0.55 ms |
     *
     * i.e. unchanged within run-to-run noise, and the conclusion is unchanged
     * with it: the scene is still nowhere near the cost centre, and the AA
     * pass still is. Worth knowing *why* that was the expected answer rather
     * than a lucky one -- bevels add vertices to a scene whose vertex count
     * was never the bottleneck, and the sky dome is one extra screen's worth
     * of a four-instruction fragment shader.
     *
     * These are ~4x higher than the figure this comment used to cite from
     * the prior session (1.95 ms at 0.79 Mpx, 4x MSAA) -- that number came
     * from the same kind of CPU-side sync this benchmark tried and rejected,
     * and on this GPU/driver stack that sync point doesn't actually wait for
     * the GPU. Treat the table above as the trustworthy one; it was cross-
     * checked against the live production composer at matching resolution
     * and agreed within ~10%.
     *
     * - 'smaa' (default): ~2.6x cheaper than MSAA at both resolutions, and
     *   holds up visually on this geometry's long straight edges -- this is
     *   blockout/low-poly art, not a texture-detail scene, which is exactly
     *   where SMAA's edge-search approach is strongest relative to FXAA's.
     * - 'fxaa': cheaper again (~1.7x cheaper than SMAA, ~4.6x cheaper than
     *   MSAA) but softer on those same edges. Good enough for a lower
     *   quality tier (see `qualityTiers` below), not the default.
     * - 'msaa': the old approach. Kept as an option so these numbers stay
     *   reproducible, and as a fallback if a future effect needs true
     *   multisampling (e.g. MSAA'd geometry edges under a transparent
     *   overlay that a post-AA pass can't reach).
     * - 'none': no AA at all, for A/B comparison only.
     */
    aa: {
      mode: 'smaa',
      /** MSAA sample count when `mode` is 'msaa'. Ignored otherwise. */
      msaaSamples: 4,
    },
    /**
     * Selective bloom for emissive layers only (doc 05 §2), done with HDR
     * rather than a second render pass.
     *
     * Matcaps are 8-bit textures, so nothing a surface can produce exceeds
     * 1.0: after the look pass the frame's linear values stack up as ground
     * 0.73, sky horizon 0.95, headlamps 0.90 (and the Fresnel rim adds at
     * most a few hundredths). The emissive effects -- the Submission Portal,
     * sparks, pickup sparkles, the stamp's light pillar, boost exhaust,
     * fireworks, bulb and beacon halos -- are drawn at
     * `settings.vfx.emissive` (x2.6) into the half-float target. A threshold
     * above 1.0 therefore *is* the layer mask: surfaces can never reach it,
     * emissives always do.
     *
     * Why not three's two-pass selective bloom (darken everything else,
     * render again): it renders the scene twice, doubling the draw calls the
     * performance budget counts (rule 5), and needs every non-bloom material
     * swapped per frame. The HDR band costs nothing extra and gets occlusion
     * right for free (a wall in front of the portal hides its glow).
     *
     * (History: before Phase 7 there were no emissives and no threshold
     * isolated anything -- under 0.90 caught the sky, under 0.73 the ground.)
     */
    bloom: {
      enabled: true,
      /** V1: the reference has no bloom; ours stays for emissives only, subtle (doc 16 V1.6: <= 0.25). */
      strength: 0.25,
      radius: 0.45,
      /** Linear luminance; keep it above 1.0 so matcap surfaces never bloom. */
      threshold: 1.15,
      /** Ramp width above the threshold (UnrealBloomPass's smoothWidth). */
      softness: 0.6,
    },
    /** V1: off, as in the reference (re-enable from #debug to compare). */
    vignette: {
      enabled: false,
      /** Higher = the darkening starts closer to the centre. */
      offset: 1.0,
      darkness: 1.05,
    },
    /**
     * The reference's "miniature" depth (folio-2019 Application.js setPasses):
     * a separable 9-tap blur, horizontal then vertical, mixed in by
     * 1 - sin(pi * y), so the middle band of the screen stays sharp and the
     * top and bottom go soft. As in the reference it stays on for touch
     * screens (V0 read the source: it never turns it off); the low tier
     * turns it off for cost.
     */
    tiltShift: {
      enabled: true,
      /** Blur radius multiplier in CSS pixels, scaled by the DPR (the reference uses 1 on each axis). */
      strength: 1,
      onTouch: true,
      /** Shape: 1 = the reference's 1 - sin(pi*y); higher keeps a wider sharp band. */
      falloff: 1,
    },
    /**
     * The reference's soft radial glow: at (0, 0.25) screen UV (left edge,
     * a quarter up), radius 0.7, alpha 0.55 -- its numbers. The colour is a
     * pale warm pink from our palette rather than its #ffcfe0.
     */
    glow: {
      enabled: true,
      color: '#ffe6da',
      /** Screen UV of the glow centre (0,0 = bottom left). */
      x: 0.0,
      y: 0.25,
      radius: 0.7,
      alpha: 0.55,
    },
  },

  /** Shading knobs that are read live by the material library. */
  render: {
    /** Strength of the Blender AO bake, 0..1. 0 renders pure matcap. */
    bakedAo: 1,
    /**
     * Cap on `window.devicePixelRatio` the renderer will actually use.
     * Composer cost scales close to linearly with pixel count (see the
     * `post.aa` table above), so this is the other big lever on the same
     * budget -- a retina display reporting 2 rendering at that ratio is 4x
     * the pixels of a 1x display at the same CSS size, and this scene's
     * geometry is cheap enough that AA cost dominates the frame, not the
     * render target size doing so.
     *
     * Was 2 (uncapped for any display this prototype is likely to run on).
     * Dropped to 1.5 once the real AA costs above were known: at 2x, even
     * SMAA's ~3.3 ms/Mpx means a modest 1400x900 retina window (2x ~5 Mpx)
     * costs ~16.5 ms on the AA pass *alone*, blowing the entire 60 fps frame
     * budget before the scene or physics get a turn. At 1.5x that same
     * window is only ~2.8 Mpx -- a bit under half the pixels, and the
     * quality loss on this stylised low-poly matcap look (not a
     * detail/texture-driven scene) is far less noticeable than it would be
     * on realistic art. Read live by `renderer.js`'s resize handler.
     *
     * V1 (doc 16): back to 2 on the high tier, the reference's ratio; medium
     * 1.5, low 1. The quality tier sets it; cost measured in lookdev/V1.
     */
    pixelRatioCap: 2,
    /**
     * Render interpolation: blend the car and awake props between the last two
     * fixed physics steps (src/core/physics.js `step.alpha`). Off = snap to the
     * latest step, which stutters whenever a frame runs 0 or 2 steps.
     */
    interpolate: true,
    /**
     * A body that moved further than this in one physics step was teleported
     * (a respawn, a reset, a debug placement), m: never blend across that.
     * The car covers about 0.5 m in a step at boost speed.
     */
    teleportDistance: 3,
  },

  /**
   * Name of the last-applied preset from `qualityTiers` (see below), purely
   * informational -- it is not re-enforced on its own, so hand-tuning
   * `post.aa.mode` / `render.pixelRatioCap` / `post.enabled` afterwards is
   * fine and won't be silently reverted.
   */
  quality: 'high',

  debug: {
    /** #debug -> Physics -> Show colliders: every Rapier collider as a wireframe. */
    showColliders: false,
    /**
     * `npm run probe:colliders` (src/debug/colliderProbe.js, doc 16 V3).
     * penetration: m the car may sit inside a fixed collider for at most
     * `sustainSteps` fixed steps, or `restSteps` while it is slower than
     * `restSpeed` m/s. A hard hit peaks at up to 0.5 m and clears within
     * ~14 steps (0.23 s) on exact boxes too (Decade posts); solver settings
     * (natural frequency 60, 8 iterations) did not shorten it, so only a
     * depth held past that, or held at rest, fails.
     */
    colliderProbe: {
      penetration: 0.05,
      sustainSteps: 15,
      restSteps: 12,
      restSpeed: 0.5,
      /** Stuck: moved less than `stuckMove` m in `stuckSeconds` s, reversing and then forward. */
      stuckMove: 1,
      stuckSeconds: 2,
      /** Throttle time into each landmark, and along each ring road run, s. */
      runSeconds: 2.5,
      roadSeconds: 8,
      /** Dropped props: lowest point may not go below -floorTolerance m, and must sleep within settleSeconds s. */
      floorTolerance: 0.05,
      /** ...and may never dip more than this during the landing (falling through). */
      tunnelDepth: 0.3,
      settleSeconds: 10,
      /** Area entry must happen within this of the drawn edge, m (entered at 0.6 m/s). */
      areaTolerance: 0.06,
      /** Fit report: visual vertices in the car's height band further than fitTolerance m from a collider. */
      band: [0.15, 2.0],
      fitTolerance: 0.05,
    },
    showFps: true,
    /** Force the on-screen touch pad to show on a desktop browser. */
    forceTouchControls: false,
    showHud: true,
  },
}

/**
 * Structural values. Changing these needs `respawn()` (vehicle) or a page
 * reload (world), so they live apart from the live-tunable `settings`.
 */
export const rebuild = {
  vehicle: {
    /**
     * 'arcade2019' (default) or 'sim' (the original force-based model in
     * `src/vehicle/simVehicle.js`). Switching rebuilds the body and the
     * physics world's gravity, so it is a reload, not a live setting: add
     * `?vehicle=sim` to the URL, or use the debug panel's dropdown.
     */
    preset: 'arcade2019',
  },

  /**
   * Reference units -> metres for the arcade preset. 1.6 makes the car about
   * 3.25 m long: toy-sized next to 6-20 m buildings (doc 01 §6).
   */
  worldScale: 1.6,

  /** Arcade-preset geometry, in reference units (doc 01 §7). Scaled by `worldScale`. */
  arcade: {
    chassis: {
      width: 1.02,
      height: 1.16,
      depth: 2.03,
      /**
       * The collider box sits this far above the body origin, and the centre
       * of mass stays at the origin (set explicitly -- Rapier would otherwise
       * put it at the box centre), which is what keeps the car planted.
       */
      offsetUp: 0.41,
      /** Kept unscaled: props keep their reference masses too (doc 07 §3). */
      mass: 40,
      friction: 0,
      restitution: 0.2,
      /** cannon's default body damping, which the reference never changed. */
      linearDamping: 0.01,
      angularDamping: 0.01,
    },
    wheels: {
      radius: 0.25,
      width: 0.24,
      /** Distance ahead of / behind the body origin. */
      frontOffset: 0.635,
      backOffset: 0.475,
      halfTrack: 0.39,
      restLength: 0.1,
    },
    /** World gravity while this preset is active, units/s^2. */
    gravity: -13,
  },

  /**
   * The anniversary cart (docs/pursuit-arena/04 §5), the arcade preset's body.
   * Generated by `npm run art:cart` (blender/scripts/gen_cart.py) already in
   * the physics body's space and size, so it needs no offset or scale -- only
   * the yaw: it is authored nose towards glTF +Z and the game drives to -Z.
   * Its `wheel_*`, `antenna` and `light_*` nodes are read by name
   * (src/vehicle/arcadeVehicle.js).
   */
  cart: {
    url: 'models/cart.glb',
    yawOffset: Math.PI,
  },

  chassis: {
    /** Visual + collider box size in metres (width, height, length). */
    size: { x: 1.68, y: 0.7, z: 4.1 },
    mass: 1250,
    /**
     * Vertical offset of the collider + visual box relative to the wheel
     * anchors. Negative lowers the centre of mass, which is the cheapest way
     * to stop a box-on-springs from rolling over in corners.
     */
    offsetY: -0.12,
    /**
     * Where the car respawns. Overwritten at boot from the world's
     * `spawn_` empty (see `docs/blender-conventions.md`); these are just the
     * fallback if the world has none.
     */
    spawn: { x: 0, y: 1.6, z: 8 },
    /** Respawn orientation, also overwritten from the `spawn_` empty. */
    spawnRotation: { x: 0, y: 0, z: 0, w: 1 },
  },
  wheels: {
    radius: 0.37,
    width: 0.28,
    /** Half the left/right spacing between wheel centres, m. */
    halfTrack: 0.86,
    /** Half the front/rear spacing between wheel centres, m. */
    halfBase: 1.42,
    /** Wheel anchor height in chassis space; the suspension ray starts here. */
    anchorY: 0.0,
  },
  model: {
    /**
     * Yaw applied to an imported GLTF before parenting it to the chassis.
     * The glTF spec says assets face +Z, this project drives towards -Z,
     * so a Math.PI offset is the usual value once real art lands.
     */
    yawOffset: Math.PI,
    /** GLB loaded into the vehicle's `chassis-visual` group. */
    url: 'models/vehicle.glb',
  },
  /**
   * Where the content-driven exhibits stand (`src/showcase/`, phase LD-C).
   * Every position is in its district's local layout frame -- the same frame
   * as blender/scripts/_common.py `Frame.facing_centre`: origin at the
   * district centre, local -Z towards HQ (the gateway side), +X to the right
   * when you face it -- so they follow the district if the map moves. `yaw`
   * is in that frame too (0 = the exhibit's front faces local +Z, the back
   * of the district; 180 = it faces the gateway). Spots were chosen on clear
   * ground from the generated layout: the side band opposite each district's
   * playground, the gateway wings, the plaza rim inside the tree ring.
   * The data itself (names, numbers, covers) is content: content/arena.seed.json `exhibits`.
   */
  /**
   * The V5 floor arrows at the Deadline Loop (baked into the base by blender/scripts/gen_base.py), as click targets
   * (doc 16 V7): one per pillar and the RFP Gate, on its spoke. Keep in step with gen_base.py: the chevron sits at
   * DEADLINE_LOOP outer (44) + 4.5 m, the name at + 10 m; `halfAlong` covers both, `halfAcross` the name's width.
   */
  floorArrows: { from: 46.5, to: 56.5, halfAcross: 3.6, height: 0.4 },
  showcase: {
    mascotsUrl: 'models/mascots.glb',
    mascots: {
      // Beside the spawn, in the first shot of the intro camera.
      percy: { district: 'rfp_gate', lx: -6, lz: 9, yaw: 108 },
      // Buddies stand just inside each pillar's gateway, beside the left or
      // right post (the pillar gateways sit on the Outer Loop road itself).
      rnr: { district: 'rnr', lx: -6.5, lz: -15, yaw: 180 },
      lnd: { district: 'lnd', lx: 6.5, lz: -15, yaw: 180 },
      toolkit: { district: 'toolkit', lx: -6.5, lz: -15, yaw: 180 },
      innovation: { district: 'innovation', lx: 6.5, lz: -15, yaw: 180 },
      culture: { district: 'culture', lx: -6.5, lz: -15, yaw: 180 },
    },
    /** Where the blobs gather at HQ for the Decade Finale: a ring round the tower, m. */
    finaleRing: 15,
    /** The split-flap board on the HQ plaza (world frame: HQ's frame is the arena's). */
    // V5: 5.3 m tall so the figures reach the 14 px rule (0.56 m capitals); row labels are in its panel.
    winsBoard: { lx: -12.5, lz: 12.5, yaw: 25, width: 7.2, height: 5.3, lift: 2.2 },
    /** People of Pursuits: the two gateway wings of each team territory. */
    peopleWall: { inner: 5.2, outer: 11, lz: -14, height: 2.6, cols: 4, tile: [1.22, 0.42], gap: 0.08 },
    rnr: {
      /** Thank It Forward trays, one per award (the award id from the content). */
      trays: {
        // V4: 1 m further out, so the gap to the stadium wall fits a car (the probe wedged one there).
        spot: { lx: -11.6, lz: 4.2, cols: 9, pitch: 0.52 },
        applause: { lx: -11.4, lz: -0.6, cols: 7, pitch: 0.52 },
        outstanding: { lx: -7.6, lz: -0.6, cols: 2, pitch: 0.8 },
      },
      /** BrightStar: six star sculptures, in content order. */
      stars: [
        { lx: 7.4, lz: 4.6 }, { lx: 10.6, lz: 4.6 }, { lx: 7.4, lz: 8.4 },
        { lx: 10.6, lz: 8.4 }, { lx: 7.4, lz: 12.2 }, { lx: 10.6, lz: 12.2 },
      ],
      starHeight: [1.4, 4.6],
    },
    /** Memory Lane: frames on an arc round the Culture plaza (degrees from the gateway, clockwise seen from above). */
    memoryLane: { radius: 16.3, from: -66, to: -162, frame: 0.86, lift: 0.95 },
    /**
     * Reset pads (the reference's playground has them): a floor pad beside a
     * knock-down set that rebuilds it. District-local (lx, lz); `type` is the
     * prop type it rebuilds, `label` a key under showcase.* in ui.json.
     */
    resetPads: [
      // Beside the wall's inner end (bricks span lx 5.7..12.3 at lz -1): V4 put a pod and its area where the pad
      // used to stand (lx 10.6, lz -4.8), and an active area takes Enter from a hotspot.
      { district: 'toolkit', type: 'brick', lx: 2.5, lz: -1.0, label: 'resetWall' },
      // In front of the pin triangle (pins span lx 12.2..15.8, lz -1..2.3; the stars start at lz 4.6).
      { district: 'rnr', type: 'pin', lx: 14, lz: -4.4, label: 'resetPins' },
    ],
    /** The Intelligence Update newsstand: a carousel kiosk you drive round. */
    newsstand: { lx: 10.5, lz: 2, radius: 1.5, height: 3.4 },
    /** The learning bar garden: one planted bar per metric, along local X. */
    learningGarden: { lx: 7.4, lz: 2.6, spacing: 2.6, base: 0.5, perDecade: 1.45 },
    /** Signpost forest: one fingerpost per quick-link group; drive round a post to browse its arms. */
    /**
     * Chronicles champion plates, on rings round the arena (world frame;
     * bearings in degrees clockwise from north, as doc 02). Between the
     * spokes, on the verges: one ring just outside the Deadline Loop, one
     * between the pillars beyond the Outer Loop. The last ring takes any
     * extra names. Every plate has 1.2 m clear of any mesh (raycast-checked
     * against all districts, trees and lamps, Phase LD-C).
     */
    champions: {
      rings: [
        { radius: 47, from: 15, step: 30, count: 12 },
        { radius: 95, from: 22.5, step: 45, count: 8 },
      ],
    },
    signposts: [
      { lx: -12.5, lz: -1.5 },
      { lx: -7.5, lz: 1.5 },
      { lx: -13, lz: 4.5 },
    ],
  },
  physics: {
    gravity: { x: 0, y: -9.81, z: 0 },
    /** Fixed simulation step, seconds. */
    timestep: 1 / 60,
    /** Cap on catch-up steps per frame, so a stall cannot spiral. */
    maxSubSteps: 5,
  },
}

/**
 * The arena (written by `npm run art:export`) + the naming convention
 * `world/world.js` reads out of it. See `docs/blender-conventions.md` and
 * docs/pursuit-arena/04 §2 for the authoring side of this contract.
 */
export const world = {
  /** Lists kit.glb and every district GLB, each tagged 'core' or 'stream'. */
  manifestUrl: 'models/arena.manifest.json',
  collisionPrefix: 'collision_',
  spawnPrefix: 'spawn_',
  triggerPrefix: 'trigger_',
  areaPrefix: 'area_',
  dynamicPrefix: 'dyn_',
  instancePrefix: 'inst_',
  collectPrefix: 'collect_',
  sfxPrefix: 'sfx_',
  animPrefix: 'anim_',
}

/**
 * Shading assets and how they are assigned to geometry.
 *
 * Every surface in the prototype is matcap-shaded: the scene has no real-time
 * lights, and shape reads entirely from the pre-lit sphere textures generated
 * by `tools/generate-matcaps.mjs`. Static geometry additionally multiplies in
 * an ambient-occlusion bake from Blender (`blender/bake_ao.py`) so it sits on
 * the ground instead of floating.
 *
 * Assignment is by object-name prefix rather than by material name, because
 * the names are already the load-bearing contract with Blender -- see
 * `docs/blender-conventions.md`.
 */
export const rendering = {
  matcapPath: 'textures/matcaps/',
  bakePath: 'textures/bake/',
  /**
   * UV channel the AO bake is authored on. `blender/bake_ao.py` always keeps
   * channel 0 free for future art UVs, so this never has to move.
   */
  bakeChannel: 1,

  /** Used for any mesh no rule matches. */
  defaultMatcap: 'neutral',

  /**
   * First matching prefix wins, so order these most-specific-first.
   *
   * The three exhibit accents are spread so no two neighbouring exhibits
   * share one: warm (a), cool (b), deep (c), cool again (d) -- b and d are at
   * opposite ends of the lot, so the repeat never lands in one frame.
   */
  matcapRules: [
    { prefix: 'ground', matcap: 'neutral' },
    { prefix: 'exhibit_a', matcap: 'accent-warm' },
    { prefix: 'exhibit_b', matcap: 'accent-cool' },
    { prefix: 'exhibit_c', matcap: 'accent-deep' },
    { prefix: 'exhibit_d', matcap: 'accent-cool' },
    { prefix: 'ramp_', matcap: 'stone' },
    { prefix: 'vehicle_hull', matcap: 'vehicle' },
    { prefix: 'vehicle_cabin', matcap: 'dark' },
    { prefix: 'vehicle_nose_accent', matcap: 'accent-warm' },
    { prefix: 'vehicle_lamp', matcap: 'ivory' },
    { prefix: 'vehicle_spoiler', matcap: 'accent-warm' },
  ],

  /**
   * Which AO bake each static object samples, by name prefix. Empty while the
   * arena is greybox: the per-district bakes arrive with the Phase 10 art
   * pass (docs/pursuit-arena/04 §4). The prototype world's two bakes went
   * with it in Phase 4.
   */
  bakeRules: [
    // The cart's AO (blender/scripts/gen_cart.py), on its body parts only.
    { prefix: 'cart_', file: 'cart-ao.jpg' },
  ],

  /** Every matcap in public/textures/matcaps/, nameable as `mc_<name>` from Blender. */
  matcaps: [
    'neutral', 'stone', 'accent-warm', 'accent-cool', 'accent-deep', 'ivory', 'dark', 'vehicle',
    // Phase 10 (doc 04 §3).
    'brand-green', 'gold', 'glass', 'paper', 'red-tape',
  ],

  /** Matcaps used by geometry built in code (wheels), not loaded from glTF. */
  wheelMatcap: 'dark',
  hubMatcap: 'ivory',

  /**
   * The background dome (`src/render/sky.js`) paints the floor's screen-space
   * gradient (`settings.floor`) since V1, so only the fog lives here. Matcap
   * materials fog toward that gradient; the colour below is the boot value
   * of three's flat fog, which `shading/index.js` then keeps on the floor's
   * top edge for labels and VFX.
   */
  sky: {
    fog: 0xf1e1c4,
    fogNear: 80,
    fogFar: 240,
  },
}

/** Deep-clone of the defaults, so the debug panel can offer a proper reset. */
export const defaultSettings = structuredClone(settings)

/**
 * Quality presets (doc 06 Phase 10) bundling the knobs that move the
 * frame-time needle. Applying one (Menu → Graphics, `?quality=`, or the
 * `#debug` preset) assigns these fields into `settings` and resizes -- it is
 * a convenience preset, not a mode the rest of the app branches on.
 *
 *   high    SMAA, bloom, full VFX, pixel ratio up to 2 (the reference's), landmark LOD at 95 m
 *   medium  FXAA, bloom, 60% VFX, pixel ratio up to 1.5, LOD at 70 m
 *   low     FXAA, no bloom, 35% VFX, pixel ratio 1, LOD at 45 m
 *
 * Doc 06 also lists "half-res blobs" for Low; our blob shadows are analytic
 * shader quads (src/render/blobShadows.js) with no texture or render target
 * to halve, so Low saves that time through the pixel ratio instead.
 *
 * Only `high` is tuned against this machine's actual measurements; `medium`
 * and `low` are unverified -- there is no lower-end or mobile hardware to
 * test them on yet (the 2020 integrated-GPU laptop target).
 */
export const qualityTiers = {
  high: { pixelRatioCap: 2, aaMode: 'smaa', postEnabled: true, bloom: true, tiltShift: true, vfxDensity: 1, lodDistance: 95 },
  medium: { pixelRatioCap: 1.5, aaMode: 'fxaa', postEnabled: true, bloom: true, tiltShift: true, vfxDensity: 0.6, lodDistance: 70 },
  low: { pixelRatioCap: 1, aaMode: 'fxaa', postEnabled: true, bloom: false, tiltShift: false, vfxDensity: 0.35, lodDistance: 45 },
}
