import { buildCloud } from './points.js'
import { createRenderer, cameraFit } from './render.js'

export function sculpture(reduced, bindChoices) {
  const target = document.querySelector('.model')
  const tools = document.querySelector('.sculpture-tools')
  const toggle = tools.querySelector('.playback')
  const cloud = buildCloud()
  let renderer = createRenderer(target, cloud, switchRenderer)
  if (!renderer) return

  // Keep camera changes independent of shape interpolation and idle motion.
  const weights = new Float32Array([1, 0, 0])
  const rotation = new Float32Array(4)
  let from, selected = 0, progress = 1
  let running = !reduced.matches, inView = true
  let frame = 0, last = 0, phase = 0, size = 0
  let yaw = 0, pitch = 0, lean = 0, tilt = 0, pointerX = 0, pointerY = 0
  let drag = null

  function paint() {
    const spin = .03 + .52 * Math.sin(phase) + yaw + lean
    const angle = .67 + .16 * Math.sin(phase * 1.6) + pitch + tilt
    rotation[0] = Math.cos(spin)
    rotation[1] = Math.sin(spin)
    rotation[2] = Math.cos(angle)
    rotation[3] = Math.sin(angle)
    renderer.draw(rotation, weights, cameraFit(cloud, rotation, weights))
  }

  function request() {
    if (!frame && inView && !document.hidden) frame = requestAnimationFrame(tick)
  }

  function tick(now) {
    frame = 0
    const elapsed = last ? now - last : 32
    if (elapsed < 1000 / renderer.fps - 1) return request()
    const delta = Math.min(elapsed, 75)
    last = now
    if (running && !drag) {
      phase += delta * .00016
      const follow = 1 - Math.exp(-delta / 190)
      lean += (pointerX - lean) * follow
      tilt += (pointerY - tilt) * follow
    }
    if (running && progress < 1) {
      progress = Math.min(1, progress + delta / 920)
      const ease = progress * progress * (3 - 2 * progress)
      for (let i = 0; i < 3; i++) weights[i] = from[i] * (1 - ease) + (i === selected ? ease : 0)
    }
    paint()
    if (running && (!drag || progress < 1)) request()
  }

  function resize() {
    const width = target.clientWidth
    const resolution = Math.min(1720, Math.round(width * Math.max(1.7, devicePixelRatio)))
    if (!width || resolution === size) return
    size = resolution
    renderer.resize(size)
    paint()
  }

  function switchRenderer() {
    renderer = createRenderer(target, cloud, null, true)
    size = 0
    resize()
  }

  function play(value) {
    running = value
    toggle.setAttribute('aria-label', running ? 'Pause sculpture' : 'Play sculpture')
    toggle.querySelector('use').setAttribute('href', running ? '#pause' : '#play')
    cancelAnimationFrame(frame)
    last = frame = 0
    if (running) request()
  }
  toggle.addEventListener('click', () => play(!running))
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      progress = 1
      weights.fill(0)
      weights[selected] = 1
      paint()
    }
    play(!reduced.matches)
  })

  bindChoices(tools, index => {
    from = weights.slice()
    selected = index
    yaw = pitch = 0
    if (!running || reduced.matches) {
      progress = 1
      weights.fill(0)
      weights[index] = 1
      paint()
    } else {
      progress = 0
      request()
    }
  })

  target.tabIndex = 0
  target.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    switch (event.key) {
      case 'ArrowLeft': yaw -= .17; break
      case 'ArrowRight': yaw += .17; break
      case 'ArrowUp': pitch -= .17; break
      case 'ArrowDown': pitch += .17; break
      case ' ': if (!event.repeat) play(!running); break
      default: return
    }
    event.preventDefault()
    paint()
  })
  target.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return
    target.setPointerCapture(event.pointerId)
    drag = { x: event.clientX, y: event.clientY, yaw, pitch }
  })
  target.addEventListener('pointermove', event => {
    if (!event.isPrimary) return
    if (drag) {
      yaw = drag.yaw + (event.clientX - drag.x) * 4 / target.clientWidth
      pitch = drag.pitch + (event.clientY - drag.y) * 3 / target.clientHeight
      request()
    } else if (running && !reduced.matches && event.pointerType !== 'touch') {
      const bounds = target.getBoundingClientRect()
      pointerX = ((event.clientX - bounds.left) / bounds.width - .5) * .9
      pointerY = ((event.clientY - bounds.top) / bounds.height - .5) * .8
    }
  })
  target.addEventListener('lostpointercapture', () => {
    drag = null
    if (running) request()
  })
  target.addEventListener('pointerleave', () => { pointerX = pointerY = 0 })

  function visibility() {
    cancelAnimationFrame(frame)
    last = frame = 0
    if (inView && !document.hidden) request()
  }
  document.addEventListener('visibilitychange', visibility)
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; visibility() }).observe(target)
  new ResizeObserver(resize).observe(target)
  resize()
  play(running)
  tools.hidden = false
  document.querySelector('.poster').hidden = true
}
