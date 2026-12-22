import { pet, VISIT_DURATION } from './pet.js'
// Coordinates follow the original 1672 × 941 illustration. Both layers share
// the same object-fit and object-position, including the portrait crop.
export async function breeze(reduced) {
  const art = document.querySelector('.hero img.city')
  try { await art.decode() } catch { return }
  const layer = document.createElement('canvas')
  layer.width = art.naturalWidth
  layer.height = art.naturalHeight
  layer.className = 'city'
  layer.setAttribute('aria-hidden', 'true')
  const ctx = layer.getContext('2d')
  if (!ctx) return
  ctx.drawImage(art, 0, 0)
  art.after(layer)
  const { sin, cos, PI } = Math

  // The cloth hangs from the top. The lower leaves pivot from their pot.
  // Vary the displacement down each edge so folds lag behind each gust.
  function edge(right, t) {
    const end = right ? 502 : 708
    const width = right ? 246 : 248
    const x = right ? layer.width - width : 0
    for (let y = 0; y < end; y += 2) {
      const u = y / end
      const phase = t - y * .0024 - (right ? .8 : 0)
      const gust = 7*sin(phase*1.56) + 3*sin(phase*2.7) + 2*sin(phase*.68)
      const amplitude = Math.sin(PI*u)
      const shift = amplitude * (gust + 2*sin(y*.046 - 3*t))
      const anchor = right ? 50 : 206
      const pivot = x + anchor + shift
      // Pin the inner seam at the sky and the outer seam at the window.
      ctx.drawImage(art,x,y,anchor,2,x,y,pivot-x,2)
      ctx.drawImage(art,x+anchor,y,width-anchor,2,pivot,y,x+width-pivot,2)
    }
  }

  function coffee(t) {
    // Replace the printed plume with adjoining sill and wall texture.
    ctx.drawImage(art,284,735,53,82,284,735,53,82)
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(300,738)
    ctx.lineTo(308,738)
    ctx.lineTo(326,772)
    ctx.lineTo(336,787)
    ctx.lineTo(336,816)
    ctx.lineTo(306,816)
    ctx.lineTo(306,789)
    ctx.lineTo(295,769)
    ctx.closePath()
    ctx.clip()
    ctx.drawImage(art,443,735,53,82,284,735,53,82)
    ctx.restore()
    ctx.lineCap = 'round'
    for (let w = 0; w < 3; w++) {
      const phase = t*2.7 + w*2.1
      let x = 316 + w*6 + 2*sin(phase)
      for (let i = 1; i <= 42; i++) {
        const u = i/42
        const y = 818 - i*2
        const drift = u*(10*sin(t*1.4-u) - 14)
        const next = 316+w*6+drift+(2+6*u)*sin(phase-u*9)+3*u*cos(phase-u*14)
        ctx.beginPath()
        ctx.moveTo(x,y+2)
        ctx.lineTo(next,y)
        ctx.lineWidth = 1.7+u*6
        ctx.strokeStyle = 'rgba(255,241,230,' + (.13*(1-u)*(.7+.3*sin(phase-u*6))) + ')'
        ctx.stroke()
        x = next
      }
    }
  }

  function tail(t) {
    ctx.drawImage(art,379,695,75,91,379,695,75,91)
    // Continue the window ledge behind the lifted tip.
    ctx.drawImage(art,449,758,42,28,401,758,42,28)
    const curl = (.5-.5*cos(t*1.85))**2
    const lift = curl*(20+9*sin(t*.83)) + 2*(1-cos(t*3))
    const tip = 429-lift*.36
    ctx.lineCap = 'round'
    const stroke = (offset, color, width) => {
      ctx.beginPath()
      ctx.moveTo(offset < 0 ? 399 : 380,773+offset)
      ctx.bezierCurveTo(400,775+offset,tip-5,777-lift*.38+offset,tip,774-lift+offset)
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.stroke()
    }
    stroke(-1,'#dc824e',20.5)
    stroke(0,'#110e16',21)
    stroke(4,'#0e0c13',12)

    // Subtle periodic ear twitch on the resting painted cat so it stays gently alive.
    ctx.drawImage(art,355,595,62,46,355,595,62,46)
    const cycle = t % 5.4
    if (cycle > 1.8 && cycle < 2.12) {
      const tw = sin(((cycle - 1.8) / 0.32) * PI)
      ctx.save()
      ctx.translate(402, 624)
      ctx.rotate(tw * 0.14)
      ctx.beginPath()
      ctx.moveTo(-7, 2)
      ctx.quadraticCurveTo(-4, -14, 3, -22)
      ctx.quadraticCurveTo(8, -11, 8, 3)
      ctx.closePath()
      ctx.fillStyle = '#120f1a'
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(3, -22)
      ctx.quadraticCurveTo(8, -11, 8, 3)
      ctx.strokeStyle = '#e7955b'
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.restore()
    }
  }

  let elapsed = 0
  let settled = false
  let id, last = 0, visible = false
  function frame(now) {
    id = requestAnimationFrame(frame)
    const dt = last ? Math.min(50, now - last) / 1000 : 0.016
    last = now
    elapsed += dt
    const t = now / 1000
    if (elapsed < VISIT_DURATION) {
      // Restore lower illustration region cleanly before redrawing desk animation at full 60fps.
      ctx.drawImage(art, 0, 480, layer.width, layer.height - 480, 0, 480, layer.width, layer.height - 480)
      edge(false, t)
      edge(true, t)
      coffee(t)
      pet(ctx, art, elapsed)
    } else {
      if (!settled) {
        ctx.drawImage(art, 0, 480, layer.width, layer.height - 480, 0, 480, layer.width, layer.height - 480)
        settled = true
      }
      edge(false, t)
      edge(true, t)
      coffee(t)
      tail(elapsed - VISIT_DURATION)
    }
  }
  function sync() {
    cancelAnimationFrame(id)
    last = 0
    layer.hidden = reduced.matches
    if (visible && !document.hidden && !reduced.matches) id = requestAnimationFrame(frame)
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  }).observe(art)
  reduced.addEventListener('change', sync)
  document.addEventListener('visibilitychange', sync)
  sync()
}
