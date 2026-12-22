import { breeze } from './breeze.js'
import { bindChoices, contact, projects, updateTime } from './examples.js'
import { sculpture } from './sculpture.js'
import { readingFlow } from './scroll.js'
import { ambience } from './sound.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')

function notebook() {
  const book = document.querySelector('.notebook')
  const links = [...book.querySelectorAll('.tabs a')]
  const articles = links.map(link => document.getElementById(link.hash.slice(1)))
  const pager = book.querySelector('.page-turn')
  const counter = pager.querySelector('[role="status"]')
  let current = -1

  function select(index) {
    if (index === current) return
    current = index
    for (const [i, link] of links.entries()) {
      articles[i].hidden = i !== index
      if (i === index) link.setAttribute('aria-current', 'true')
      else link.removeAttribute('aria-current')
    }
    counter.textContent = (index + 1) + ' / ' + links.length
  }

  function navigate(index, focus) {
    const link = links[index]
    if (location.hash !== link.hash) history.pushState(null, '', link.hash)
    select(index)
    if (focus) link.focus({ preventScroll: true })
    // Keep the selector in place during comparisons. Return to it from the pager.
    if (book.getBoundingClientRect().top < (matchMedia('(max-width:760px)').matches ? 10 : 84)) {
      book.scrollIntoView({ block: 'start' })
    }
  }

  function followLocation() {
    const index = links.findIndex(link => link.hash === location.hash)
    if (index !== -1) {
      select(index)
      book.scrollIntoView({ block: 'start', behavior: 'instant' })
    } else if (location.hash === '#projects' || !location.hash) {
      select(0)
    }
  }

  const wrap = index => (index + links.length) % links.length
  links.forEach((link, index) => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return
      event.preventDefault()
      navigate(index, false)
    })
    link.addEventListener('keydown', event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      const keys = { ArrowRight: wrap(index + 1), ArrowLeft: wrap(index - 1), Home: 0, End: links.length - 1 }
      if (!Object.hasOwn(keys, event.key)) return
      event.preventDefault()
      navigate(keys[event.key], true)
    })
  })
  for (const button of pager.querySelectorAll('button')) {
    button.addEventListener('click', () => navigate(wrap(current + Number(button.dataset.step)), true))
  }
  pager.hidden = false
  select(0)
  followLocation()
  window.addEventListener('hashchange', followLocation)
}

const skyline = document.querySelector('.hero .city').cloneNode()
skyline.removeAttribute('fetchpriority')
document.querySelector('.contact').prepend(skyline)
updateTime()
setInterval(updateTime, 15000)
contact()
projects({ revealNotes: false })
notebook()
readingFlow(reduced)
ambience()
sculpture(reduced, bindChoices)

breeze(reduced)
