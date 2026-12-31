import * as THREE from 'three'
import vertexShader from './planet.vert'
import fragmentShader from './planet.frag'
import earth from './textures/earth_atmos_2048.jpg'

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

// The orbit passes behind the globe on its far side.
function orbit(pixel) {
  const radius = 1.43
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
  track.rotation.z = .33
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { pixel, radius: { value: radius } },
    vertexShader: `
      uniform float radius, pixel;
      varying float across;
      void main() {
        across = position.y;
        float a = position.x * 6.2831853;
        vec3 pos = radius * vec3(cos(a), -.21 * sin(a), .9777 * sin(a));
        pos.xy += normalize(vec2(.21 * cos(a), -sin(a))) * across * pixel;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.);
      }`,
    fragmentShader: `
      varying float across;
      void main() {
        float r = abs(across);
        vec3 color = mix(vec3(.055,.18,.19),vec3(1.,.96,.86),smoothstep(.3,.6,r));
        gl_FragColor = vec4(color,1. - smoothstep(.7,1.,r));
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
        vec3 ink = vec3(.055,.18,.19);
        vec3 color = mix(vec3(.98,.35,.21), ink, smoothstep(.59,.76,r));
        gl_FragColor = vec4(color,1. - smoothstep(.84,.99,r));
      }`
  }))
  beacon.renderOrder = 3
  track.add(line, beacon)
  return {
    track,
    update(time) {
      const angle = (.46 - .021 * time) * Math.PI * 2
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
  const texture = await new THREE.TextureLoader().loadAsync(earth)
  texture.wrapS = THREE.RepeatWrapping
  texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
  const uniforms = { earth: { value: texture } }
  const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 224, 144),
    new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader }))
  const pixel = { value: .01 }
  const path = orbit(pixel)
  scene.add(planet, path.track)
  stage.append(canvas)
  const space = document.querySelector('.space')
  const sky = space.querySelector('.sky')
  const playback = space.querySelector('.playback')
  const dialog = document.querySelector('dialog')
  let visible = true, lost = false, frame = 0, lastTime = 0, paused = false
  let time = 0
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
    if (animate) time += delta
    const ease = animate ? 1 - Math.exp(-delta * 6) : 1
    x += (targetX - x) * ease
    y += (targetY - y) * ease
    turn += (drag - turn) * Math.min(1, 2 * ease)
    planet.rotation.set(.36 + y * .035,
      -2.47 + turn + time * .018 + x * .045, -.085, 'ZXY')
    path.update(time)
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
    pixel.value = Math.max(.009, 2 * extent / width * 2)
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
