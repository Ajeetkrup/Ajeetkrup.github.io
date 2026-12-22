export function readingFlow(reduced) {
  const mast = document.querySelector('.mast')
  const links = [...mast.querySelectorAll('nav a')]
  const sections = links.map(link => document.getElementById(link.hash.slice(1)))
  const timeline = document.querySelector('.timeline')
  const jobs = [...timeline.children]
  const sky = document.querySelector('.constellation')
  const clamp = value => Math.min(1, Math.max(0, value))
  let pending = false
  let active

  function draw() {
    pending = false
    const marker = innerHeight * .32
    const atEnd = document.documentElement.scrollHeight - innerHeight - scrollY < 3
    const tops = sections.map(section => section.getBoundingClientRect().top)
    const next = atEnd ? sections.length - 1 : tops.reduce((last, y, i) => y <= marker ? i : last, -1)
    const compact = scrollY > 54
    const bounds = timeline.getBoundingClientRect()
    const progress = clamp((innerHeight * .58 - bounds.top) / bounds.height)
    const stops = jobs.map(job => job.getBoundingClientRect().top)
    const current = stops.reduce((last, y, i) => y <= innerHeight * .58 ? i : last, -1)

    if (active !== next) {
      active = next
      links.forEach((link, i) => {
        if (active === i) link.setAttribute('aria-current', 'location')
        else link.removeAttribute('aria-current')
      })
    }
    mast.classList.toggle('compact', compact)
    timeline.style.setProperty('--read', reduced.matches ? 1 : progress)
    sky.style.setProperty('--read', reduced.matches ? 1 : progress)
    jobs.forEach((job, i) => job.classList.toggle('reading', !reduced.matches && i === current))
  }

  function schedule() {
    if (pending) return
    pending = true
    requestAnimationFrame(draw)
  }
  const observer = new ResizeObserver(schedule)
  sections.forEach(section => observer.observe(section))
  window.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', schedule)
  reduced.addEventListener('change', schedule)
  draw()
}
