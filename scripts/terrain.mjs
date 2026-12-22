// Bake the height fields once. The page only composites the three depth planes.
import { writeFile } from 'node:fs/promises'
import { browser } from './browser.mjs'

function plot() {
  const w = 2560, h = 1600
  const { floor, abs, min, max, hypot, sin, cos, PI } = Math
  let s = 37289
  const random = () => (s = s * 16807 % 2147483647) / 2147483647
  const grid = Float32Array.from({ length: 65536 }, () => random() * 2 - 1)
  const mix = (a, b, t) => a + (b - a) * t
  const clamp = x => min(1, max(0, x))
  const smooth = t => t * t * (3 - 2 * t)
  function noise(x, z) {
    const i = floor(x), j = floor(z)
    const u = smooth(x - i), v = smooth(z - j)
    const k = i + j * 256
    return mix(mix(grid[k & 65535], grid[k + 1 & 65535], u),
      mix(grid[k + 256 & 65535], grid[k + 257 & 65535], u), v)
  }
  function ridges(x, z) {
    let sum = 0, a = 1
    for (let i = 0; i < 9; i++) {
      const n = .44 - abs(noise(x, z))
      sum += a * n
      a *= .508 + n * .12
      const m = x * 1.82 - z * .96
      z = z * 1.82 + x * .96
      x = m
    }
    return sum
  }

  const layers = [
    [[0,.82],[.22,.8],[.42,.7],[.54,.54],[.59,.47],[.62,.5],[.71,.36],[.79,.4],[.87,.34],[.93,.4],[1,.29]],
    [[0,.9],[.32,.85],[.43,.76],[.57,.65],[.63,.54],[.68,.49],[.73,.38],[.788,.235],[.835,.32],[.858,.31],[.91,.46],[.95,.5],[1,.42]],
    [[0,1.03],[.26,.94],[.41,.89],[.57,.74],[.64,.7],[.76,.78],[.8,.75],[.91,.64],[1,.51]]
  ]
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const output = []
  for (const [layer, profile] of layers.entries()) {
    const pixels = ctx.createImageData(w, h)
    const rgba = pixels.data
    const horizon = new Float32Array(w)
    const previous = new Float32Array(w).fill(h)
    const height = new Float32Array(w)
    const light = new Float32Array(w)
    const depth = new Float32Array(w * h)
    const tone = new Float32Array(w * h)
    let j = 1
    for (let i = 0; i < w; i++) {
      const x = i / w
      if (x > profile[j][0]) j++
      const [u, a] = profile[j-1], [v, b] = profile[j]
      horizon[i] = mix(a, b, (x - u) / (v - u))
    }

    // Orthographic projection. Nearer samples replace the faces behind them.
    for (let row = -96; row < 1360; row++) {
      const z = row / h
      for (let i = 0; i < w; i++) {
        const x = i / w
        const k = x * 8 + layer * 32 - z * (layer === 1 ? .7 : -1.2)
        const drift = noise(k * 2, z * 9) * .1
        const hills = ridges(k + drift, z * 2.8 + layer * 17)
        const relief = layer === 1 ? .135 : .08
        const spread = clamp(x * 2.6 - .72)
        const shift = layer === 1 ? sin(x * 21 + z * 6) * .42 - .35 : .25
        const u = min(w-1, max(0, floor(i + z * w * shift)))
        height[i] = h * (horizon[u] + abs(z) * (row < 0 ? 1.3 : .97) - hills * relief * (.28 + .72 * spread))
      }
      for (let i = 0; i < w; i++) {
        const dx = (height[min(w-1,i+1)] - height[max(i-1,0)]) * .5
        const dz = height[i] - previous[i]
        const lit = (.52 - dx + dz * .15) / hypot(1, dx, dz * .38)
        const value = clamp(.55 - lit * .52)
        const y1 = max(0, floor(previous[i])), y2 = min(h, floor(height[i]))
        for (let y = y1; y < y2; y++) {
          const n = y * w + i
          const f = clamp((y + .5 - previous[i]) / dz)
          tone[n] = mix(light[i], value, f)
          depth[n] = row + 99 + f
        }
        previous[i] = height[i]
        light[i] = value
      }
    }
    for (let n = 0; n < depth.length; n++) {
      if (!depth[n]) continue
      const x = n % w, y = floor(n / w)
      const t = tone[n]
      const mist = smooth(clamp((depth[n] / h - .1) * 2.3))
      const strength = [.34,.94,1][layer] * (1 - mist * [.86,.8,.05][layer])
      const light = (random() - .5) * .32
      const print = sin((x + y * .32) * PI / 3) * cos((y - x * .32) * PI / 3)
      const line = sin(depth[n] * .56)
      const density = clamp(t * .94 + .06 + print * .3 + light + line * .13)
      const ink = clamp(strength * mix(density, smooth(clamp((density - .32) * 3)), .65) + (layer === 2 ? .28 : .01))
      const i = n * 4
      const shade = clamp((ink - .74) * 4) * clamp(t * 1.3)
      rgba[i] = mix(248, 20, ink) - shade * 14
      rgba[i+1] = mix(249, 75, ink) - shade * 40
      rgba[i+2] = mix(252, 228, ink) - shade * 80
      rgba[i+3] = 255
    }
    ctx.putImageData(pixels,0,0)
    output.push(canvas.toDataURL('image/webp', .72).split(',')[1])
  }
  return output
}

const session = await browser()
try {
  const page = await session.newPage({viewport: {width: 1440, height: 900}})
  const data = await page.evaluate(plot)
  for (const [i, name] of ['distance', 'summit', 'ridge'].entries()) {
    await writeFile('assets/' + name + '.webp', Buffer.from(data[i], 'base64'))
  }
  await page.setContent('<body style="background:#f8f9fc">' + data.map(bits => '<img style="position:absolute;inset:0;width:100%;height:100%" src="data:image/webp;base64,' + bits + '">').join(''))
  await page.screenshot({path: 'tmp/terrain.png'})
} finally {
  await session.close()
}
