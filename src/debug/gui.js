import GUI from 'lil-gui'

import { defaultSettings, qualityTiers, rebuild, settings } from '../config.js'
import { cameraModes } from '../camera/cameraRig.js'
import { runFeelProbe } from './feelProbe.js'

const STORAGE_KEY = 'driving-prototype/tuning'
const PRESETS = ['arcade2019', 'sim']

/**
 * Live tuning panel. Everything here writes straight into `settings`, which the
 * vehicle and camera re-read every step -- no rebuild, no reload.
 *
 * Tuned values can be stashed in localStorage so a good feel survives a
 * refresh, and dumped as JSON to paste back into `src/config.js`.
 */
export function createDebugGui({ vehicle, camera, hud, resize, respawn, RAPIER, debugMode, propStress, gameTest, navTest, audioTest, colliderProbe, shading }) {
  const gui = new GUI({ title: 'Tuning', width: Math.min(300, window.innerWidth - 30) })
  // On a phone the panel would cover most of the screen, so start it shut.
  if (window.matchMedia?.('(pointer: coarse)').matches) gui.close()

  // ---- preset -------------------------------------------------------------
  // A reload, not a live switch: the preset owns the body and world gravity.
  const preset = { value: rebuild.vehicle.preset }
  gui
    .add(preset, 'value', PRESETS)
    .name('vehicle preset (reloads)')
    .onChange((value) => {
      const url = new URL(window.location.href)
      url.searchParams.set('vehicle', value)
      window.location.assign(url)
    })
  const isSim = rebuild.vehicle.preset === 'sim'

  // ---- arcade 2019 --------------------------------------------------------
  // Reference units (doc 01 §7); the preset scales them by worldScale.
  const arcadeFolder = gui.addFolder(`Arcade 2019 (ref units, x${rebuild.worldScale})`)
  const a = settings.arcade
  arcadeFolder.add(a, 'engineForce', 0, 1000, 1).name('engine force')
  arcadeFolder.add(a, 'boostEngineForce', 0, 1500, 1).name('boost engine force')
  arcadeFolder.add(a, 'maxSpeed', 1, 40, 0.01).name('speed cap (u/s)')
  arcadeFolder.add(a, 'boostMaxSpeed', 1, 60, 0.01).name('boost speed cap (u/s)')
  arcadeFolder.add(a, 'brakeForce', 0, 5, 0.01).name('brake')
  arcadeFolder.add(a, 'coastImpulse', 0, 0.5, 0.005).name('coast drag')
  arcadeFolder.add(a, 'steerRate', 1, 40, 0.5).name('steer rate (rad/s)')
  arcadeFolder.add(a, 'maxSteer', 0.1, 1, 0.001).name('max steer (rad)')
  const wheelFolder = arcadeFolder.addFolder('Suspension & tyres').close()
  wheelFolder.add(a, 'suspensionStiffness', 5, 300, 1).name('stiffness (x mass)')
  wheelFolder.add(a, 'dampingRelaxation', 0, 10, 0.05).name('damping relaxation')
  wheelFolder.add(a, 'dampingCompression', 0, 10, 0.05).name('damping compression')
  wheelFolder.add(a, 'maxSuspensionTravel', 0, 1, 0.01).name('max travel')
  wheelFolder.add(a, 'frictionSlip', 0, 30, 0.1).name('friction slip')
  wheelFolder.add(a, 'sideFrictionStiffness', 0, 3, 0.01).name('side friction')
  wheelFolder.add(a, 'handbrakeSideFriction', 0, 1, 0.01).name('handbrake (Q) rear grip')
  const extrasFolder = arcadeFolder.addFolder('Flip, hop & antenna').close()
  extrasFolder.add(a, 'flipDelay', 0, 5, 0.1).name('flip delay (s)')
  extrasFolder.add(a, 'flipImpulse', 0, 500, 1).name('flip impulse')
  extrasFolder.add(a, 'hopImpulse', 0, 500, 1).name('horn hop impulse')
  extrasFolder.add(a, 'respawnDrop', 0, 30, 0.5).name('respawn drop (u)')
  extrasFolder.add(a, 'antennaStrength', 0, 50, 0.5).name('antenna kick')
  extrasFolder.add(a, 'antennaDamping', 0, 0.2, 0.001).name('antenna damping')
  extrasFolder.add(a, 'antennaPullBack', 0, 0.1, 0.001).name('antenna spring')
  if (isSim) arcadeFolder.hide()

  // ---- sim vehicle --------------------------------------------------------
  const vehicleFolder = gui.addFolder('Vehicle')
  const v = settings.vehicle
  vehicleFolder.add(v, 'engineForce', 0, 12000, 50).name('engine force (N/wheel)')
  vehicleFolder.add(v, 'reverseForce', 0, 8000, 50).name('reverse force')
  vehicleFolder.add(v, 'brakeForce', 0, 15000, 50).name('brake force')
  vehicleFolder.add(v, 'topSpeed', 5, 80, 1).name('top speed (m/s)')
  vehicleFolder.add(v, 'drivetrain', ['rwd', 'fwd', 'awd']).name('drivetrain')

  const steerFolder = vehicleFolder.addFolder('Steering').close()
  steerFolder.add(v, 'maxSteerAngle', 0.1, 1.2, 0.01).name('max angle (rad)')
  steerFolder.add(v, 'steerSpeed', 0.5, 20, 0.1).name('turn-in rate')
  steerFolder.add(v, 'steerReturnSpeed', 0.5, 20, 0.1).name('recentre rate')
  steerFolder.add(v, 'lowSpeedSteerScale', 0.05, 1, 0.01).name('authority @ 0 m/s')
  steerFolder.add(v, 'steerRampSpeed', 0.5, 30, 0.5).name('full authority @ (m/s)')
  steerFolder.add(v, 'highSpeedSteerScale', 0.1, 1, 0.01).name('authority @ top speed')

  const gripFolder = vehicleFolder.addFolder('Grip & drag').close()
  gripFolder.add(v, 'lateralGrip', 0, 1.5, 0.01).name('lateral grip')
  gripFolder.add(v, 'tireFriction', 0.2, 6, 0.05).name('tyre friction limit')
  gripFolder.add(v, 'rollingResistance', 0, 400, 5).name('rolling resistance')
  gripFolder.add(v, 'airDrag', 0, 20, 0.1).name('air drag')
  gripFolder.add(v, 'downforce', 0, 60, 0.5).name('downforce')
  gripFolder.add(v, 'handbrakeGripScale', 0, 1, 0.01).name('handbrake grip')
  gripFolder.add(v, 'handbrakeForce', 0, 12000, 100).name('handbrake force')

  // ---- suspension ---------------------------------------------------------
  const suspFolder = gui.addFolder('Suspension').close()
  const s = settings.suspension
  suspFolder.add(s, 'restLength', 0.1, 0.9, 0.01).name('rest length (m)')
  suspFolder.add(s, 'stiffness', 5000, 120000, 500).name('stiffness (N/m)')
  suspFolder.add(s, 'damping', 0, 20000, 100).name('damping (N/(m/s))')
  suspFolder.add(s, 'antiRoll', 0, 40000, 250).name('anti-roll bar')
  suspFolder.add(s, 'maxForce', 10000, 300000, 1000).name('force clamp')

  const bodyFolder = gui.addFolder('Chassis').close()
  bodyFolder.add(settings.body, 'linearDamping', 0, 2, 0.01).name('linear damping')
  bodyFolder.add(settings.body, 'angularDamping', 0, 5, 0.01).name('angular damping')
  bodyFolder.add(settings.body, 'airRighting', 0, 20000, 100).name('air self-righting')
  if (!isSim) for (const folder of [vehicleFolder, suspFolder, bodyFolder]) folder.hide()

  // ---- camera -------------------------------------------------------------
  gui.add(settings, 'cameraMode', cameraModes).name('camera (C)').listen()

  // Reference camera; distances in reference units x worldScale (doc 07 §2).
  const isoFolder = gui.addFolder('Iso camera')
  const iso = settings.isoCamera
  isoFolder.add(iso, 'fov', 15, 80, 0.5).name('fov')
  isoFolder.add(iso, 'pitch', 10, 89, 0.1).name('pitch (deg down)')
  isoFolder.add(iso, 'azimuth', -180, 180, 0.5).name('azimuth (deg E of S)')
  isoFolder.add(iso, 'minDistance', 2, 40, 0.5).name('min distance (u)')
  isoFolder.add(iso, 'zoomRange', 0, 40, 0.5).name('zoom range (u)')
  isoFolder.add(iso, 'followRate', 0.5, 30, 0.05).name('follow rate (1/s)')
  isoFolder.add(iso, 'zoomRate', 0.5, 30, 0.05).name('zoom rate (1/s)')
  isoFolder.add(iso, 'lookAhead', 0, 1, 0.01).name('look-ahead (s)')
  isoFolder.add(iso, 'portraitFraming').name('portrait framing fix')
  isoFolder.add(iso, 'near', 0.05, 5, 0.05).name('near plane (m)')
  // Map look (doc 11 R1): drag, Alt + arrows, minimap, Overview (O), F to return.
  const panFolder = isoFolder.addFolder('Map look').close()
  panFolder.add(iso.pan, 'enabled').name('enabled')
  panFolder.add(iso.pan, 'maxRadius', 40, 200, 1).name('arena limit (m)')
  panFolder.add(iso.pan, 'returnDuration', 0, 2, 0.05).name('return: base (s)')
  panFolder.add(iso.pan, 'returnPerMetre', 0, 0.03, 0.001).name('return: per metre (s)')
  panFolder.add(iso.pan, 'returnMaxDuration', 0.2, 3, 0.05).name('return: cap (s)')
  panFolder.add(iso.pan, 'keySpeed', 0.1, 3, 0.05).name('Alt + arrows speed')
  panFolder.add(iso.pan, 'dragThreshold', 0, 30, 1).name('drag threshold (px)')
  panFolder.add(iso.pan, 'doubleTapMs', 100, 600, 10).name('double-tap window (ms)')
  panFolder.add(iso.pan, 'joystickMargin', 0, 80, 1).name('joystick guard (px)')
  panFolder.add(iso, 'maxZoom', 1, 2.5, 0.05).name('max zoom (overview)')
  panFolder.add(iso, 'zoneRate', 0.2, 6, 0.1).name('zone ease rate (1/s)')
  panFolder.add({ overview: () => camera.toggleOverview() }, 'overview').name('Toggle overview (O)')
  panFolder.add({ home: () => camera.recenter() }, 'home').name('Back to car (F)')
  isoFolder.add({ intro: () => { camera.holdIntro(settings.opening.full); camera.crane(settings.opening.full.craneTime) } }, 'intro').name('Replay opening crane')
  // Hover and click things in the world (doc 16 V7).
  const pointerFolder = isoFolder.addFolder('Hover & click').close()
  const pt = settings.pointer
  pointerFolder.add(pt, 'enabled').name('enabled')
  pointerFolder.add(pt, 'maxDistance', 20, 200, 1).name('reach from camera (m)')
  pointerFolder.add(pt, 'clickMs', 100, 600, 10).name('click: max press (ms)')
  pointerFolder.add(pt, 'longPressMs', 200, 1200, 10).name('touch: long press (ms)')
  pointerFolder.add(pt, 'brighten', 0, 0.5, 0.01).name('hover brighten')
  pointerFolder.add(pt, 'fade', 0, 0.5, 0.01).name('hover fade (s)')
  pointerFolder.add(pt.nudge, 'enabled').name('click nudges light props')
  pointerFolder.add(pt.nudge, 'impulse', 0, 8, 0.1).name('nudge impulse (m/s)')

  // ---- car sound (doc 11 R2) -----------------------------------------------
  const soundFolder = gui.addFolder('Car sound').close()
  const eng = settings.audio.engine
  soundFolder.add(eng, 'speedMultiplier', 0, 5, 0.05).name('progress: speed x')
  soundFolder.add(eng, 'accelMultiplier', 0, 2, 0.05).name('progress: throttle x')
  soundFolder.add(eng, 'easeUp', 0.01, 1, 0.01).name('progress: ease up')
  soundFolder.add(eng, 'easeDown', 0.01, 1, 0.01).name('progress: ease down')
  soundFolder.add(eng, 'pitchMin', 0.2, 2, 0.05).name('pitch min')
  soundFolder.add(eng, 'pitchMax', 0.5, 4, 0.05).name('pitch max')
  soundFolder.add(eng, 'gain', 0, 1, 0.01).name('engine level')
  soundFolder.add(eng, 'volumeMin', 0, 1, 0.01).name('level at progress 0')
  const scr = settings.audio.screech
  soundFolder.add(scr, 'enabled').name('screech')
  soundFolder.add(scr, 'accel', 5, 60, 0.5).name('screech: launch (m/s²)')
  soundFolder.add(scr, 'launchMaxSpeed', 0, 30, 0.5).name('screech: below (m/s)')
  soundFolder.add(scr, 'handbrakeSlip', 0.5, 10, 0.1).name('screech: slide (m/s)')
  soundFolder.add(scr, 'cooldown', 0, 10, 0.5).name('screech: cooldown (s)')
  soundFolder.add(scr, 'gain', 0, 1, 0.01).name('screech level')
  const impactFolder = soundFolder.addFolder('Impact table').close()
  for (const [name, r] of Object.entries(settings.audio.impacts)) {
    const f = impactFolder.addFolder(name).close()
    f.add(r, 'minDelta', 0, 500, 5).name('repeat delay (ms)')
    f.add(r, 'velocityMin', 0, 10, 0.1).name('speed floor (m/s)')
    f.add(r, 'velocityMultiplier', 0, 2, 0.01).name('speed x')
    f.add(r, 'volumeMin', 0, 1, 0.01).name('volume min')
    f.add(r, 'volumeMax', 0, 1, 0.01).name('volume max')
    f.add(r, 'rateMin', 0.1, 2, 0.01).name('rate min')
    f.add(r, 'rateMax', 0.1, 3, 0.01).name('rate max')
  }

  const cameraFolder = gui.addFolder('Chase camera').close()
  const c = settings.camera
  cameraFolder.add(c, 'distance', 2, 30, 0.1).name('follow distance')
  cameraFolder.add(c, 'height', 0.5, 20, 0.1).name('height')
  cameraFolder.add(c, 'positionSmoothing', 0.5, 20, 0.1).name('position smoothing')
  cameraFolder.add(c, 'lookSmoothing', 0.5, 25, 0.1).name('look smoothing')
  cameraFolder.add(c, 'lookAhead', -5, 20, 0.1).name('look ahead')
  cameraFolder.add(c, 'lookHeight', -2, 8, 0.1).name('look height')
  cameraFolder.add(c, 'velocityBlend', 0, 1, 0.01).name('velocity blend')
  cameraFolder.add(c, 'fov', 30, 110, 1).name('fov')
  cameraFolder.add(c, 'speedFovBoost', 0, 40, 0.5).name('fov boost @ top speed')
  cameraFolder.add(c, 'portraitFraming').name('portrait framing fix')

  // ---- rendering ----------------------------------------------------------
  // Every control in this section is a live uniform or a pass toggle, so it
  // can be answered by looking at the screen while dragging it. `bakedAo` at
  // 0 and both post passes off is the pre-polish look, for A/B comparison.
  const renderFolder = gui.addFolder('Rendering')
  renderFolder.add(settings.render, 'bakedAo', 0, 1, 0.01).name('baked AO strength')
  renderFolder.add(settings.render, 'interpolate').name('render interpolation')

  // A preset that just assigns `render.pixelRatioCap` / `post.aa.mode` /
  // `post.enabled` / bloom / `vfx.density` / `lod.distance` and resizes -- picking one and then hand-tuning a field
  // below it is completely fine, see `qualityTiers` in config.js.
  renderFolder
    .add(settings, 'quality', Object.keys(qualityTiers))
    .name('quality preset')
    .onChange((name) => {
      const tier = qualityTiers[name]
      settings.render.pixelRatioCap = tier.pixelRatioCap
      settings.post.aa.mode = tier.aaMode
      settings.post.enabled = tier.postEnabled
      settings.post.bloom.enabled = tier.bloom
      settings.post.tiltShift.enabled = tier.tiltShift
      settings.vfx.density = tier.vfxDensity
      settings.lod.distance = tier.lodDistance
      resize()
      refresh()
    })

  renderFolder
    .add(settings.render, 'pixelRatioCap', 0.5, 3, 0.1)
    .name('pixel ratio cap')
    .onChange(() => resize())

  const floorFolder = renderFolder.addFolder('Floor gradient (screen corners)').close()
  const fl = settings.floor
  floorFolder.addColor(fl, 'topLeft').name('top left')
  floorFolder.addColor(fl, 'topRight').name('top right')
  floorFolder.addColor(fl, 'bottomRight').name('bottom right')
  floorFolder.addColor(fl, 'bottomLeft').name('bottom left')

  const shadingFolder = renderFolder.addFolder('Shading (V1)').close()
  const sd = settings.shading
  shadingFolder.addColor(sd, 'shadowColor').name('shadow colour (multiplier)')
  shadingFolder.add(sd.sun, 'x', -2, 2, 0.01).name('sun x / m height')
  shadingFolder.add(sd.sun, 'z', -2, 2, 0.01).name('sun z / m height')
  const bounceFolder = shadingFolder.addFolder('Warm bounce')
  bounceFolder.add(sd.bounce, 'enabled').name('enabled')
  bounceFolder.addColor(sd.bounce, 'color').name('colour')
  bounceFolder.add(sd.bounce, 'strength', 0, 1, 0.01).name('strength')
  bounceFolder.add(sd.bounce, 'distance', 0.1, 10, 0.1).name('distance (m)')
  bounceFolder.add(sd.bounce, 'power', 0.25, 4, 0.05).name('power')
  bounceFolder.add(sd.bounce, 'angleStrength', 0, 3, 0.05).name('angle strength')
  bounceFolder.add(sd.bounce, 'angleOffset', -1, 1, 0.01).name('angle offset')
  const revealFolder = shadingFolder.addFolder('Reveal')
  revealFolder.add(sd.reveal, 'duration', 0.2, 10, 0.1).name('duration (s)')
  revealFolder.add(sd.reveal, 'curve', 0.25, 4, 0.05).name('curve')
  revealFolder.add(sd.reveal, 'width', 1, 80, 1).name('front width (m)')
  revealFolder.add(sd.reveal, 'amplitude', 0, 20, 0.1).name('rise (m)')
  revealFolder.add(sd.reveal, 'shadowDelay', 0, 3, 0.1).name('shadow delay (s)')
  revealFolder.add(sd.reveal, 'shadowFade', 0, 6, 0.1).name('shadow fade (s)')
  if (shading) revealFolder.add({ play: () => shading.reveal.play({ origin: shading.revealOrigin }) }, 'play').name('Play reveal')

  const blobFolder = renderFolder.addFolder('Prop blob shadows').close()
  const bl = settings.blobShadows
  blobFolder.add(bl, 'enabled').name('enabled')
  blobFolder.add(bl, 'opacity', 0, 1, 0.01).name('opacity')
  blobFolder.add(bl, 'fadeHeight', 0.5, 20, 0.1).name('fade height (m)')
  blobFolder.add(bl, 'fadePower', 0.5, 4, 0.1).name('fade power')

  const shadowFolder = renderFolder.addFolder('Car shadow blob').close()
  const sh = settings.shadow
  shadowFolder.add(sh, 'enabled').name('enabled')
  shadowFolder.add(sh, 'maxOpacity', 0, 1, 0.01).name('opacity (grounded)')
  shadowFolder.add(sh, 'radiusX', 0.2, 4, 0.05).name('half width (m)')
  shadowFolder.add(sh, 'radiusZ', 0.2, 6, 0.05).name('half length (m)')
  shadowFolder.add(sh, 'fadeHeight', 1, 25, 0.5).name('fade-out height (m)')
  shadowFolder.add(sh, 'growth', 0, 0.6, 0.01).name('spread per metre')
  shadowFolder.add(sh, 'groundClearance', 0, 2, 0.01).name('ride height (m)')
  shadowFolder.add(sh, 'offset', 0, 0.3, 0.005).name('lift off surface (m)')

  const postFolder = renderFolder.addFolder('Post-processing')
  postFolder.add(settings.post, 'enabled').name('post enabled')
  postFolder
    .add(settings.post.aa, 'mode', { none: 'none', FXAA: 'fxaa', SMAA: 'smaa', MSAA: 'msaa' })
    .name('AA mode')
  postFolder
    .add(settings.post.aa, 'msaaSamples', { off: 0, '2x': 2, '4x': 4 })
    .name('MSAA samples (if MSAA)')
  const bloomFolder = postFolder.addFolder('Bloom').close()
  bloomFolder.add(settings.post.bloom, 'enabled').name('enabled')
  bloomFolder.add(settings.post.bloom, 'strength', 0, 1.5, 0.01).name('strength')
  bloomFolder.add(settings.post.bloom, 'radius', 0, 1.5, 0.01).name('radius')
  bloomFolder.add(settings.post.bloom, 'threshold', 0, 1.5, 0.01).name('threshold')
  const tiltFolder = postFolder.addFolder('Tilt-shift (reference depth)').close()
  tiltFolder.add(settings.post.tiltShift, 'enabled').name('enabled')
  tiltFolder.add(settings.post.tiltShift, 'strength', 0, 4, 0.05).name('strength (px)')
  tiltFolder.add(settings.post.tiltShift, 'falloff', 0.25, 4, 0.05).name('falloff')
  tiltFolder.add(settings.post.tiltShift, 'onTouch').name('on touch screens')
  const glowFolder = postFolder.addFolder('Glow (reference)').close()
  glowFolder.add(settings.post.glow, 'enabled').name('enabled')
  glowFolder.addColor(settings.post.glow, 'color').name('color')
  glowFolder.add(settings.post.glow, 'x', -1, 2, 0.01).name('position x')
  glowFolder.add(settings.post.glow, 'y', -1, 2, 0.01).name('position y')
  glowFolder.add(settings.post.glow, 'radius', 0, 2, 0.01).name('radius')
  glowFolder.add(settings.post.glow, 'alpha', 0, 1, 0.01).name('alpha')
  const vignetteFolder = postFolder.addFolder('Vignette').close()
  vignetteFolder.add(settings.post.vignette, 'enabled').name('enabled')
  vignetteFolder.add(settings.post.vignette, 'offset', 0, 3, 0.01).name('offset')
  vignetteFolder.add(settings.post.vignette, 'darkness', 0, 2, 0.01).name('darkness')

  // ---- physics (doc 16 V3) --------------------------------------------------
  // Every Rapier collider as a wireframe, in Rapier's debug colours
  // (src/debug/physicsDebug.js). Nothing is drawn or read back while it is off. `npm run probe:colliders` is the scripted check.
  const physicsFolder = gui.addFolder('Physics').close()
  physicsFolder.add(settings.debug, 'showColliders').name('Show colliders')
  if (import.meta.env.DEV && colliderProbe) {
    physicsFolder.add({
      async run() {
        const report = await colliderProbe({ quick: true })
        for (const line of report.fails) console.log(line)
        console.log(report.passed ? 'Collider probe (quick): passed.' : 'Collider probe (quick): failed.', report)
      },
    }, 'run').name('Quick collider probe (console)')
  }

  // ---- debug --------------------------------------------------------------
  const debugFolder = gui.addFolder('Debug').close()
  debugFolder.add(settings.debug, 'forceTouchControls').name('force touch pad')
  debugFolder.add(settings.debug, 'showHud').name('speed HUD').onChange((value) => {
    hud.hidden = !value
  })
  debugFolder.add(settings.debug, 'showFps').name('frame rate')
  if (gameTest) {
    // Phase 6 acceptance: every badge through the real detection paths.
    debugFolder.add({
      async run() {
        const report = await gameTest()
        console.table(report.results)
        console.log(report.passed ? 'Badge test: all badges unlocked.' : 'Badge test: some badges did not unlock.', report)
      },
    }, 'run').name('Run badge test (console)')
  }
  if (import.meta.env.DEV && navTest) {
    // Doc 11 R0: interpolation, pan, zone angles and the flicker sweep (dev builds only).
    debugFolder.add({
      async run() {
        const report = await navTest()
        console.table(report.rows)
        for (const note of report.notes) console.log(note)
        console.log(report.passed ? 'Nav test: all checks passed.' : 'Nav test: some checks failed.', report)
      },
    }, 'run').name('Run nav test (console)')
  }
  if (import.meta.env.DEV && audioTest) {
    // Doc 11 R2: engine progress, tyre screech, impact table, clipping and mute (dev builds only).
    debugFolder.add({
      async run() {
        const report = await audioTest()
        console.table(report.rows)
        for (const note of report.notes) console.log(note)
        console.log(report.passed ? 'Audio test: all checks passed.' : 'Audio test: some checks failed.', report)
      },
    }, 'run').name('Run audio test (console)')
  }
  if (propStress) {
    // Phase 2 budget check: 300 blob shadows under 0.3 ms (see stats in the console).
    const stress = {
      spawn300: () => propStress.spawn(300, vehicle.position),
      clear: () => propStress.clear(),
      stats: () => console.table(propStress.stats()),
    }
    debugFolder.add(stress, 'spawn300').name('Drop 300 test props')
    debugFolder.add(stress, 'stats').name('Prop + blob cost (console)')
    debugFolder.add(stress, 'clear').name('Clear test props')
  }

  // ---- actions ------------------------------------------------------------
  const actions = {
    respawn() {
      if (respawn) {
        respawn()
      } else {
        vehicle.respawn()
        camera.reset()
      }
    },
    /** docs/pursuit-arena/07 targets, in a throwaway world; results in the console. */
    feelProbe() {
      const { rows, sanity, passed } = runFeelProbe({ RAPIER })
      console.table(rows)
      for (const [label, ok] of sanity) console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}`)
      console.log(passed ? 'Feel probe: all targets within tolerance.' : 'Feel probe: some targets out of tolerance.')
    },
    resetTuning() {
      deepAssign(settings, defaultSettings)
      refresh()
    },
    save() {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
    },
    load() {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      try {
        deepAssign(settings, JSON.parse(raw))
        refresh()
      } catch {
        localStorage.removeItem(STORAGE_KEY)
      }
    },
    copyJson() {
      navigator.clipboard?.writeText(JSON.stringify(settings, null, 2))
    },
  }

  gui.add(actions, 'respawn').name('Respawn (R)')
  if (debugMode && !isSim) debugFolder.add(actions, 'feelProbe').name('Run feel probe (console)')
  const ioFolder = gui.addFolder('Tuning I/O').close()
  ioFolder.add(actions, 'save').name('Save to localStorage')
  ioFolder.add(actions, 'load').name('Load from localStorage')
  ioFolder.add(actions, 'resetTuning').name('Reset to defaults')
  ioFolder.add(actions, 'copyJson').name('Copy settings JSON')

  function refresh() {
    for (const controller of gui.controllersRecursive()) controller.updateDisplay()
    hud.hidden = !settings.debug.showHud
  }

  // Restore a previously saved tune, if any.
  actions.load()

  return { gui, refresh }
}

/** Recursive merge that only writes keys the target already declares. */
function deepAssign(target, source) {
  for (const [key, value] of Object.entries(source)) {
    if (!(key in target)) continue
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      deepAssign(target[key], value)
    } else {
      target[key] = value
    }
  }
}
