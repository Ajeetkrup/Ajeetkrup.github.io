// Smooth anime-styled cat visit across the front desk, wrist petting, and leap
// up to the painted window-sill pose. Coordinates match the 1672 x 941 artboard.

export const VISIT_DURATION = 13.4

const { sin, cos, PI, min, max, pow, abs } = Math

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v)
const smooth = (t, a, b) => {
  const u = clamp01((t - a) / (b - a))
  return u * u * (3 - 2 * u)
}
const smoother = (t, a, b) => {
  const u = clamp01((t - a) / (b - a))
  return u * u * u * (u * (u * 6 - 15) + 10)
}
const lerp = (a, b, u) => a + (b - a) * u

// Cleanly paints out the original static cat on the window sill while it visits the desk.
// Tightly follows the cat's ear and body contour so zero sky seam shows above the ears.
function patchWindowSill(c, art) {
  c.save()
  c.beginPath()
  c.moveTo(354, 595)
  c.lineTo(418, 595)
  c.lineTo(420, 750)
  c.lineTo(446, 754)
  c.lineTo(446, 787)
  c.lineTo(332, 787)
  c.lineTo(311, 748)
  c.lineTo(311, 682)
  c.lineTo(347, 656)
  c.closePath()
  c.clip()
  c.drawImage(art, 448, 591, 140, 200, 309, 591, 140, 200)
  c.restore()
}

// Smooth tapered Bezier ribbon for the anime cat tail with warm sunset rim light.
function drawTail(c, pts, baseW, tipW, rimAlpha = 0.85) {
  const segs = 18
  const left = []
  const right = []
  const [x0, y0, cx1, cy1, cx2, cy2, x3, y3] = pts

  for (let i = 0; i <= segs; i++) {
    const u = i / segs
    const m = 1 - u
    const px = m * m * m * x0 + 3 * m * m * u * cx1 + 3 * m * u * u * cx2 + u * u * u * x3
    const py = m * m * m * y0 + 3 * m * m * u * cy1 + 3 * m * u * u * cy2 + u * u * u * y3
    let tx = 3 * m * m * (cx1 - x0) + 6 * m * u * (cx2 - cx1) + 3 * u * u * (x3 - cx2)
    let ty = 3 * m * m * (cy1 - y0) + 6 * m * u * (cy2 - cy1) + 3 * u * u * (y3 - cy2)
    const len = Math.hypot(tx, ty) || 1
    tx /= len
    ty /= len
    const nx = -ty
    const ny = tx
    const w = lerp(baseW, tipW, pow(u, 0.85)) * (1 + 0.14 * sin(PI * pow(u, 1.35)))
    left.push([px + nx * w, py + ny * w])
    right.push([px - nx * w, py - ny * w])
  }

  c.save()
  c.beginPath()
  c.moveTo(left[0][0], left[0][1])
  for (let i = 1; i < left.length; i++) c.lineTo(left[i][0], left[i][1])
  c.quadraticCurveTo(x3, y3 - tipW * 0.4, right[segs][0], right[segs][1])
  for (let i = right.length - 2; i >= 0; i--) c.lineTo(right[i][0], right[i][1])
  c.closePath()

  const grad = c.createLinearGradient(x0, y0, x3, y3)
  grad.addColorStop(0, '#120f1c')
  grad.addColorStop(0.65, '#191529')
  grad.addColorStop(1, '#241d38')
  c.fillStyle = grad
  c.fill()

  if (rimAlpha > 0.02) {
    c.beginPath()
    c.moveTo(right[1][0], right[1][1])
    for (let i = 2; i < right.length; i++) c.lineTo(right[i][0], right[i][1])
    c.strokeStyle = `rgba(250, 174, 108, ${0.72 * rimAlpha})`
    c.lineWidth = 1.9
    c.lineCap = 'round'
    c.stroke()
  }
  c.restore()
}

// Articulated feline leg (cat faces left: front legs at -x, hind legs at +x).
function drawLeg(c, rx, ry, fx, fy, isFront, isFar, crouchBend) {
  const mx = lerp(rx, fx, 0.48) + (isFront ? 8 + crouchBend * 5 : -13 - crouchBend * 9)
  const my = lerp(ry, fy, 0.52) + (isFront ? 2 : -4)
  const ankX = lerp(mx, fx, 0.55) + (isFront ? -2 : 5)
  const ankY = lerp(my, fy, 0.55)
  const col = isFar ? '#090711' : '#141120'
  const wTop = isFront ? 13.5 : 15.5
  const wBot = 9.2

  c.save()
  c.lineCap = 'round'
  c.lineJoin = 'round'

  c.beginPath()
  c.moveTo(rx, ry)
  c.quadraticCurveTo(mx, my, ankX, ankY)
  c.strokeStyle = col
  c.lineWidth = wTop
  c.stroke()

  c.beginPath()
  c.moveTo(ankX, ankY)
  c.quadraticCurveTo(lerp(ankX, fx, 0.5), fy - 3, fx, fy - 4)
  c.strokeStyle = col
  c.lineWidth = wBot
  c.stroke()

  c.fillStyle = col
  c.beginPath()
  c.ellipse(fx - 4.5, fy - 3.5, 9.5, 5.2, -0.05, 0, 2 * PI)
  c.fill()

  if (!isFar) {
    c.beginPath()
    c.moveTo(rx + 6, ry + 3)
    c.quadraticCurveTo(mx + 6, my, ankX + 4, ankY)
    c.strokeStyle = 'rgba(246, 168, 106, 0.34)'
    c.lineWidth = 1.5
    c.stroke()
  }
  c.restore()
}

// Expressive anime cat head: sleek side profile when trotting/leaping,
// turning smoothly 3/4 forward when greeted & petted, and away at the skyline on the sill.
function drawAnimeHead(c, opts) {
  const {
    hx, hy, tilt, frontTurn, petEnjoy, eyeClose, blink, earFlop,
    earTwitch, backTurn, purrPhase, rimBoost
  } = opts

  c.save()
  c.translate(hx, hy)
  c.rotate(tilt)

  const faceVis = clamp01(1 - backTurn * 1.2)
  const eyeScaleY = max(0.05, (1 - eyeClose) * (1 - blink))

  const drawEar = (isNear) => {
    c.save()
    const baseX = isNear ? lerp(9, 15.5, frontTurn) : lerp(-10, -15.5, frontTurn)
    const baseY = -19
    const baseAng = isNear ? lerp(0.14, 0.23, frontTurn) : lerp(-0.18, -0.23, frontTurn)
    const flop = (isNear ? 1 : -1) * earFlop * 0.34
    const twitch = isNear ? earTwitch * 0.24 : 0
    c.translate(baseX, baseY)
    c.rotate(baseAng + flop + twitch)

    c.beginPath()
    c.moveTo(-11, 6)
    c.quadraticCurveTo(-8, -16, 1, -29)
    c.quadraticCurveTo(10, -14, 12, 7)
    c.closePath()
    const eg = c.createLinearGradient(-4, -28, 8, 8)
    eg.addColorStop(0, '#1e1930')
    eg.addColorStop(1, '#100d1a')
    c.fillStyle = eg
    c.fill()

    c.beginPath()
    c.moveTo(1, -29)
    c.quadraticCurveTo(10, -14, 12, 6)
    c.strokeStyle = `rgba(255, 186, 120, ${0.8 * rimBoost})`
    c.lineWidth = 1.8
    c.stroke()

    if (faceVis > 0.05) {
      c.save()
      c.globalAlpha = faceVis * (isNear ? 0.85 : 0.62)
      c.beginPath()
      c.moveTo(-6, 3)
      c.quadraticCurveTo(-4, -12, 0.5, -21)
      c.quadraticCurveTo(5, -10, 6, 3)
      c.closePath()
      const ig = c.createLinearGradient(0, -20, 0, 4)
      ig.addColorStop(0, '#965367')
      ig.addColorStop(1, '#4c283d')
      c.fillStyle = ig
      c.fill()
      c.restore()
    }
    c.restore()
  }

  drawEar(false)

  const snoutOut = (1 - frontTurn) * (1 - backTurn) * 7.5
  const cheekL = lerp(-24, -28, frontTurn)
  const cheekR = lerp(24, 27, frontTurn)

  c.beginPath()
  c.moveTo(0, -24.5)
  c.bezierCurveTo(17, -24.5, 26.5, -13.5, 25.5, -1)
  c.quadraticCurveTo(cheekR + 3.5, 4.5, cheekR - 1, 9.5)
  c.quadraticCurveTo(cheekR + 1.5, 13.5, 17, 17.5)
  c.quadraticCurveTo(lerp(-5, 0, frontTurn), 23.5, -17 - snoutOut * 0.45, 16.5)
  c.quadraticCurveTo(cheekL - snoutOut, 11.5, cheekL - snoutOut * 0.85, 5.5)
  c.quadraticCurveTo(cheekL - 3 - snoutOut * 0.3, 0, -23.5, -5)
  c.bezierCurveTo(-23.5, -16, -14.5, -24.5, 0, -24.5)
  c.closePath()

  const headGrad = c.createRadialGradient(8, -10, 4, -2, 2, 34)
  headGrad.addColorStop(0, '#251f3a')
  headGrad.addColorStop(0.45, '#151223')
  headGrad.addColorStop(1, '#0c0a14')
  c.fillStyle = headGrad
  c.fill()

  c.beginPath()
  c.moveTo(-6, -24)
  c.bezierCurveTo(14, -24.5, 26.5, -13.5, 25.5, -1)
  c.quadraticCurveTo(cheekR + 2.5, 4.5, cheekR - 2, 9.5)
  c.strokeStyle = `rgba(255, 188, 122, ${0.86 * rimBoost})`
  c.lineWidth = 2.0
  c.stroke()

  c.beginPath()
  c.moveTo(-22.5, -5)
  c.bezierCurveTo(-23.5, -15.5, -14.5, -23.5, -5, -24)
  c.strokeStyle = 'rgba(136, 130, 200, 0.34)'
  c.lineWidth = 1.25
  c.stroke()

  drawEar(true)

  if (faceVis > 0.02) {
    c.save()
    c.globalAlpha = faceVis
    const fx = lerp(-13.5, -1.5, frontTurn)
    const fy = 2.0

    if (petEnjoy > 0.03) {
      const blushA = 0.38 * petEnjoy
      for (const sx of [fx - 12, fx + 12]) {
        const bg = c.createRadialGradient(sx, fy + 8.5, 0.5, sx, fy + 8.5, 8.2)
        bg.addColorStop(0, `rgba(255, 134, 128, ${blushA})`)
        bg.addColorStop(1, 'rgba(255, 134, 128, 0)')
        c.fillStyle = bg
        c.beginPath()
        c.ellipse(sx, fy + 8.5, 8.2, 4.5, 0, 0, 2 * PI)
        c.fill()
      }
    }

    const drawEye = (ex, ey, wScale, alpha = 1) => {
      if (alpha <= 0.03) return
      c.save()
      c.globalAlpha *= alpha
      c.translate(ex, ey)
      if (eyeClose > 0.55) {
        const arch = lerp(3.4, 5.6, (eyeClose - 0.55) / 0.45)
        c.beginPath()
        c.moveTo(-6.3 * wScale, 1.8)
        c.quadraticCurveTo(0, -arch, 6.3 * wScale, 1.8)
        c.strokeStyle = '#ffd199'
        c.lineWidth = 2.4
        c.lineCap = 'round'
        c.stroke()
        c.beginPath()
        c.moveTo(-4.4 * wScale, 2.2)
        c.quadraticCurveTo(0, -arch + 1.4, 4.4 * wScale, 2.2)
        c.strokeStyle = 'rgba(255, 226, 182, 0.5)'
        c.lineWidth = 1.0
        c.stroke()
      } else {
        const rx = 5.6 * wScale
        const ry = 6.2 * eyeScaleY

        const glow = c.createRadialGradient(0, 0, rx * 0.35, 0, 0, rx * 1.6)
        glow.addColorStop(0, 'rgba(255, 198, 102, 0.28)')
        glow.addColorStop(1, 'rgba(255, 198, 102, 0)')
        c.fillStyle = glow
        c.beginPath()
        c.arc(0, 0, rx * 1.6, 0, 2 * PI)
        c.fill()

        const ig = c.createLinearGradient(0, -ry, 0, ry)
        ig.addColorStop(0, '#a65120')
        ig.addColorStop(0.42, '#f5a83e')
        ig.addColorStop(0.84, '#ffe38d')
        ig.addColorStop(1, '#fff4c8')
        c.fillStyle = ig
        c.beginPath()
        c.ellipse(0, 0, rx, ry, 0, 0, 2 * PI)
        c.fill()

        const pw = lerp(1.9, 3.0, frontTurn) * wScale
        const ph = max(0.8, ry * 0.78)
        c.fillStyle = '#150d20'
        c.beginPath()
        c.ellipse(-0.3, -0.2, pw, ph, 0, 0, 2 * PI)
        c.fill()

        if (eyeScaleY > 0.35) {
          c.fillStyle = '#fffef7'
          c.beginPath()
          c.ellipse(-1.8 * wScale, -2.0 * eyeScaleY, 1.85 * wScale, 1.65 * eyeScaleY, -0.3, 0, 2 * PI)
          c.fill()

          c.fillStyle = 'rgba(255, 244, 210, 0.85)'
          c.beginPath()
          c.arc(1.7 * wScale, 1.8 * eyeScaleY, 0.9 * wScale, 0, 2 * PI)
          c.fill()
        }

        c.beginPath()
        c.ellipse(0, -0.4, rx + 0.6, ry + 0.3, 0, PI * 1.08, PI * 1.92)
        c.strokeStyle = '#08060e'
        c.lineWidth = 1.9
        c.stroke()
      }
      c.restore()
    }

    const farEyeAlpha = smooth(frontTurn, 0.15, 0.55)
    const eyeSep = lerp(7.8, 11.4, frontTurn)
    drawEye(fx - eyeSep * 0.88, fy - 1.3, lerp(0.62, 1.0, frontTurn), farEyeAlpha)
    drawEye(lerp(-10.5, fx + eyeSep * 0.98, frontTurn), fy - 1.0, lerp(0.82, 1.0, frontTurn), 1)

    const noseX = lerp(-24, fx, frontTurn)
    c.fillStyle = '#df8683'
    c.beginPath()
    c.moveTo(noseX - 2.2, fy + 5.8)
    c.lineTo(noseX + 2.2, fy + 5.8)
    c.lineTo(noseX, fy + 8.5)
    c.closePath()
    c.fill()

    if (frontTurn > 0.25) {
      c.save()
      c.globalAlpha *= smooth(frontTurn, 0.25, 0.65)
      const smileLift = petEnjoy * 1.5
      c.beginPath()
      c.moveTo(fx - 4.8, fy + 10.4 - smileLift * 0.5)
      c.quadraticCurveTo(fx - 2.2, fy + 12.8 + smileLift * 0.3, fx, fy + 10.0)
      c.quadraticCurveTo(fx + 2.2, fy + 12.8 + smileLift * 0.3, fx + 4.8, fy + 10.4 - smileLift * 0.5)
      c.strokeStyle = 'rgba(224, 158, 148, 0.85)'
      c.lineWidth = 1.35
      c.lineCap = 'round'
      c.stroke()
      c.restore()
    }

    const vib = petEnjoy * 0.6 * sin(purrPhase * 9)
    c.strokeStyle = 'rgba(255, 224, 192, 0.56)'
    c.lineWidth = 0.95
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(noseX - 4, fy + 6.5); c.quadraticCurveTo(noseX - 18, fy + 4 + vib, noseX - 30, fy + 5.8 + vib)
    c.moveTo(noseX - 4, fy + 9.0); c.quadraticCurveTo(noseX - 17, fy + 9.5 - vib, noseX - 28, fy + 12.2 - vib)
    if (frontTurn > 0.2) {
      c.moveTo(fx + 14, fy + 6.5); c.quadraticCurveTo(fx + 27, fy + 4.2 - vib, fx + 38, fy + 6.0 - vib)
      c.moveTo(fx + 14, fy + 9.0); c.quadraticCurveTo(fx + 26, fy + 9.8 + vib, fx + 36, fy + 12.6 + vib)
    }
    c.stroke()

    c.restore()
  }

  c.restore()
}

// Seamless anime cel-shaded hand & wrist ONLY (no sleeve/forearm) emerging softly
// from the bottom-right foreground edge to gently pet the crown of the cat's head
// while keeping the cat's happy smiling face 100% visible!
function drawPettingWrist(c, hx, hy, strokeRaw, contact, alpha) {
  if (alpha <= 0.01) return
  c.save()
  c.globalAlpha = alpha
  c.translate(hx, hy)

  // Gentle organic wrist flex while gliding over the cat's crown
  const flex = -0.06 + strokeRaw * 0.14
  c.rotate(flex)

  const lineCol = '#3b1c2d'
  const creaseCol = 'rgba(132, 66, 76, 0.72)'
  const rimCol = '#ffe8c9'
  const curl = contact * (0.35 + 0.65 * sin(strokeRaw * PI))
  const drop = 8.5 * curl

  // Subtle warm contact shadow on top of the cat's crown directly beneath palm
  c.save()
  const sh = c.createRadialGradient(-26, 8, 3, -26, 10, 34)
  sh.addColorStop(0, `rgba(9, 6, 18, ${0.34 * contact})`)
  sh.addColorStop(1, 'rgba(9, 6, 18, 0)')
  c.fillStyle = sh
  c.beginPath()
  c.ellipse(-26, 10, 34, 11, 0.06, 0, 2 * PI)
  c.fill()
  c.restore()

  // Warm dusk-lit anime skin gradient (golden lamp glow on top, plum shadow on underside)
  const skin = c.createLinearGradient(-52, -24, 118, 215)
  skin.addColorStop(0, '#fde3c6')
  skin.addColorStop(0.24, '#ecb291')
  skin.addColorStop(0.58, '#c9806f')
  skin.addColorStop(0.86, '#96545e')
  skin.addColorStop(1, '#6d394b')

  // 1. Far fingers peeking softly above/behind the index finger (no boxy base seam!)
  c.save()
  // Ring finger silhouette peeking behind
  c.beginPath()
  c.moveTo(14, -14)
  c.bezierCurveTo(-8, -22, -32, -17 + drop * 0.45, -47, -7 + drop * 0.85)
  c.quadraticCurveTo(-51, -2 + drop * 0.85, -43, 0 + drop * 0.8)
  c.bezierCurveTo(-28, -8 + drop * 0.35, -6, -12, 16, -4)
  c.closePath()
  c.fillStyle = '#c47b6d'
  c.fill()
  c.strokeStyle = lineCol
  c.lineWidth = 1.4
  c.stroke()

  // Middle finger silhouette arching smoothly over crown
  c.beginPath()
  c.moveTo(16, -10)
  c.bezierCurveTo(-10, -18, -36, -12 + drop * 0.55, -54, -1 + drop * 0.95)
  c.quadraticCurveTo(-58, 5 + drop * 0.95, -49, 7 + drop * 0.9)
  c.bezierCurveTo(-32, -2 + drop * 0.45, -8, -6, 18, 2)
  c.closePath()
  c.fillStyle = '#df9a7f'
  c.fill()
  c.strokeStyle = lineCol
  c.lineWidth = 1.45
  c.stroke()
  c.beginPath()
  c.moveTo(12, -10)
  c.bezierCurveTo(-10, -17, -35, -11.5 + drop * 0.55, -52, -0.5 + drop * 0.95)
  c.strokeStyle = rimCol
  c.lineWidth = 1.5
  c.stroke()
  c.restore()

  // 2. ONE seamless continuous silhouette: wrist (off bottom frame edge) -> arched hand -> graceful index finger -> relaxed thumb!
  c.beginPath()
  // Outer wrist rising from well below bottom edge (y > 941 -> only wrist & hand visible!)
  c.moveTo(132, 232)
  // Slender outer wrist tapering to wrist joint
  c.bezierCurveTo(108, 168, 92, 114, 78, 66)
  // Smooth dorsal curve of hand up to knuckles
  c.bezierCurveTo(68, 34, 54, 8, 32, -6)
  // Continuous flow straight from knuckles into graceful curved index finger (NO seam!)
  c.bezierCurveTo(10, -12, -18, -8 + drop * 0.4, -44, 4 + drop * 0.95)
  // Soft rounded anime fingertip
  c.quadraticCurveTo(-51, 9 + drop * 1.0, -45, 14 + drop * 0.95)
  // Underside of index finger curving smoothly into palm web
  c.bezierCurveTo(-27, 9 + drop * 0.5, -10, 6 + drop * 0.2, 6, 8)
  // Relaxed soft thumb gently curving near the side of the cat's ear/cheek
  c.quadraticCurveTo(10, 14, -4, 21 + drop * 0.25)
  c.quadraticCurveTo(-13, 25 + drop * 0.28, -9, 30 + drop * 0.25)
  c.quadraticCurveTo(2, 32, 20, 28)
  // Heel of palm flowing smoothly down into inner wrist off the bottom edge
  c.bezierCurveTo(32, 32, 42, 48, 52, 74)
  c.bezierCurveTo(66, 114, 78, 172, 92, 240)
  c.closePath()

  c.fillStyle = skin
  c.fill()
  c.strokeStyle = lineCol
  c.lineWidth = 1.65
  c.lineJoin = 'round'
  c.stroke()

  // Cel-shaded shadow & soft anime knuckle blush clipped inside the seamless hand
  c.save()
  c.clip()
  c.beginPath()
  c.moveTo(94, 242)
  c.bezierCurveTo(78, 174, 62, 110, 48, 68)
  c.bezierCurveTo(38, 42, 26, 26, 6, 24)
  c.lineTo(-14, 34)
  c.lineTo(76, 250)
  c.closePath()
  c.fillStyle = 'rgba(72, 30, 50, 0.34)'
  c.fill()

  // Subtle warm rosy blush over knuckles
  const kn = c.createRadialGradient(18, -4, 2, 18, -2, 22)
  kn.addColorStop(0, 'rgba(235, 130, 118, 0.24)')
  kn.addColorStop(1, 'rgba(235, 130, 118, 0)')
  c.fillStyle = kn
  c.beginPath()
  c.arc(18, -2, 22, 0, 2 * PI)
  c.fill()
  c.restore()

  // Delicate anime line accents: soft finger separation, thumb web & subtle wrist bone
  c.strokeStyle = creaseCol
  c.lineWidth = 1.2
  c.lineCap = 'round'
  c.beginPath()
  // Soft inner finger crease between index and middle
  c.moveTo(-2, -3)
  c.quadraticCurveTo(-22, -2 + drop * 0.3, -38, 4 + drop * 0.7)
  // Subtle thumb web crease
  c.moveTo(8, 12)
  c.quadraticCurveTo(18, 16, 26, 23)
  // Delicate wrist bone highlight-crease
  c.moveTo(56, 62)
  c.quadraticCurveTo(70, 96, 84, 138)
  c.stroke()

  // Crisp golden sunset rim along outer wrist, hand arch, and top of index finger
  c.beginPath()
  c.moveTo(126, 218)
  c.bezierCurveTo(104, 160, 89, 108, 76, 64)
  c.bezierCurveTo(66, 33, 52, 8, 31, -5.5)
  c.bezierCurveTo(10, -11.5, -17, -7.5 + drop * 0.4, -43, 4 + drop * 0.92)
  c.strokeStyle = rimCol
  c.lineWidth = 1.95
  c.lineCap = 'round'
  c.stroke()

  c.restore()
}

// Delicate warm 4-point dusk sparkles matching the portfolio's star motif while purring.
function drawPurrSparkles(c, cx, cy, t, intensity) {
  if (intensity <= 0.04) return
  c.save()
  for (let i = 0; i < 3; i++) {
    const phase = (t * 0.72 + i * 0.34) % 1
    const fade = sin(PI * phase) * intensity
    if (fade <= 0.02) continue
    const sx = cx + (i - 1) * 36 + sin(phase * 5 + i * 2) * 8
    const sy = cy - 48 - phase * 42 - i * 8
    const r = (3.4 + (i % 2) * 1.3) * (0.65 + 0.35 * sin(PI * phase))

    c.save()
    c.translate(sx, sy)
    c.globalAlpha = fade * 0.82
    c.fillStyle = '#ffe3b8'
    c.beginPath()
    c.moveTo(0, -r * 1.55)
    c.quadraticCurveTo(0, 0, r * 1.55, 0)
    c.quadraticCurveTo(0, 0, 0, r * 1.55)
    c.quadraticCurveTo(0, 0, -r * 1.55, 0)
    c.quadraticCurveTo(0, 0, 0, -r * 1.55)
    c.closePath()
    c.fill()
    c.restore()
  }
  c.restore()
}

export function pet(c, art, t) {
  // 1. Paint out the original static cat on the sill during the visit.
  patchWindowSill(c, art)

  // Timeline segments (total 13.4s)
  const approach = smoother(t, 0.12, 3.30)      // Enter right foreground -> middle front desk
  const sitDesk = smoother(t, 2.92, 3.65) * (1 - smoother(t, 8.30, 8.90))
  const petPresence = smoother(t, 3.55, 4.35) * (1 - smoother(t, 7.60, 8.40))
  const petContact = smoother(t, 4.18, 4.55) * (1 - smoother(t, 7.38, 7.78))
  const walkToJump = smoother(t, 8.85, 10.70)   // Center desk -> jump spot in front of sill
  const crouch = sin(PI * clamp01((t - 10.68) / 0.44))
  const leapU = clamp01((t - 11.10) / 0.78)     // Graceful parabolic anime leap onto sill
  const leap = smoother(t, 11.10, 11.88)
  const leapArc = sin(PI * leapU)
  const landU = clamp01((t - 11.86) / 0.34)
  const landSquash = sin(PI * landU) * (1 - landU)
  const sillSit = smoother(t, 11.68, 12.35)     // Settle cleanly into painted sill pose
  const crossfade = smoother(t, 12.35, 13.30)   // Invisible handoff to original painted cat

  // Spatial trajectory across foreground desk -> window sill
  let x, y, sc
  if (t < 8.85) {
    x = lerp(1560, 822, approach)
    y = lerp(938, 936, approach)
    sc = lerp(1.25, 1.24, approach)
  } else if (t < 11.10) {
    x = lerp(822, 514, walkToJump)
    y = lerp(936, 874, walkToJump)
    sc = lerp(1.24, 1.08, walkToJump)
  } else {
    x = lerp(514, 383, leap)
    y = lerp(874, 782, leap) - 122 * leapArc
    // Match exact painted cat height (~178px) on landing
    sc = lerp(1.08, 1.15, leap)
  }

  const approachSpeed = sin(PI * clamp01((t - 0.12) / 3.18)) * (1 - sitDesk)
  const leaveSpeed = sin(PI * clamp01((t - 8.85) / 1.85))
  const walkSpeed = clamp01((approachSpeed + leaveSpeed) * 1.25) * (1 - leapArc)
  const stridePhase = -x * (2 * PI) / 122

  // 3 silky petting strokes between 4.35s and 7.60s
  const strokeCycle = (t - 4.35) * 0.92
  const strokeRaw = petContact * (0.5 - 0.5 * cos(2 * PI * max(0, strokeCycle)))
  const petEnjoy = smoother(t, 4.25, 4.78) * (1 - smoother(t, 7.60, 8.30))

  const blinkAt = (center) => {
    const d = abs(t - center)
    return d < 0.13 ? cos((d / 0.13) * PI * 0.5) : 0
  }
  const blink = max(blinkAt(3.78), blinkAt(8.22))

  // Front-facing turn while sitting at the desk; turns smoothly away toward skyline upon landing
  const frontTurn = sitDesk * 0.88
  const backTurn = smooth(t, 11.65, 12.15)

  const groundY = t < 11.10 ? y : lerp(874, 782, leap)

  const catAlpha = 1 - crossfade * 0.94
  if (catAlpha > 0.01) {
    c.save()
    c.globalAlpha = catAlpha

    // Soft grounded shadow directly on the desk/sill beneath the cat
    const shadowScale = max(0.32, 1 - leapArc * 0.56)
    const shadowAlpha = max(0.06, (0.54 - leapArc * 0.38) * (1 - sillSit * 0.65))
    const shGrad = c.createRadialGradient(x, groundY + 2, 4, x, groundY + 2, 68 * sc * shadowScale)
    shGrad.addColorStop(0, `rgba(7, 5, 16, ${shadowAlpha})`)
    shGrad.addColorStop(0.65, `rgba(7, 5, 16, ${shadowAlpha * 0.45})`)
    shGrad.addColorStop(1, 'rgba(7, 5, 16, 0)')
    c.fillStyle = shGrad
    c.beginPath()
    c.ellipse(x + (sitDesk + sillSit) * 6, groundY + 2, 68 * sc * shadowScale, 11 * sc * shadowScale, 0, 0, 2 * PI)
    c.fill()

    c.translate(x, y)
    c.scale(sc, sc)

    const sx = 1 + crouch * 0.09 - leapArc * 0.05 + landSquash * 0.13
    const sy = 1 - crouch * 0.12 + leapArc * 0.07 - landSquash * 0.13
    c.scale(sx, sy)

    const leapPitch = leapU > 0 && leapU < 1 ? lerp(-0.36, 0.24, leapU) * sin(PI * leapU) * 1.35 : 0
    c.rotate(crouch * -0.15 + leapPitch)

    const sit = clamp01(sitDesk + sillSit)
    const bob = cos(stridePhase * 2) * 2.5 * walkSpeed - landSquash * 4 + sin(t * 2.2) * 1.0 * sit

    // --- FLUID ANIME TAIL (anchored neatly inside rump contour — zero gap!) ---
    const tailBaseX = lerp(38, lerp(28, 22, sillSit), sit)
    const tailBaseY = lerp(-62, lerp(-22, -10, sillSit), sit) + bob * 0.5
    const wag = sin(t * 2.75) * (11 + 10 * petEnjoy) + cos(t * 1.65) * 4.5
    // Settles flat right along the window sill on sillSit, matching painted tail!
    const tCx1 = tailBaseX + lerp(34, 18, sillSit) + leapArc * 30
    const tCy1 = tailBaseY + lerp(-22 - sitDesk * 24, 6, sillSit) + leapArc * 22
    const tCx2 = tailBaseX + lerp(18 + wag * 0.6, 32, sillSit) + leapArc * 50
    const tCy2 = tailBaseY + lerp(-80 - sitDesk * 20, 6, sillSit) + leapArc * 14
    const tEndX = tailBaseX + lerp(44 + wag, 46, sillSit) + leapArc * 62
    const tEndY = tailBaseY + lerp(-92 - petEnjoy * 12, 2, sillSit) + leapArc * 28
    drawTail(c, [tailBaseX, tailBaseY, tCx1, tCy1, tCx2, tCy2, tEndX, tEndY], 11.0, 5.2, 1 - sillSit * 0.15)

    // --- FAR LEGS ---
    const legSwing = (isFront, isFar) => {
      const ph = stridePhase + (isFront ? 0 : 2.35) + (isFar ? PI : 0)
      const strideX = cos(ph) * 23 * walkSpeed
      const liftY = max(0, sin(ph)) * 16 * walkSpeed
      if (isFront) {
        const rx = lerp(-32, -16, sit) + (isFar ? -5 : 4)
        const ry = lerp(-54, -46, sit) + bob
        const leapReachX = leapArc * lerp(-30, -14, leapU)
        const leapReachY = leapArc * lerp(-24, 4, leapU)
        const fx = lerp(-36 + strideX, isFar ? -21 : -7, sit) + leapReachX
        const fy = -liftY + leapReachY
        drawLeg(c, rx, ry, fx, fy, true, isFar, crouch)
      } else {
        const rx = lerp(36, 16, sit) + (isFar ? -6 : 5)
        const ry = lerp(-56, -32, sit) + bob
        const leapPushX = leapArc * lerp(38, 20, leapU)
        const leapPushY = leapArc * lerp(18, -6, leapU)
        const fx = lerp(36 + strideX, isFar ? 14 : 25, sit) + leapPushX
        const fy = -liftY + leapPushY
        drawLeg(c, rx, ry, fx, fy, false, isFar, crouch)
      }
    }

    if (sit < 0.82) {
      c.save()
      c.globalAlpha = 1 - smooth(sit, 0.45, 0.82)
      legSwing(false, true)
      legSwing(true, true)
      c.restore()
    }

    // --- SUPPLE ANIME FELINE BODY ---
    c.save()
    c.translate(0, bob)

    const chestX = lerp(-38, -20, sit)
    const chestY = lerp(-60, -76, sit)
    const rumpX = lerp(42, 24, sit)
    const rumpY = lerp(-56, -34, sit)

    c.beginPath()
    c.moveTo(chestX + 4, chestY - 20)
    c.bezierCurveTo(
      lerp(-10, -2, sit), lerp(-88 - petEnjoy * 4, -96, sit),
      lerp(24, 28, sit), lerp(-86, -72, sit),
      rumpX + 10, rumpY - 10
    )
    c.bezierCurveTo(
      rumpX + 24, rumpY + 12,
      rumpX + 16, lerp(-26, -3, sit),
      rumpX - 8, lerp(-30, -3, sit)
    )
    c.bezierCurveTo(
      lerp(12, 4, sit), lerp(-32, -2, sit),
      lerp(-18, -24, sit), lerp(-32, -3, sit),
      chestX - 8, lerp(-42, -16, sit)
    )
    c.bezierCurveTo(
      chestX - 22, lerp(-54, -46, sit),
      chestX - 16, chestY - 14,
      chestX + 4, chestY - 20
    )
    c.closePath()

    const bodyGrad = c.createLinearGradient(chestX - 18, chestY - 30, rumpX + 18, 0)
    bodyGrad.addColorStop(0, '#1f1a33')
    bodyGrad.addColorStop(0.5, '#131020')
    bodyGrad.addColorStop(1, '#0c0915')
    c.fillStyle = bodyGrad
    c.fill()

    // Warm sunset rim along spine & right-facing haunch
    c.beginPath()
    c.moveTo(chestX + 6, chestY - 19)
    c.bezierCurveTo(
      lerp(-8, 0, sit), lerp(-87 - petEnjoy * 4, -95, sit),
      lerp(24, 28, sit), lerp(-85, -72, sit),
      rumpX + 11, rumpY - 9
    )
    c.bezierCurveTo(rumpX + 24, rumpY + 11, rumpX + 16, lerp(-28, -5, sit), rumpX + 4, lerp(-28, -4, sit))
    c.strokeStyle = 'rgba(248, 172, 108, 0.78)'
    c.lineWidth = 2.0
    c.lineCap = 'round'
    c.stroke()

    // --- NEAR LEGS / TUCKED SITTING FRONT PAWS ---
    if (sit > 0.25) {
      c.save()
      c.globalAlpha = clamp01((sit - 0.25) / 0.55) * (1 - sillSit * 0.85)
      c.strokeStyle = '#151223'
      c.lineWidth = 12
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(-16, -50); c.quadraticCurveTo(-20, -26, -19, -5)
      c.moveTo(-3, -48); c.quadraticCurveTo(-4, -25, -4, -4)
      c.stroke()
      c.fillStyle = '#171326'
      c.beginPath()
      c.ellipse(-22, -4, 9.5, 5.0, -0.05, 0, 2 * PI)
      c.ellipse(-7, -3.5, 9.2, 4.8, -0.05, 0, 2 * PI)
      c.fill()
      c.restore()
    }
    if (sit < 0.82) {
      c.save()
      c.globalAlpha = 1 - smooth(sit, 0.40, 0.82)
      legSwing(false, false)
      legSwing(true, false)
      c.restore()
    }

    // --- COMPACT PLUSH NECK + ANIME HEAD ---
    const headX = lerp(-46, lerp(-4, 0, sillSit), sit) - leapArc * 10
    const headY = lerp(-88, lerp(-108, -112, sillSit), sit) + crouch * 13 - petEnjoy * (3 - strokeRaw * 5)

    c.fillStyle = '#141122'
    c.beginPath()
    c.ellipse(lerp(chestX + 2, headX + 1, 0.55), lerp(chestY - 6, headY + 12, 0.5), 18, 20, -0.1, 0, 2 * PI)
    c.fill()

    const curiousTilt = petPresence * (1 - petContact) * 0.13
    const petTilt = petContact * (0.08 - 0.16 * strokeRaw)
    const headTilt = curiousTilt + petTilt - crouch * 0.1 + sin(t * 1.9) * 0.024 * sit

    const earTwitch =
      (abs(t - 3.65) < 0.16 ? sin(((t - 3.49) / 0.16) * PI) : 0) +
      (abs(t - 12.15) < 0.16 ? sin(((t - 11.99) / 0.16) * PI) : 0)

    drawAnimeHead(c, {
      hx: headX,
      hy: headY,
      tilt: headTilt,
      frontTurn,
      petEnjoy,
      eyeClose: petEnjoy * (0.72 + 0.28 * strokeRaw),
      blink,
      earFlop: petEnjoy * (0.48 + 0.52 * strokeRaw),
      earTwitch,
      backTurn,
      purrPhase: t,
      rimBoost: 1
    })

    drawPurrSparkles(c, headX, headY - 12, t, petEnjoy)

    c.restore() // end body bob
    c.restore() // end cat transform
  }

  // --- ONLY THE PERSON'S WRIST & HAND EMERGING FROM THE BOTTOM EDGE ---
  // Positioned right on top of the cat's crown so the happy anime face stays 100% visible!
  if (petPresence > 0.01) {
    const crownX = 822 + (-4) * 1.24
    const crownY = 936 + (-132) * 1.24 // ~772 (top of cat's crown)
    const away = 1 - petPresence
    const strokeGlide = sin(strokeRaw * PI)
    const handX = crownX + 24 + strokeRaw * 20 + away * 55
    const handY = crownY - 11 + strokeGlide * 5 + away * 215 - (1 - petContact) * petPresence * 14
    drawPettingWrist(c, handX, handY, strokeRaw, petContact, petPresence)
  }

  // Seamless crossfade into the original painted cat on the window sill
  if (crossfade > 0.01) {
    c.save()
    c.globalAlpha = crossfade
    c.drawImage(art, 296, 586, 160, 208, 296, 586, 160, 208)
    c.restore()
  }
}
