// The loop and lighting follow the Latent Field study. All three surfaces
// share the same parameter grid, so a particle keeps its identity on a morph.
const { sin, cos, PI } = Math
const tau = PI * 2

export function buildCloud() {
  const strands = 460, steps = 190
  const length = strands * steps * 3
  const orbit = new Float32Array(length)
  const knot = new Float32Array(length)
  const sphere = new Float32Array(length)
  const light = new Float32Array(length)
  let seed = 23, offset = 0
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647

  for (let i = 0; i < strands; i++) {
    const u = tau * i / strands
    const brightness = random() ** 2
    const scatter = random()
    const spread = scatter > .91 ? random() * .3 : scatter > .74 ? random() * .04 : .004
    const radius = .475 + .068 * cos(3 * u + .1) + .036 * sin(2 * u)
    const cu = cos(u), su = sin(u)
    for (let j = 0; j < steps; j++, offset += 3) {
      const v = tau * j / steps
      const jitter = spread * (random() - .5)
      const a = v + 3 * u
      const tube = .205 + .083 * cos(3 * v + 7 * u) + .018 * cos(6 * v + 9 * u) + jitter
      const radial = radius + tube * cos(a)
      orbit[offset] = radial * cu + jitter
      orbit[offset + 1] = radial * su + jitter
      orbit[offset + 2] = tube * sin(a) + .18 * sin(3 * u + .4)

      // A trefoil with a narrow, corrugated tube.
      const t = u + .016 * v
      const bound = .448 + .135 * cos(3 * t) + .108 * sin(5 * t + v) + jitter
      knot[offset] = bound * cos(2 * t) + jitter
      knot[offset + 1] = bound * sin(2 * t) + jitter
      knot[offset + 2] = .28 * sin(3 * t) + .111 * cos(4 * t + v)

      const r = .53 + .082 * sin(4 * u + 6 * v) + .062 * cos(3 * v) + jitter
      sphere[offset] = r * cu * sin(v) + jitter
      sphere[offset + 1] = r * su * sin(v) + jitter
      sphere[offset + 2] = r * cos(v)

      light[offset] = (.58 + .42 * sin(5 * u + 2 * v)) * (.5 + random() * .7) * (.7 + brightness * .5)
      light[offset + 1] = random() > .991 ? 1.7 : random() * .48 + .38
      light[offset + 2] = spread > .05 ? .66 : 1
    }
  }
  return { orbit, knot, sphere, light }
}


