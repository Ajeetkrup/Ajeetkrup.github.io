import { scroll } from 'motion'

const hero = document.querySelector('.hero')
const terminal = hero.querySelector('.terminal')
const flight = hero.querySelector('.flight')
const intro = hero.querySelector('.intro')
const heading = document.querySelector('.section-heading')
const covers = [...document.querySelectorAll('.project .art')]
const jobs = [...document.querySelectorAll('.timeline li')]
const ridge = document.querySelector('.ridge')
const footer = document.querySelector('footer')
const printLayer = footer.querySelector('.print')
const chapters = [...document.querySelectorAll('.career-heading h2, .timeline h3, #about h2, .bio p, .bio .skills, footer h2, footer .contact-details')]
const clamp = n => Math.max(0, Math.min(1, n))
const subscriptions = []
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')

// Use the browser's scroll position, including anchor jumps and history navigation.
function track(target, offset, update) {
  let last
  subscriptions.push(scroll(progress => {
    if (progress === last) return
    last = progress
    update(progress)
  }, { target, offset }))
}

function bindScroll() {
  subscriptions.splice(0).forEach(stop => stop())
  for (const cover of covers) {
    cover.style.removeProperty('--zoom')
    cover.parentElement.style.removeProperty('translate')
    cover.parentElement.style.removeProperty('opacity')
  }
  if (reducedMotion.matches) {
    for (const el of [terminal, flight, intro, heading, printLayer, ridge, ...jobs, ...chapters]) el.removeAttribute('style')
    for (const job of jobs) job.classList.remove('pending')
    return
  }

  // Give the illustration a little depth as the introduction scrolls away.
  track(hero, ['start start', 'end start'], p => {
    terminal.style.scale = 1 + .055 * p
    terminal.style.translate = '0 ' + (9 * p) + '%'
    flight.style.translate = p * 64 + '% ' + -p * 65 + '%'
    flight.style.rotate = p * -12 + 'deg'
    intro.style.transform = 'translateY(' + (-p * 7) + '%)'
    intro.style.opacity = 1 - clamp((p - .25) * 1.4)
  })
  track(heading, ['start end', 'end 72%'], p => {
    heading.style.transform = 'translateY(' + (1 - p) * 38 + 'px)'
    heading.style.opacity = .45 + .55 * p
  })
  if (!document.querySelector('.cards.list')) {
    for (const [index, cover] of covers.entries()) {
      const tile = cover.parentElement
      track(tile, ['start end', 'start 53%'], p => {
        const rest = (1 - p) ** 2
        tile.style.translate = '0 ' + rest * (index % 2 ? 78 : 52) + 'px'
        tile.style.opacity = 1 - .7 * rest
        cover.style.setProperty('--zoom', 1 + .05 * rest)
      })
    }
  }
  track(document.querySelector('.timeline'), ['start 65%', 'end 70%'], p => {
    ridge.style.setProperty('--climb', p)
  })
  for (const job of jobs) {
    track(job, ['start 62%', 'end 62%'], p => {
      job.style.setProperty('--traced', p)
      job.classList.toggle('pending', p === 0)
    })
  }
  for (const chapter of chapters) {
    track(chapter, ['start end', 'start 78%'], p => {
      chapter.style.translate = '0 ' + 26 * (1 - p) ** 2 + 'px'
      chapter.style.opacity = .58 + .42 * p
    })
  }
  track(footer, ['start end', 'end end'], p => {
    printLayer.style.transform = 'translateY(' + 9 * (1 - p) + '%) scale(' + (1.05 - .05 * p) + ')'
  })
}

bindScroll()
reducedMotion.addEventListener('change', bindScroll)
document.addEventListener('layoutchange', bindScroll)

// Keep Three.js and the maps off the critical path. The portable file bundles
// the same module for local viewing without a server.
if (!navigator.connection?.saveData) {
  const nearby = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    nearby.disconnect()
    if (EMBED_GLOBE) {
      import('./orbit.js')
    } else {
      const script = document.createElement('script')
      script.src = './assets/orbit.js'
      document.head.append(script)
    }
  }, { rootMargin: '600px' })
  nearby.observe(document.querySelector('.space'))
}
