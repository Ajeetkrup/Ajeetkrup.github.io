import * as THREE from 'three'
import vertexShader from './planet.vert'
import fragmentShader from './planet.frag'
import haloShader from './halo.frag'
import earth from './textures/earth_atmos_2048.jpg'
import night from './textures/black-marble-2016.webp'
import clouds from './textures/earth_clouds_1024.png'

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

// Each track is a tilted circle. The Earth itself occludes its far side.
// Extrude a narrow screen-space ribbon so the line stays crisp at every size.
function orbit(clock, pixel, sweep, { radius, tilt, phase, speed, brightness }) {
  const positions = []
  const indices = []
  const steps = 384
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    positions.push(t, -1, 0, t, 1, 0)
    const j = i * 2
    if (i) indices.push(j - 2, j - 1, j, j, j - 1, j + 1)
  }
  const strip = new THREE.BufferGeometry()
  strip.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  strip.setIndex(indices)
  const track = new THREE.Group()
  track.rotation.z = tilt
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { pixel, clock, sweep, radius: { value: radius }, phase: { value: phase },
      speed: { value: speed }, brightness: { value: brightness } },
    vertexShader: `
      uniform float radius, pixel;
      varying float path, across;
      void main() {
        path = position.x;
        across = position.y;
        float a = path * 6.2831853;
        vec3 pos = radius * vec3(cos(a), -.21 * sin(a), .9777 * sin(a));
        pos.xy += normalize(vec2(.21 * cos(a), -sin(a))) * across * pixel;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.);
      }`,
    fragmentShader: `
      uniform float clock, phase, speed, brightness, sweep;
      varying float path, across;
      void main() {
        float trail = fract(path - phase + clock * speed);
        float head = sweep - (1. - path);
        float ink = .14 + .22 * smoothstep(-.04, .04, head);
        float intensity = (ink + .64 * exp(-trail * 28.) + .6 * exp(-abs(head) * 28.)) * brightness;
        float alpha = (1. - smoothstep(.12, 1., abs(across))) * intensity;
        gl_FragColor = vec4(.68,.82,1.,alpha);
      }`
  })
  material.forceSinglePass = true
  const line = new THREE.Mesh(strip, material)
  line.frustumCulled = false
  line.renderOrder = 2
  const beacon = new THREE.Mesh(new THREE.PlaneGeometry(.14, .14), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying vec2 v;
      void main() {
        v = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `varying vec2 v;
      void main(){
        float r = length(v);
        float core = 1. - smoothstep(.095,.16,r);
        gl_FragColor = vec4(mix(vec3(.26,.61,1.),vec3(1.),core),
          core + exp(-r * 4.) * (1. - smoothstep(.65,1.,r)));
      }`
  }))
  beacon.renderOrder = 3
  track.add(line, beacon)
  return {
    track,
    update() {
      const angle = (phase - speed * clock.value) * Math.PI * 2
      const s = radius * Math.sin(angle)
      beacon.position.set(radius * Math.cos(angle), -.21 * s, .9777 * s)
    }
  }
}

async function init() {
  // Opening the hosted build from disk blocks external WebGL textures. The
  // portable version uses data URLs, so it works with the file protocol too.
  if (navigator.connection?.saveData || (location.protocol === 'file:' && !earth.startsWith('data:'))) return
  const stage = document.querySelector('.stage')
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })
  if (!gl) return
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
  const scene = new THREE.Scene()
  const extent = 1.68
  const camera = new THREE.OrthographicCamera(-extent, extent, extent, -extent, .01, 20)
  camera.position.z = 5
  const uniforms = {
    clock: { value: 0 },
    sun: { value: new THREE.Vector3(-.77, .64, -.61).normalize() }
  }
  const loader = new THREE.TextureLoader()
  await Promise.all(Object.entries({ earth, night, clouds }).map(async ([key, url]) => {
    const texture = await loader.loadAsync(url)
    texture.wrapS = THREE.RepeatWrapping
    texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
    if (key === 'night') texture.format = THREE.RedFormat
    uniforms[key] = { value: texture }
  }))
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 224, 144),
    new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader }))
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(extent * 2, extent * 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false, premultipliedAlpha: true,
    vertexShader: `varying vec2 v;
      void main() {
        v = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: haloShader
  }))
  halo.renderOrder = 1
  const pixel = { value: .003 }
  const sweep = { value: 1.25 }
  const paths = [
    orbit(uniforms.clock, pixel, sweep, { radius: 1.39, tilt: .59, phase: .465, speed: .018, brightness: 1.28 }),
    orbit(uniforms.clock, pixel, sweep, { radius: 1.26, tilt: .42, phase: .08, speed: .011, brightness: .84 })
  ]
  scene.add(planet, halo, ...paths.map(path => path.track))
  stage.append(canvas)
  const space = document.querySelector('.space')
  const sky = space.querySelector('.sky')
  const playback = space.querySelector('.playback')
  const dialog = document.querySelector('dialog')
  let visible = true, lost = false, frame = 0, lastTime = 0, paused = false
  let arriving = stage.getAnimations().length > 0
  let x = 0, y = 0, targetX = 0, targetY = 0, drag = 0, turn = 0, pointer

  function requestDraw() {
    if (visible && !lost && !frame) frame = requestAnimationFrame(draw)
  }
  function draw(now) {
    frame = 0
    if (!visible || lost || dialog.open || document.hidden) return
    const animate = !paused && !reducedMotion.matches
    const delta = Math.min(.062, (now - lastTime) / 1000)
    lastTime = now
    if (animate) uniforms.clock.value += delta
    const time = uniforms.clock.value
    if (arriving) {
      sweep.value = animate ? Math.min(time / .68 * 1.25, 1.25) : 1.25
      arriving = sweep.value < 1.25
    }
    const ease = animate ? 1 - Math.exp(-delta * 6) : 1
    x += (targetX - x) * ease
    y += (targetY - y) * ease
    turn += (drag - turn) * Math.min(1, 2 * ease)
    planet.rotation.set(.36 + y * .035,
      -2.47 + turn + time * .018 + x * .045, -.085, 'ZXY')
    for (const path of paths) path.update()
    scene.rotation.z = .025 * y
    if (Math.abs(targetX - x) + Math.abs(targetY - y) > .002) {
      sky.style.transform = 'translate3d(' + (-x * 8) + 'px,' + (y * 8) + 'px,0)'
    }
    renderer.render(scene, camera)
    if (!stage.classList.contains('loaded')) stage.classList.add('loaded')
    if (animate) requestDraw()
  }

  function resize() {
    const width = canvas.clientWidth
    if (!width) return
    renderer.setPixelRatio(Math.min(Math.max(devicePixelRatio, 1.22), 2, 1760 / width))
    renderer.setSize(width, width, false)
    pixel.value = Math.max(.0026, 2 * extent / width * .93)
    requestDraw()
  }
  new ResizeObserver(resize).observe(stage)
  resize()
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) requestDraw()
  }).observe(space)

  stage.addEventListener('pointerdown', event => {
    if (event.button || !event.isPrimary) return
    pointer = { x: event.clientX, drag, id: event.pointerId }
    stage.setPointerCapture(event.pointerId)
  })
  stage.addEventListener('lostpointercapture', () => { pointer = null })
  window.addEventListener('pointermove', event => {
    if (!reducedMotion.matches && !paused && event.pointerType !== 'touch' && visible) {
      targetX = event.clientX / innerWidth * 2 - 1
      targetY = 1 - event.clientY / innerHeight * 2
    }
    if (pointer?.id === event.pointerId) {
      drag = pointer.drag + (event.clientX - pointer.x) * 3.6 / stage.clientWidth
      requestDraw()
    }
  })

  function syncMotion() {
    playback.hidden = lost || reducedMotion.matches
    playback.title = paused ? 'Resume globe' : 'Pause globe'
    playback.setAttribute('aria-label', playback.title)
    playback.querySelector('use').setAttribute('href', paused ? '#start-motion' : '#stop-motion')
    requestDraw()
  }
  playback.addEventListener('click', () => {
    paused = !paused
    syncMotion()
  })
  reducedMotion.addEventListener('change', syncMotion)
  syncMotion()
  document.addEventListener('visibilitychange', requestDraw)
  dialog.addEventListener('close', requestDraw)
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault()
    lost = true
    stage.classList.remove('loaded')
    syncMotion()
  })
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false
    syncMotion()
  })
}

init().catch(error => console.warn('Using the still Earth image.', error))
