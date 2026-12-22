// A quiet sustained chord. No context is created until the visitor opts in.
function chord(ctx) {
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)
  for (const [i, frequency] of [146.83, 220, 277.18, 329.63, 440.41].entries()) {
    const voice = ctx.createOscillator()
    const level = ctx.createGain()
    voice.frequency.value = frequency
    level.gain.value = .32
    const swell = ctx.createOscillator()
    const depth = ctx.createGain()
    swell.frequency.value = .045 + i * .017
    depth.gain.value = .29
    swell.connect(depth).connect(level.gain)
    voice.connect(level).connect(master)
    voice.start()
    swell.start()
  }
  return master.gain
}

export function ambience() {
  if (!window.AudioContext) return
  const button = document.querySelector('.sound')
  const label = button.querySelector('span')
  let context, volume, pauseTimer
  let enabled = false

  function setLabel(on) {
    enabled = on
    button.setAttribute('aria-pressed', String(on))
    label.textContent = on ? 'Sound on' : 'Sound off'
    button.title = on ? 'Mute ambient sound' : 'Play ambient sound'
  }

  function stop(immediate) {
    setLabel(false)
    clearTimeout(pauseTimer)
    if (!context) return
    volume.cancelScheduledValues(context.currentTime)
    volume.setTargetAtTime(0, context.currentTime, .024)
    if (immediate) context.suspend()
    else pauseTimer = setTimeout(() => context.suspend(), 180)
  }

  button.addEventListener('click', async () => {
    if (enabled) return stop(false)
    try {
      if (!context) {
        context = new AudioContext()
        volume = chord(context)
      }
      clearTimeout(pauseTimer)
      setLabel(true)
      await context.resume()
      if (!enabled || document.hidden) return stop(true)
      volume.cancelScheduledValues(context.currentTime)
      volume.setTargetAtTime(.055, context.currentTime, .4)
    } catch {
      setLabel(false)
      button.disabled = true
      label.textContent = 'Sound unavailable'
      button.title = label.textContent
    }
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && context) stop(true)
  })
  window.addEventListener('pagehide', () => stop(true))
  setLabel(false)
  button.hidden = false
}
