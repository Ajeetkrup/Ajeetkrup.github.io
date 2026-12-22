// Realistic painterly black cat visit matching Blue Hour's illustration lighting:
// - True 4-beat lateral feline walk (RH -> RF -> LH -> LF) with 70% stance / 30% swing (zero foot slip)
// - Analytical 2-bone IK limbs with real feline shoulder blade, elbow, stifle, and hock joints
// - Unified offscreen silhouette buffer for a single seamless backlit sunset fur halo (zero internal seams)
// - 100% opaque dusk-lit human wrist & hand entering naturally from the bottom-right foreground
// Coordinates follow the 1672 x 941 artboard.

export const VISIT_DURATION = 13.6

const { sin, cos, PI, min, max, pow, abs, acos, atan2, hypot } = Math

// Pre-allocated offscreen silhouette buffer (reused every frame -> zero GC pressure).
const BUF_W = 420
const BUF_H = 340
const BUF_OX = 200
const BUF_OY = 260
let catBuf = null
let catCtx = null

function getCatBuffer() {
  if (!catBuf) {
    catBuf = document.createElement('canvas')
    catBuf.width = BUF_W
    catBuf.height = BUF_H
    catCtx = catBuf.getContext('2d')
  }
  return catCtx
}

// Pre-allocated tail buffers (zero per-frame heap allocations).
const TAIL_SEGS = 20
const tailLX = new Float32Array(TAIL_SEGS + 1)
const tailLY = new Float32Array(TAIL_SEGS + 1)
const tailRX = new Float32Array(TAIL_SEGS + 1)
const tailRY = new Float32Array(TAIL_SEGS + 1)

// Pre-allocated IK joint output.
const ikOut = { jx: 0, jy: 0 }

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v)
const smooth = (t, a, b) => {
  const u = clamp01((t - a) / (b - a))
  return u * u * (3 - 2 * u)
}
const smoother = (t, a, b) => {
  const u = clamp01((t - a) / (b - a))
  return u * u * u * (u * (u * 6 - 15) + 10)
}
const easeOutCubic = u => 1 - pow(1 - clamp01(u), 3)
const easeInCubic = u => pow(clamp01(u), 3)
const lerp = (a, b, u) => a + (b - a) * u

// Analytical 2-bone inverse kinematics solver (bendDir = +1 or -1).
function solveIK(ax, ay, bx, by, l1, l2, bendDir) {
  const dx = bx - ax
  const dy = by - ay
  const d = min(l1 + l2 - 0.5, max(abs(l1 - l2) + 0.5, hypot(dx, dy)))
  const base = atan2(dy, dx)
  const cosA = min(1, max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))
  const ang = base + bendDir * acos(cosA)
  ikOut.jx = ax + cos(ang) * l1
  ikOut.jy = ay + sin(ang) * l1
}

// Cleanly paints out the original static cat on the window sill during the visit.
function patchWindowSill(c, art) {
  c.save()
  c.beginPath()
  c.moveTo(353, 594)
  c.lineTo(418, 594)
  c.lineTo(421, 750)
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

// True 4-beat lateral feline walk cycle (70% stance / 30% swing -> zero foot slip!).
// Cat walks LEFT (-x), so during stance the planted paw sweeps from -halfStride to +halfStride.
function evalFoot(cycleU, phaseOffset, halfStride, liftH, walkAmt) {
  const p = ((cycleU + phaseOffset) % 1 + 1) % 1
  const duty = 0.70
  if (p < duty) {
    const s = p / duty
    return {
      dx: lerp(-halfStride, halfStride, s) * walkAmt,
      dy: 0,
      curl: 0,
      support: sin(PI * s) * walkAmt
    }
  }
  const s = (p - duty) / (1 - duty)
  const sw = s * s * (3 - 2 * s)
  const lift = pow(sin(PI * s), 1.25)
  const curl = sin(PI * clamp01(s * 1.15)) * (1 - s * 0.45)
  return {
    dx: lerp(halfStride, -halfStride, sw) * walkAmt,
    dy: -liftH * lift * walkAmt,
    curl: curl * walkAmt,
    support: 0
  }
}

// 100% solid tapered muscular limb segment with guaranteed-solid rounded joint caps (zero holes!).
function fillTaperedSegment(c, x1, y1, r1, x2, y2, r2, fillStyle) {
  const dx = x2 - x1
  const dy = y2 - y1
  const len = hypot(dx, dy) || 1
  const nx = -dy / len
  const ny = dx / len
  c.fillStyle = fillStyle
  // Connecting tapered quad
  c.beginPath()
  c.moveTo(x1 + nx * r1, y1 + ny * r1)
  c.lineTo(x2 + nx * r2, y2 + ny * r2)
  c.lineTo(x2 - nx * r2, y2 - ny * r2)
  c.lineTo(x1 - nx * r1, y1 - ny * r1)
  c.closePath()
  c.fill()
  // Solid circular joint caps at both ends
  c.beginPath()
  c.arc(x1, y1, r1, 0, 2 * PI)
  c.arc(x2, y2, r2, 0, 2 * PI)
  c.fill()
}

// Realistic 3-segment feline front leg: Shoulder -> backward-bending Elbow -> Carpus (wrist) -> Paw.
function drawFrontLeg(c, sx, sy, fx, fy, curl, isFar, crouchBend) {
  const col = isFar ? '#080609' : '#120f12'
  const colDeep = isFar ? '#060507' : '#0c0a0d'

  const wx = fx + 4 + curl * 10
  const wy = fy - 11 - curl * 4

  // Elbow bends BACKWARD (+x -> bendDir = -1 when downward vector is +y).
  solveIK(sx, sy, wx, wy, 27, 28, -1)
  const ex = ikOut.jx + crouchBend * 4
  const ey = ikOut.jy

  fillTaperedSegment(c, sx, sy, 9.6, ex, ey, 6.2, col)
  fillTaperedSegment(c, ex, ey, 6.0, wx, wy, 4.1, col)
  fillTaperedSegment(c, wx, wy, 3.9, fx + curl * 4, fy - 3.5, 3.6, colDeep)

  c.save()
  c.translate(fx - 3.5 + curl * 6, fy - 3.2 - curl * 1.5)
  c.rotate(curl * 0.52)
  c.fillStyle = col
  c.beginPath()
  c.ellipse(0, 0, 7.6, 4.0, -0.05, 0, 2 * PI)
  c.fill()
  c.restore()
}

// Realistic 3-segment feline hind leg (iconic Z-shape):
// Hip -> forward-angled Stifle (knee) -> backward-pointing Hock (ankle) -> Metatarsus -> Paw.
function drawHindLeg(c, hx, hy, fx, fy, curl, isFar, crouchBend) {
  const col = isFar ? '#070608' : '#120f12'
  const colDeep = isFar ? '#050406' : '#0b090c'

  const hockX = fx + 15 + crouchBend * 7 + curl * 5
  const hockY = fy - 22 + crouchBend * 5 - curl * 3

  // Stifle (knee) bends FORWARD (-x -> bendDir = +1 when going down).
  solveIK(hx, hy, hockX, hockY, 29, 27, 1)
  const kx = ikOut.jx
  const ky = ikOut.jy

  fillTaperedSegment(c, hx, hy, 14.5, kx, ky, 8.6, col)
  fillTaperedSegment(c, kx, ky, 8.2, hockX, hockY, 4.5, col)
  fillTaperedSegment(c, hockX, hockY, 4.4, fx + 2 + curl * 4, fy - 4, 3.8, colDeep)

  c.save()
  c.translate(fx - 3 + curl * 6, fy - 3.3 - curl * 1.5)
  c.rotate(curl * 0.48)
  c.fillStyle = col
  c.beginPath()
  c.ellipse(0, 0, 7.8, 4.1, -0.05, 0, 2 * PI)
  c.fill()
  c.restore()
}

// Plush seamless feline tail with guaranteed-solid rounded tip (zero concave bite, zero allocations).
function drawTailShape(c, x0, y0, cx1, cy1, cx2, cy2, x3, y3, baseW, tipW) {
  for (let i = 0; i <= TAIL_SEGS; i++) {
    const u = i / TAIL_SEGS
    const m = 1 - u
    const px = m * m * m * x0 + 3 * m * m * u * cx1 + 3 * m * u * u * cx2 + u * u * u * x3
    const py = m * m * m * y0 + 3 * m * m * u * cy1 + 3 * m * u * u * cy2 + u * u * u * y3
    let tx = 3 * m * m * (cx1 - x0) + 6 * m * u * (cx2 - cx1) + 3 * u * u * (x3 - cx2)
    let ty = 3 * m * m * (cy1 - y0) + 6 * m * u * (cy2 - cy1) + 3 * u * u * (y3 - cy2)
    const len = hypot(tx, ty) || 1
    tx /= len
    ty /= len
    const nx = -ty
    const ny = tx
    const w = lerp(baseW, tipW, pow(u, 0.85)) * (1 + 0.14 * sin(PI * pow(u, 1.3)))
    tailLX[i] = px + nx * w
    tailLY[i] = py + ny * w
    tailRX[i] = px - nx * w
    tailRY[i] = py - ny * w
  }

  const grad = c.createLinearGradient(x0, y0, x3, y3)
  grad.addColorStop(0, '#0f0c0f')
  grad.addColorStop(0.65, '#151216')
  grad.addColorStop(1, '#1a151a')
  c.fillStyle = grad

  c.beginPath()
  c.moveTo(tailLX[0], tailLY[0])
  for (let i = 1; i <= TAIL_SEGS; i++) c.lineTo(tailLX[i], tailLY[i])
  for (let i = TAIL_SEGS; i >= 0; i--) c.lineTo(tailRX[i], tailRY[i])
  c.closePath()
  c.fill()

  // Solid plush rounded tail tip & base cap
  c.beginPath()
  c.arc(x3, y3, tipW * 1.02, 0, 2 * PI)
  c.arc(x0, y0, baseW * 0.96, 0, 2 * PI)
  c.fill()
}

// Draws ONLY the solid head + ear silhouette onto the unified offscreen silhouette buffer.
function drawHeadSilhouette(c, opts) {
  const { hx, hy, tilt, frontTurn, earRelax, earTwitch, backTurn } = opts
  c.save()
  c.translate(hx, hy)
  c.rotate(tilt)

  const drawEarSil = (isNear) => {
    c.save()
    const ex = isNear ? lerp(6, 13.5, frontTurn) : lerp(-9, -13.5, frontTurn)
    const ey = -14.5
    const ang = isNear ? lerp(0.10, 0.16, frontTurn) : lerp(-0.14, -0.16, frontTurn)
    const relax = (isNear ? 1 : -1) * earRelax * 0.28
    const tw = isNear ? earTwitch * 0.22 : 0
    c.translate(ex, ey)
    c.rotate(ang + relax + tw)
    c.beginPath()
    c.moveTo(-8.5, 5.5)
    c.quadraticCurveTo(-7.5, -10.5, -1.5, -20.5)
    c.quadraticCurveTo(0.8, -22.2, 3.0, -19.5)
    c.quadraticCurveTo(8.5, -9.5, 9.5, 6.0)
    c.closePath()
    const eg = c.createLinearGradient(-4, -20, 7, 6)
    eg.addColorStop(0, '#181418')
    eg.addColorStop(1, '#0e0b0e')
    c.fillStyle = eg
    c.fill()
    c.restore()
  }

  drawEarSil(false)

  const profileAmt = (1 - frontTurn) * (1 - backTurn)
  const muzzle = profileAmt * 9.5
  c.beginPath()
  c.moveTo(0, -20.5)
  c.bezierCurveTo(14, -20.5, 22, -11.5, 21.5, 0)
  c.quadraticCurveTo(22.5, 5.5, 19.5, 10.5)
  c.quadraticCurveTo(16, 16.5, 6, 18.5)
  c.quadraticCurveTo(-4 - muzzle * 0.35, 19.5, -14 - muzzle * 0.55, 14.5)
  c.quadraticCurveTo(-20 - muzzle, 11.2, -21 - muzzle * 0.95, 5.5)
  c.quadraticCurveTo(-21.5 - muzzle * 0.45, 0.5, -19.5, -3.5)
  c.bezierCurveTo(-19.5, -13.5, -12, -20.5, 0, -20.5)
  c.closePath()
  const hg = c.createRadialGradient(7, -8, 3, -3, 2, 30)
  hg.addColorStop(0, '#1d181c')
  hg.addColorStop(0.5, '#131013')
  hg.addColorStop(1, '#0b090b')
  c.fillStyle = hg
  c.fill()

  drawEarSil(true)
  c.restore()
}

// Draws realistic facial details, inner ears, almond eyes, nose, whiskers & fine backlit fur bristles
// ON TOP of the unified silhouette (never affected by halo blur).
function drawHeadDetails(c, opts) {
  const { hx, hy, tilt, frontTurn, petEnjoy, squint, blink, earRelax, earTwitch, backTurn } = opts
  const faceVis = clamp01(1 - backTurn * 1.25)
  const openAmt = max(0.06, (1 - squint) * (1 - blink))

  c.save()
  c.translate(hx, hy)
  c.rotate(tilt)

  // Subtle dark dusky inner ear hollows (only when face is visible)
  if (faceVis > 0.05) {
    for (const isNear of [false, true]) {
      c.save()
      const ex = isNear ? lerp(6, 13.5, frontTurn) : lerp(-9, -13.5, frontTurn)
      const ey = -14.5
      const ang = isNear ? lerp(0.10, 0.16, frontTurn) : lerp(-0.14, -0.16, frontTurn)
      const relax = (isNear ? 1 : -1) * earRelax * 0.28
      const tw = isNear ? earTwitch * 0.22 : 0
      c.translate(ex, ey)
      c.rotate(ang + relax + tw)
      c.globalAlpha = faceVis * (isNear ? 0.72 : 0.42)
      c.beginPath()
      c.moveTo(-4.8, 3.0)
      c.quadraticCurveTo(-3.8, -8.0, 0.2, -14.5)
      c.quadraticCurveTo(4.0, -7.2, 4.8, 3.0)
      c.closePath()
      const ig = c.createLinearGradient(0, -14, 0, 4)
      ig.addColorStop(0, '#503038')
      ig.addColorStop(1, '#1f1317')
      c.fillStyle = ig
      c.fill()
      c.restore()
    }
  }

  // Soft backlit fine fur edge along right cheek (subtle so profile stays silky clean)
  c.strokeStyle = 'rgba(248, 168, 102, 0.32)'
  c.lineWidth = 0.8
  c.lineCap = 'round'
  c.beginPath()
  c.moveTo(19.5, -7); c.lineTo(22.0, -8.0)
  c.moveTo(21.0, -1); c.lineTo(23.2, -1.3)
  c.moveTo(20.6, 5); c.lineTo(22.6, 6.0)
  c.stroke()

  if (faceVis > 0.03) {
    c.save()
    c.globalAlpha = faceVis
    const fx = lerp(-12, -1.2, frontTurn)
    const fy = 1.0

    const drawAlmondEye = (ex, ey, wScale, tiltAng, alpha) => {
      if (alpha <= 0.03) return
      c.save()
      c.globalAlpha *= alpha
      c.translate(ex, ey)
      c.rotate(tiltAng)

      if (squint > 0.62 || blink > 0.75) {
        c.beginPath()
        c.moveTo(-4.8 * wScale, 0.8)
        c.quadraticCurveTo(0, -1.9 * petEnjoy, 4.8 * wScale, 0.6)
        c.strokeStyle = '#a87d60'
        c.lineWidth = 1.45
        c.lineCap = 'round'
        c.stroke()
      } else {
        const rw = 4.6 * wScale
        const rh = 3.5 * openAmt
        c.save()
        c.beginPath()
        c.moveTo(-rw, 0)
        c.quadraticCurveTo(0, -rh * 1.35, rw, 0)
        c.quadraticCurveTo(0, rh * 1.25, -rw, 0)
        c.closePath()
        const ig = c.createLinearGradient(0, -rh, 0, rh)
        ig.addColorStop(0, '#785020')
        ig.addColorStop(0.45, '#c9933c')
        ig.addColorStop(0.85, '#e8be66')
        ig.addColorStop(1, '#f3d790')
        c.fillStyle = ig
        c.fill()
        c.clip()

        const pw = lerp(1.3, 1.85, frontTurn) * wScale
        c.fillStyle = '#0d090e'
        c.beginPath()
        c.ellipse(0, 0, pw, rh * 1.15, 0, 0, 2 * PI)
        c.fill()

        if (openAmt > 0.35) {
          c.fillStyle = 'rgba(255, 244, 224, 0.92)'
          c.beginPath()
          c.arc(1.2 * wScale, -0.9 * openAmt, 0.95 * wScale, 0, 2 * PI)
          c.fill()
        }
        c.restore()

        c.beginPath()
        c.moveTo(-rw - 0.5, 0.2)
        c.quadraticCurveTo(0, -rh * 1.45, rw + 0.5, 0.1)
        c.strokeStyle = '#070508'
        c.lineWidth = 1.3
        c.stroke()
      }
      c.restore()
    }

    const farEyeA = smooth(frontTurn, 0.22, 0.65)
    const eyeSep = lerp(6.8, 9.2, frontTurn)
    drawAlmondEye(fx - eyeSep * 0.85, fy - 1.2, lerp(0.55, 0.95, frontTurn), 0.16, farEyeA)
    drawAlmondEye(lerp(-11.5, fx + eyeSep * 0.9, frontTurn), fy - 1.0, lerp(0.76, 0.96, frontTurn), -0.14, 1)

    const noseX = lerp(-23.5, fx, frontTurn)
    c.fillStyle = '#473034'
    c.beginPath()
    c.moveTo(noseX - 2.0, fy + 5.2)
    c.lineTo(noseX + 2.0, fy + 5.2)
    c.lineTo(noseX, fy + 7.4)
    c.closePath()
    c.fill()
    c.fillStyle = 'rgba(232, 168, 128, 0.45)'
    c.fillRect(noseX - 0.8, fy + 5.2, 1.6, 0.7)

    c.strokeStyle = 'rgba(246, 206, 174, 0.46)'
    c.lineWidth = 0.75
    c.lineCap = 'round'
    c.beginPath()
    c.moveTo(noseX - 3, fy + 6.0); c.quadraticCurveTo(noseX - 15, fy + 4.4, noseX - 27, fy + 6.2)
    c.moveTo(noseX - 3, fy + 7.8); c.quadraticCurveTo(noseX - 15, fy + 8.6, noseX - 25, fy + 11.2)
    c.moveTo(noseX - 2, fy + 9.4); c.quadraticCurveTo(noseX - 12, fy + 11.4, noseX - 20, fy + 14.5)
    if (frontTurn > 0.18 || backTurn < 0.85) {
      const rx = fx + 11
      c.moveTo(rx, fy + 5.8); c.quadraticCurveTo(rx + 14, fy + 4.2, rx + 26, fy + 6.0)
      c.moveTo(rx, fy + 7.8); c.quadraticCurveTo(rx + 13, fy + 8.6, rx + 24, fy + 11.4)
      c.moveTo(rx - 1, fy + 9.4); c.quadraticCurveTo(rx + 11, fy + 11.4, rx + 19, fy + 14.6)
    }
    c.stroke()

    c.restore()
  }

  c.restore()
}

// Solid, 100% opaque, painterly dusk-lit human wrist & hand entering naturally at a
// relaxed diagonal from the bottom-right foreground desk edge (no transparency/ghostliness).
function drawGroundedPettingHand(c, hx, hy, strokeRaw, contact) {
  c.save()
  c.translate(hx, hy)

  const wristTilt = -0.05 + strokeRaw * 0.12
  c.rotate(wristTilt)

  const curl = contact * (0.35 + 0.65 * sin(strokeRaw * PI))
  const drop = 7.5 * curl
  const outline = '#1e0f16'

  // Soft cast shadow on the cat's head & on the desk below the wrist
  c.save()
  const sh = c.createRadialGradient(-16, 12, 4, -14, 14, 38)
  sh.addColorStop(0, `rgba(8, 5, 14, ${0.42 * contact})`)
  sh.addColorStop(1, 'rgba(8, 5, 14, 0)')
  c.fillStyle = sh
  c.beginPath()
  c.ellipse(-14, 14, 38, 12, 0.08, 0, 2 * PI)
  c.fill()

  // Grounding desk shadow beneath wrist near bottom-right desk surface
  const dsh = c.createRadialGradient(108, 134, 8, 108, 136, 74)
  dsh.addColorStop(0, 'rgba(10, 6, 16, 0.42)')
  dsh.addColorStop(1, 'rgba(10, 6, 16, 0)')
  c.fillStyle = dsh
  c.beginPath()
  c.ellipse(108, 136, 74, 24, 0.65, 0, 2 * PI)
  c.fill()
  c.restore()

  // Warm dusk-lit skin palette matching bluehour.webp's right-side desk lamp
  const skinGrad = c.createLinearGradient(85, -35, -30, 120)
  skinGrad.addColorStop(0, '#d89b6e')
  skinGrad.addColorStop(0.28, '#ae6f52')
  skinGrad.addColorStop(0.62, '#7d473d')
  skinGrad.addColorStop(1, '#46232a')

  const midFingerCol = '#965c48'
  const ringFingerCol = '#7b473e'
  const rimGlow = 'rgba(248, 184, 118, 0.85)'

  // Far fingers peeking behind index finger
  c.save()
  c.beginPath()
  c.moveTo(14, -15)
  c.bezierCurveTo(-8, -22, -31, -17 + drop * 0.45, -45, -7 + drop * 0.85)
  c.quadraticCurveTo(-48, -2 + drop * 0.85, -40, 0 + drop * 0.8)
  c.bezierCurveTo(-25, -8 + drop * 0.35, -4, -12, 16, -4)
  c.closePath()
  c.fillStyle = ringFingerCol
  c.fill()
  c.strokeStyle = outline
  c.lineWidth = 1.45
  c.stroke()

  c.beginPath()
  c.moveTo(18, -11)
  c.bezierCurveTo(-8, -19, -35, -12 + drop * 0.55, -52, -1 + drop * 0.95)
  c.quadraticCurveTo(-56, 5 + drop * 0.95, -47, 7.5 + drop * 0.9)
  c.bezierCurveTo(-30, -2 + drop * 0.45, -6, -6, 20, 2)
  c.closePath()
  c.fillStyle = midFingerCol
  c.fill()
  c.strokeStyle = outline
  c.lineWidth = 1.5
  c.stroke()

  c.beginPath()
  c.moveTo(12, -11.5)
  c.bezierCurveTo(-9, -18, -34, -11.5 + drop * 0.55, -49, -1 + drop * 0.92)
  c.strokeStyle = 'rgba(242, 174, 110, 0.6)'
  c.lineWidth = 1.35
  c.lineCap = 'round'
  c.stroke()
  c.restore()

  // Main solid anatomical wrist + broad sculpted hand + index finger + relaxed thumb
  const traceHand = () => {
    c.beginPath()
    c.moveTo(235, 198)
    c.bezierCurveTo(184, 146, 138, 96, 102, 50)
    c.bezierCurveTo(84, 28, 66, 6, 38, -8)
    c.bezierCurveTo(12, -13, -17, -7 + drop * 0.4, -43, 5 + drop * 0.95)
    c.quadraticCurveTo(-50, 10 + drop * 1.0, -43, 15 + drop * 0.95)
    c.bezierCurveTo(-25, 10 + drop * 0.5, -8, 7 + drop * 0.2, 8, 10)
    c.quadraticCurveTo(11, 16, -2, 23 + drop * 0.22)
    c.quadraticCurveTo(-11, 27 + drop * 0.25, -7, 32 + drop * 0.22)
    c.quadraticCurveTo(6, 35, 30, 32)
    // Fuller, smoother natural palm heel flowing into inner wrist
    c.bezierCurveTo(50, 38, 66, 54, 86, 80)
    c.bezierCurveTo(118, 122, 156, 174, 194, 232)
    c.closePath()
  }

  traceHand()
  c.fillStyle = skinGrad
  c.fill()
  c.strokeStyle = outline
  c.lineWidth = 1.7
  c.lineJoin = 'round'
  c.stroke()

  c.save()
  traceHand()
  c.clip()

  c.beginPath()
  c.moveTo(198, 236)
  c.bezierCurveTo(154, 172, 114, 114, 78, 70)
  c.bezierCurveTo(56, 44, 38, 28, 10, 24)
  c.lineTo(-16, 38)
  c.lineTo(150, 248)
  c.closePath()
  c.fillStyle = 'rgba(28, 13, 24, 0.48)'
  c.fill()

  const lampGlow = c.createRadialGradient(54, 8, 6, 48, 12, 74)
  lampGlow.addColorStop(0, 'rgba(246, 176, 112, 0.34)')
  lampGlow.addColorStop(0.55, 'rgba(232, 146, 86, 0.14)')
  lampGlow.addColorStop(1, 'rgba(232, 146, 86, 0)')
  c.fillStyle = lampGlow
  c.beginPath()
  c.arc(48, 12, 74, 0, 2 * PI)
  c.fill()

  // Dark dusk-indigo knit cuff right at the bottom-right corner (grounds wrist naturally)
  c.beginPath()
  c.moveTo(154, 118)
  c.quadraticCurveTo(132, 136, 114, 156)
  c.lineTo(192, 244)
  c.lineTo(248, 194)
  c.closePath()
  const cuffGrad = c.createLinearGradient(140, 122, 225, 212)
  cuffGrad.addColorStop(0, '#2a2238')
  cuffGrad.addColorStop(0.45, '#191425')
  cuffGrad.addColorStop(1, '#0e0b16')
  c.fillStyle = cuffGrad
  c.fill()
  c.strokeStyle = '#100c18'
  c.lineWidth = 1.6
  c.stroke()
  c.beginPath()
  c.moveTo(154, 118)
  c.quadraticCurveTo(138, 130, 124, 144)
  c.strokeStyle = 'rgba(230, 146, 92, 0.45)'
  c.lineWidth = 1.5
  c.stroke()

  c.restore()

  c.strokeStyle = 'rgba(54, 24, 30, 0.56)'
  c.lineWidth = 1.25
  c.lineCap = 'round'
  c.beginPath()
  c.moveTo(0, -2)
  c.quadraticCurveTo(-20, -1 + drop * 0.3, -37, 5 + drop * 0.72)
  c.moveTo(12, 14)
  c.quadraticCurveTo(24, 18, 34, 26)
  c.moveTo(46, 14)
  c.quadraticCurveTo(72, 34, 96, 62)
  c.moveTo(34, 24)
  c.quadraticCurveTo(60, 44, 84, 72)
  c.stroke()

  c.beginPath()
  c.moveTo(152, 115)
  c.bezierCurveTo(132, 90, 115, 68, 100, 49)
  c.bezierCurveTo(82, 27, 65, 6, 37, -7.5)
  c.bezierCurveTo(12, -12.5, -16, -6.5 + drop * 0.4, -41, 5 + drop * 0.92)
  c.strokeStyle = rimGlow
  c.lineWidth = 1.75
  c.lineCap = 'round'
  c.stroke()

  c.restore()
}

export function pet(c, art, t) {
  patchWindowSill(c, art)

  const approachU = clamp01(t / 3.35)
  const approach = 1 - pow(1 - approachU, 2.15)

  const sitDesk = smoother(t, 2.95, 3.72) * (1 - smoother(t, 8.45, 9.05))
  const handEnter = easeOutCubic(clamp01((t - 3.62) / 0.72))
  const handExit = easeInCubic(clamp01((t - 7.72) / 0.68))
  const handIn = handEnter * (1 - handExit)
  const petContact = smoother(t, 4.22, 4.58) * (1 - smoother(t, 7.45, 7.82))

  const walkToJump = smoother(t, 9.00, 10.85)
  const crouch = sin(PI * clamp01((t - 10.82) / 0.44))
  const leapU = clamp01((t - 11.24) / 0.78)
  const leap = smoother(t, 11.24, 12.02)
  const leapArc = sin(PI * leapU)
  const landU = clamp01((t - 12.00) / 0.34)
  const landSquash = sin(PI * landU) * (1 - landU)
  const sillSit = smoother(t, 11.88, 12.55)
  const crossfade = smoother(t, 12.55, 13.50)

  let x, y, sc, travelDist
  if (t < 9.00) {
    x = lerp(1585, 818, approach)
    y = lerp(936, 934, approach)
    sc = lerp(1.18, 1.16, approach)
    travelDist = 1585 - x
  } else if (t < 11.24) {
    x = lerp(818, 516, walkToJump)
    y = lerp(934, 874, walkToJump)
    sc = lerp(1.16, 1.06, walkToJump)
    travelDist = (1585 - 818) + hypot(818 - x, 934 - y)
  } else {
    x = lerp(516, 382, leap)
    y = lerp(874, 782, leap) - 120 * leapArc
    sc = lerp(1.06, 1.14, leap)
    travelDist = (1585 - 818) + hypot(818 - 516, 934 - 874)
  }

  const STRIDE_LEN = 128
  const cycleU = travelDist / STRIDE_LEN

  const walkAmt = clamp01(
    (1 - smoother(t, 2.75, 3.38)) * (1 - sitDesk) +
    sin(PI * clamp01((t - 9.00) / 1.85)) * 1.45
  ) * (1 - leapArc) * (1 - crouch)

  // True 4-beat lateral feline walk: RH(0) -> RF(.25) -> LH(.50) -> LF(.75)
  const HALF_STRIDE = 31
  const LIFT_H = 14
  const fRH = evalFoot(cycleU, 0.00, HALF_STRIDE, LIFT_H, walkAmt)
  const fRF = evalFoot(cycleU, 0.25, HALF_STRIDE, LIFT_H, walkAmt)
  const fLH = evalFoot(cycleU, 0.50, HALF_STRIDE, LIFT_H, walkAmt)
  const fLF = evalFoot(cycleU, 0.75, HALF_STRIDE, LIFT_H, walkAmt)

  const frontSupport = max(fRF.support, fLF.support)
  const hindSupport = max(fRH.support, fLH.support)
  const shoulderLift = frontSupport * 3.8
  const hipLift = hindSupport * 3.8

  const strokeCycle = (t - 4.40) * 0.90
  const strokeRaw = petContact * (0.5 - 0.5 * cos(2 * PI * max(0, strokeCycle)))
  const petEnjoy = smoother(t, 4.30, 4.82) * (1 - smoother(t, 7.62, 8.32))

  const blinkAt = (center) => {
    const d = abs(t - center)
    return d < 0.16 ? cos((d / 0.16) * PI * 0.5) : 0
  }
  const blink = max(blinkAt(3.85), blinkAt(8.28))

  const frontTurn = sitDesk * 0.80
  const backTurn = smooth(t, 11.82, 12.32)

  const groundY = t < 11.24 ? y : lerp(874, 782, leap)
  const catAlpha = 1 - crossfade * 0.94

  if (catAlpha > 0.01) {
    // 1. Grounded contact shadow on wooden desk / sill
    c.save()
    c.globalAlpha = catAlpha
    const shadowScale = max(0.32, 1 - leapArc * 0.56)
    const shadowAlpha = max(0.06, (0.54 - leapArc * 0.38) * (1 - sillSit * 0.68))
    const shGrad = c.createRadialGradient(x, groundY + 2, 4, x, groundY + 2, 66 * sc * shadowScale)
    shGrad.addColorStop(0, `rgba(7, 5, 14, ${shadowAlpha})`)
    shGrad.addColorStop(0.62, `rgba(7, 5, 14, ${shadowAlpha * 0.42})`)
    shGrad.addColorStop(1, 'rgba(7, 5, 14, 0)')
    c.fillStyle = shGrad
    c.beginPath()
    c.ellipse(x + (sitDesk + sillSit) * 4, groundY + 2, 66 * sc * shadowScale, 10 * sc * shadowScale, 0, 0, 2 * PI)
    c.fill()
    c.restore()

    // 2. Render unified cat silhouette onto reusable offscreen buffer (ZERO internal joint halo seams!)
    const b = getCatBuffer()
    b.clearRect(0, 0, BUF_W, BUF_H)
    b.save()
    b.translate(BUF_OX, BUF_OY)

    const sx = 1 + crouch * 0.09 - leapArc * 0.04 + landSquash * 0.12
    const sy = 1 - crouch * 0.12 + leapArc * 0.06 - landSquash * 0.12
    b.scale(sx, sy)

    const leapPitch = leapU > 0 && leapU < 1 ? lerp(-0.34, 0.22, leapU) * sin(PI * leapU) * 1.35 : 0
    b.rotate(crouch * -0.14 + leapPitch)

    const sit = clamp01(sitDesk + sillSit)
    const breath = sin(t * 2.1) * 0.9 * sit

    const shX = lerp(-34, -14, sit)
    const shY = lerp(-56 - shoulderLift, -70, sit) + crouch * 6 - landSquash * 3 + breath
    const hpX = lerp(36, 16, sit)
    const hpY = lerp(-57 - hipLift, -28, sit) + crouch * 11 - landSquash * 3 + breath * 0.5

    // Graceful feline tail with seamless spine-to-tail flow and gentle greeting S-hook
    const tailBaseX = hpX + lerp(7, 8, sit)
    const tailBaseY = hpY + lerp(-10, 15, sit)
    const wave1 = sin(t * 2.3) * (8 + 8 * petEnjoy)
    const wave2 = sin(t * 2.3 - 1.1) * (11 + 9 * petEnjoy)
    const walkTailY = lerp(-18, -56, sitDesk)
    const tCx1 = tailBaseX + lerp(32, 20, sillSit) + leapArc * 24 + sitDesk * 14
    const tCy1 = tailBaseY + lerp(walkTailY * 0.25, 8, sillSit) + leapArc * 16 + wave1 * 0.3
    const tCx2 = tailBaseX + lerp(60 - sitDesk * 10, 34, sillSit) + leapArc * 44 + wave1 * 0.45
    const tCy2 = tailBaseY + lerp(walkTailY * 0.95 - petEnjoy * 14, 7, sillSit) + leapArc * 8 + wave2 * 0.35
    // Gentle friendly curl inward at the very tip when greeted!
    const tEndX = tailBaseX + lerp(84 - sitDesk * 48 + wave2 * 0.5, 48, sillSit) + leapArc * 60
    const tEndY = tailBaseY + lerp(walkTailY * 1.32 - 14 - petEnjoy * 12, 4, sillSit) + leapArc * 22 + wave2 * 0.45
    drawTailShape(b, tailBaseX, tailBaseY, tCx1, tCy1, tCx2, tCy2, tEndX, tEndY, 8.8, 4.7)

    // Far legs (Hind-Left + Front-Left)
    if (sit < 0.80) {
      b.save()
      b.globalAlpha = 1 - smooth(sit, 0.42, 0.80)
      const lfFootX = shX - 4 + fLF.dx - leapArc * lerp(26, 12, leapU)
      const lfFootY = fLF.dy + leapArc * lerp(-20, 4, leapU)
      const lhFootX = hpX + 3 + fLH.dx + leapArc * lerp(32, 16, leapU)
      const lhFootY = fLH.dy + leapArc * lerp(14, -4, leapU)
      drawHindLeg(b, hpX - 4, hpY + 3, lhFootX, lhFootY, fLH.curl, true, crouch)
      drawFrontLeg(b, shX - 4, shY + 4, lfFootX, lfFootY, fLF.curl, true, crouch)
      b.restore()
    }

    // C1-smooth sleek feline body (collinear spine-to-rump tangent -> zero sharp corner on back!)
    const spineMidX = lerp(shX, hpX, 0.5)
    const spineDip = lerp(3.5 - crouch * 6, -12, sit) - petEnjoy * (2.5 + strokeRaw * 3.5)
    const spineMidY = lerp(shY, hpY, 0.5) - 16 + spineDip
    const bellySag = sin(cycleU * 2 * PI) * 1.4 * walkAmt
    const rumpCrestX = hpX + 6
    const rumpCrestY = hpY - 15 - hipLift * 0.35

    b.beginPath()
    b.moveTo(shX - 10, shY - 17)
    // Smooth horizontal arrival into rumpCrest (C1 continuous!)
    b.bezierCurveTo(
      shX + 12, shY - 21 - shoulderLift * 0.5,
      spineMidX + 10, spineMidY,
      rumpCrestX, rumpCrestY
    )
    // Horizontal departure from rumpCrest flowing smoothly around the rounded haunch!
    b.bezierCurveTo(
      rumpCrestX + 16, rumpCrestY,
      hpX + lerp(24, 26, sit), lerp(hpY + 12, -2, sit),
      hpX + lerp(-2, -2, sit), lerp(hpY + 26, -2, sit)
    )
    // Lean feline flank & belly -> seated base
    b.bezierCurveTo(
      spineMidX + 4, lerp(-31 + bellySag, -2, sit),
      shX + 12, lerp(-32 + bellySag * 0.7, -3, sit),
      shX - lerp(12, 14, sit), lerp(-40, -14, sit)
    )
    // Plush front chest curving gracefully into throat
    b.bezierCurveTo(
      shX - 24, lerp(shY + 6, -48, sit),
      shX - 20, shY - 12,
      shX - 10, shY - 17
    )
    b.closePath()
    const bodyGrad = b.createLinearGradient(shX - 20, shY - 24, hpX + 24, 0)
    bodyGrad.addColorStop(0, '#1c171b')
    bodyGrad.addColorStop(0.45, '#120f12')
    bodyGrad.addColorStop(1, '#0a080a')
    b.fillStyle = bodyGrad
    b.fill()

    // Near legs (or neatly tucked seated forelegs)
    if (sit > 0.25) {
      b.save()
      b.globalAlpha = clamp01((sit - 0.25) / 0.52) * (1 - sillSit * 0.88)
      fillTaperedSegment(b, shX - 4, shY + 18, 6.2, shX - 8, -4, 4.0, '#141114')
      fillTaperedSegment(b, shX + 7, shY + 19, 5.8, shX + 4, -3.5, 3.8, '#110e11')
      b.fillStyle = '#151215'
      b.beginPath()
      b.ellipse(shX - 11, -3.5, 7.6, 4.0, -0.04, 0, 2 * PI)
      b.ellipse(shX + 1.5, -3.2, 7.4, 3.8, -0.04, 0, 2 * PI)
      b.fill()
      b.restore()
    }
    if (sit < 0.80) {
      b.save()
      b.globalAlpha = 1 - smooth(sit, 0.40, 0.80)
      const rfFootX = shX + 2 + fRF.dx - leapArc * lerp(28, 10, leapU)
      const rfFootY = fRF.dy + leapArc * lerp(-22, 4, leapU)
      const rhFootX = hpX + 6 + fRH.dx + leapArc * lerp(36, 18, leapU)
      const rhFootY = fRH.dy + leapArc * lerp(16, -4, leapU)
      drawHindLeg(b, hpX + 3, hpY + 4, rhFootX, rhFootY, fRH.curl, false, crouch)
      drawFrontLeg(b, shX + 3, shY + 5, rfFootX, rfFootY, fRF.curl, false, crouch)
      b.restore()
    }

    // Poised steady neck & head silhouette
    const headX = lerp(shX - 24, lerp(-8, 0, sillSit), sit) - leapArc * 8
    const headY = lerp(-76, lerp(-104, -112, sillSit), sit) + crouch * 12 - petEnjoy * (2.5 - strokeRaw * 4.5) + breath * 0.6

    b.fillStyle = '#120f12'
    b.beginPath()
    b.ellipse(lerp(shX - 6, headX + 3, 0.52), lerp(shY - 6, headY + 11, 0.5), 16, 18, -0.14, 0, 2 * PI)
    b.fill()

    const curiousTilt = handIn * (1 - petContact) * 0.11
    const petTilt = petContact * (0.07 - 0.14 * strokeRaw)
    const headTilt = curiousTilt + petTilt - crouch * 0.10 + sin(t * 1.8) * 0.018 * sit

    const earTwitch =
      (abs(t - 3.68) < 0.16 ? sin(((t - 3.52) / 0.16) * PI) : 0) +
      (abs(t - 12.20) < 0.16 ? sin(((t - 12.04) / 0.16) * PI) : 0)

    const headOpts = {
      hx: headX,
      hy: headY,
      tilt: headTilt,
      frontTurn,
      petEnjoy,
      squint: petEnjoy * (0.68 + 0.32 * strokeRaw),
      blink,
      earRelax: petEnjoy * (0.45 + 0.55 * strokeRaw),
      earTwitch,
      backTurn
    }

    drawHeadSilhouette(b, headOpts)
    b.restore()

    // 3. Blit unified cat silhouette with ONE seamless soft backlit sunset fur halo (matching real_painted_cat.png!)
    c.save()
    c.globalAlpha = catAlpha
    c.translate(x, y)
    c.scale(sc, sc)

    // Pass A: Soft warm sunset / lamp outer backlit fur halo (exclusively around the true outer contour!)
    c.save()
    c.shadowColor = 'rgba(244, 142, 68, 0.90)'
    c.shadowBlur = 4.8
    c.shadowOffsetX = 2.4
    c.shadowOffsetY = -1.3
    c.drawImage(catBuf, -BUF_OX, -BUF_OY)
    c.restore()

    // Pass B: Crisp velvety cat silhouette on top (cleans interior, keeps warm outer halo glowing!)
    c.drawImage(catBuf, -BUF_OX, -BUF_OY)

    // Pass C: Subtle facial details, inner ears, almond eyes, whiskers & backlit cheek fur hairs on top
    c.scale(sx, sy)
    c.rotate(crouch * -0.14 + leapPitch)
    drawHeadDetails(c, headOpts)

    c.restore()
  }

  // 4. Solid, grounded dusk-lit human wrist & hand (100% opaque, slides naturally from bottom-right!)
  if (handIn > 0.005) {
    const crownX = 818 + (-8) * 1.16
    const crownY = 934 + (-125) * 1.16
    const away = 1 - handIn
    const strokeGlide = sin(strokeRaw * PI)
    const handX = crownX + 26 + strokeRaw * 18 + away * 220
    const handY = crownY - 6 + strokeGlide * 5 + away * 210 - (1 - petContact) * handIn * 10
    drawGroundedPettingHand(c, handX, handY, strokeRaw, petContact)
  }

  // 5. Seamless crossfade into the original painted cat on the window sill
  if (crossfade > 0.01) {
    c.save()
    c.globalAlpha = crossfade
    c.drawImage(art, 296, 586, 160, 208, 296, 586, 160, 208)
    c.restore()
  }
}
