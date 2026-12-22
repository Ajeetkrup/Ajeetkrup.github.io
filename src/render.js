import { Renderer, Geometry, Program } from 'ogl'

const palette = ['#3839ab', '#534acf', '#7060e0', '#9877ef', '#c28dfc', '#ef9bd7', '#ffaea2', '#ffcd9c', '#ffe5ce', '#fffbf4']
const vertex = `
  precision highp float;
  attribute vec3 orbit, knot, sphere, light;
  uniform vec3 mixShape;
  uniform vec4 rotation;
  uniform float scale, zoom;
  varying vec4 color;

  void main() {
    vec3 p = orbit * mixShape.x + knot * mixShape.y + sphere * mixShape.z;
    float x = dot(p.xy, vec2(rotation.x, -rotation.y));
    float y = dot(p.xy, rotation.yx);
    float z = dot(vec2(y, p.z), rotation.wz);
    y = y * rotation.z - p.z * rotation.w;

    // Bank the projection, then invert the vertical axis for clip space.
    vec2 view = mat2(.85252, .52269, .52269, -.85252) * vec2(x, y);
    gl_Position = vec4(view * (1.287 + .169 * z) * zoom, 0., 1.);
    float exposure = .6 + .66 * z;
    float shine = light.x * exposure;
    float intensity = clamp((z + .53) * 6.8 + shine * 4., 0., 9.);
    vec3 violet = mix(vec3(.2, .21, .67), vec3(.76, .55, .99), smoothstep(0., 4., intensity));
    vec3 sunset = mix(vec3(.97, .55, .74), vec3(1., .78, .54), smoothstep(5., 7., intensity));
    sunset = mix(sunset, vec3(1., .985, .96), smoothstep(7., 9., intensity));
    float diameter = light.y * (exposure + .42) * scale;
    gl_PointSize = max(1., diameter * 1.32);
    float alpha = min(.96, (.265 + shine * .9) * exposure * light.z);
    color = vec4(mix(violet, sunset, smoothstep(3., 5., intensity)), alpha * min(1., diameter * diameter));
  }`

const fragment = `
  precision mediump float;
  varying vec4 color;
  void main() {
    float d = length(gl_PointCoord - .5);
    float opacity = color.a * (1. - smoothstep(.27, .5, d));
    gl_FragColor = vec4(color.rgb * opacity, opacity);
  }`

function hardware(canvas, cloud) {
  const options = { alpha: true, depth: false, premultipliedAlpha: true, powerPreference: 'low-power' }
  if (!canvas.getContext('webgl2', options)) return null
  const engine = new Renderer({ canvas, ...options })
  const gl = engine.gl
  const uniforms = { scale: { value: 1 }, zoom: { value: 1 }, mixShape: { value: null }, rotation: { value: null } }
  const program = new Program(gl, {
    vertex, fragment, uniforms, transparent: true, depthTest: false, depthWrite: false, cullFace: false
  })
  if (!gl.getProgramParameter(program.program, gl.LINK_STATUS)) return null
  program.setBlendFunc(gl.ONE, gl.ONE)
  const attributes = {}
  for (const [name, data] of Object.entries(cloud)) attributes[name] = { size: 3, data }
  const geometry = new Geometry(gl, attributes)
  // CSS owns the layout. The backing buffer is capped independently.
  canvas.removeAttribute('style')
  return {
    canvas, fps: 45,
    resize(size) {
      canvas.width = canvas.height = size
      engine.setViewport(size, size)
      uniforms.scale.value = size / 376
    },
    draw(rotation, weights, zoom) {
      uniforms.zoom.value = zoom
      uniforms.rotation.value = rotation
      uniforms.mixShape.value = weights
      gl.clear(gl.COLOR_BUFFER_BIT)
      program.use()
      geometry.draw({ mode: gl.POINTS, program })
    }
  }
}

// The same projection on the CPU keeps the controls usable without WebGL.
function software({ orbit, knot, sphere, light }) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  let size
  return {
    canvas, fps: 20,
    resize(resolution) {
      size = canvas.width = canvas.height = Math.min(resolution, 1300)
      ctx.globalCompositeOperation = 'lighter'
    },
    draw([c, s, cp, sp], [a, b, d], zoom) {
      ctx.clearRect(0, 0, size, size)
      const center = size / 2
      for (let i = 0; i < orbit.length; i += 3) {
        const px = orbit[i] * a + knot[i] * b + sphere[i] * d
        const py = orbit[i+1] * a + knot[i+1] * b + sphere[i+1] * d
        const pz = orbit[i+2] * a + knot[i+2] * b + sphere[i+2] * d
        const x = px * c - py * s, yr = px * s + py * c
        const y = yr * cp - pz * sp, z = pz * cp + yr * sp
        const lens = (.99 + .13 * z) * size * .65 * zoom
        const exposure = .6 + .66 * z, shine = light[i] * exposure
        const diameter = light[i+1] * (exposure + .42) * size / 376
        ctx.globalAlpha = Math.min(.96, (.265 + shine * .9) * exposure * light[i+2])
        ctx.fillStyle = palette[Math.min(9, Math.max(0, Math.floor((z + .53) * 6.8 + shine * 4)))]
        ctx.fillRect(center + lens * (x * .85252 + y * .52269) - diameter / 2,
          center + lens * (y * .85252 - x * .52269) - diameter / 2, diameter, diameter)
      }
    }
  }
}

// Sample the solid part of the silhouette to keep it inside the canvas at
// every camera angle. Ignore the loose particles at the edges.
export function cameraFit({ orbit, knot, sphere, light }, [c, s, cp, sp], [a, b, d]) {
  let extent = .96
  for (let i = 0; i < orbit.length; i += 37 * 3) {
    if (light[i+2] < 1) continue
    const px = orbit[i] * a + knot[i] * b + sphere[i] * d
    const py = orbit[i+1] * a + knot[i+1] * b + sphere[i+1] * d
    const pz = orbit[i+2] * a + knot[i+2] * b + sphere[i+2] * d
    const x = px * c - py * s, yr = px * s + py * c
    const y = yr * cp - pz * sp, z = pz * cp + yr * sp
    const edge = Math.max(Math.abs(x * .85252 + y * .52269), Math.abs(y * .85252 - x * .52269))
    extent = Math.max(extent, edge * (1.287 + .169 * z))
  }
  return .96 / extent
}

export function createRenderer(mount, cloud, lost, forceSoftware = false) {
  let renderer
  if (!forceSoftware) {
    try { renderer = hardware(document.createElement('canvas'), cloud) } catch { /* use Canvas 2D */ }
  }
  renderer ??= software(cloud)
  if (!renderer) return null
  renderer.canvas.addEventListener('webglcontextlost', lost, { once: true })
  renderer.canvas.setAttribute('aria-hidden', 'true')
  mount.querySelector('canvas')?.remove()
  mount.append(renderer.canvas)
  return renderer
}
