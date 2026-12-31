// Keep the links usable when scripts are disabled or opened in another tab.
const projects = Array.from(document.querySelectorAll('.project'))
const dialog = document.querySelector('dialog')
const panel = dialog.querySelector('.panel')
const closeButton = dialog.querySelector('.close')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const gallery = document.querySelector('#gallery')
const views = document.querySelector('.views')
const clocks = document.querySelectorAll('time')
const localTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit'
})

function updateTime() {
  const time = localTime.format(new Date())
  for (const clock of clocks) {
    clock.dateTime = time
    clock.textContent = time + ' IST'
    clock.hidden = false
  }
}
updateTime()
setInterval(updateTime, 15000)

const finishes = document.querySelector('.finishes')
const swatches = [...finishes.querySelectorAll('button')]
const root = document.documentElement

function paint(finish) {
  root.dataset.finish = finish
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--paper').trim()
  for (const button of swatches) button.setAttribute('aria-pressed', String(button.dataset.finish === finish))
}

paint(root.dataset.finish || 'paper')
finishes.hidden = false
for (const button of swatches) {
  button.addEventListener('click', () => {
    const finish = button.dataset.finish
    if (finish === root.dataset.finish) return
    const change = () => {
      paint(finish)
      try { localStorage.setItem('portfolio-finish', finish) } catch {}
    }
    if (motion.matches || !document.startViewTransition) change()
    else document.startViewTransition(change)
  })
}

// Keep section links usable as ordinary anchors, including without scripts.
const header = document.querySelector('header')
const navLinks = [...header.querySelectorAll('nav a[href^="#"]:not([href="#blog"])')]
const sections = navLinks.map(link => document.querySelector(link.hash))
const offlineBlogLink = header.querySelector('[href="#blog"]')
let active
function updateNavigation() {
  const reading = offlineBlogLink && document.querySelector('.writing:target')
  if (reading) offlineBlogLink.setAttribute('aria-current', 'page')
  else offlineBlogLink?.removeAttribute('aria-current')
  let current = reading ? -1 : sections.length - 1
  while (current >= 0 && sections[current].getBoundingClientRect().top > innerHeight * .32) current--
  header.classList.toggle('pinned', scrollY > 48)
  if (active === current) return
  navLinks[active]?.removeAttribute('aria-current')
  navLinks[current]?.setAttribute('aria-current', 'location')
  active = current
}
addEventListener('scroll', updateNavigation, { passive: true })
addEventListener('resize', updateNavigation)
addEventListener('hashchange', updateNavigation)
updateNavigation()

function reveal(element, from, delay = 0) {
  if (motion.matches) return
  element.getAnimations().forEach(animation => animation.cancel())
  element.animate([{ opacity: .2, transform: from }, { opacity: 1, transform: 'none' }],
    { duration: 290, delay, fill: 'backwards', easing: 'cubic-bezier(.22, 1, .36, 1)' })
}

views.hidden = false
// Match titles across layouts, even when the illustrated covers disappear.
let layoutTransition
views.addEventListener('click', event => {
  const button = event.target.closest('button')
  if (!button || button.getAttribute('aria-pressed') === 'true') return
  for (const option of views.querySelectorAll('button')) {
    option.setAttribute('aria-pressed', String(option === button))
  }
  const compact = button.dataset.view === 'list'
  const update = () => {
    gallery.classList.toggle('list', compact)
    document.dispatchEvent(new Event('layoutchange'))
  }
  if (document.startViewTransition && !motion.matches) {
    layoutTransition?.skipTransition()
    const titles = projects.map(project => project.querySelector('h3'))
    titles.forEach((title, index) => { title.style.viewTransitionName = 'project-title-' + index })
    const transition = layoutTransition = document.startViewTransition(update)
    transition.finished.finally(() => {
      if (layoutTransition !== transition) return
      layoutTransition = null
      for (const title of titles) title.style.removeProperty('view-transition-name')
    })
    return
  }
  update()
  projects.forEach((project, index) => {
    reveal(project, compact ? 'translateX(-20px)' : 'translateY(24px)', index * 32)
  })
})

// Don't replay the entrance when the system motion preference changes.
motion.addEventListener('change', () => document.documentElement.classList.add('settled'), { once: true })

function bindPanel(link, render) {
  if (!dialog.showModal) return
  link.setAttribute('aria-haspopup', 'dialog')
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    render()
  })
}

function showPanel(contents, direction = 1, shared = false) {
  panel.replaceChildren(contents)
  const heading = panel.querySelector('h2')
  heading.id = 'panel-title'
  if (!dialog.open) {
    dialog.classList.toggle('shared', shared)
    dialog.showModal()
  } else {
    reveal(panel.querySelector('.project-intro'), 'translateX(' + direction * 32 + 'px)')
    reveal(panel.querySelector('.story'), 'translateX(' + direction * 18 + 'px)', 45)
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
  }
  dialog.scrollTop = 0
}

function showProject(index, direction, shared) {
  const project = projects[index]
  const link = project.querySelector('a')
  const heading = document.createElement('h2')
  heading.textContent = link.textContent
  const info = project.querySelector('template').content.cloneNode(true)
  const actions = document.createElement('div')
  actions.className = 'project-links'
  const repo = document.createElement('a')
  repo.className = 'primary'
  repo.href = link.href
  repo.target = '_blank'
  repo.rel = 'noopener'
  const arrow = link.querySelector('svg').cloneNode(true)
  arrow.querySelector('use').setAttribute('href', '#ne')
  repo.append('View on GitHub', arrow)
  actions.append(repo)
  const demo = info.querySelector('a')
  if (demo) actions.append(demo)
  const content = document.getElementById('project-panel').content.cloneNode(true)
  const cover = project.querySelector('.art').cloneNode()
  cover.removeAttribute('style')
  cover.classList.replace('art', 'cover')
  content.querySelector('.project-intro').append(cover, project.querySelector('small').cloneNode(true), heading)
  content.querySelector('.story').prepend(project.querySelector('p').cloneNode(true), info, actions)
  content.querySelector('.position').textContent = (index + 1) + ' / ' + projects.length
  for (const [selector, step] of [['.prev-project', -1], ['.next-project', 1]]) {
    content.querySelector(selector).addEventListener('click', () =>
      showProject((index + step + projects.length) % projects.length, step))
  }
  showPanel(content, direction, shared)
}

projects.forEach((project, index) => {
  bindPanel(project.querySelector('a'), () => {
    if (!document.startViewTransition || motion.matches || gallery.classList.contains('list')) {
      showProject(index)
      return
    }
    // Transfer just the selected artwork into its story. The rest of the
    // page stays in place, including scroll position and keyboard focus.
    const art = project.querySelector('.art')
    art.style.viewTransitionName = 'project-image'
    const transition = document.startViewTransition(() => {
      art.style.removeProperty('view-transition-name')
      showProject(index, 1, true)
      panel.querySelector('.cover').style.viewTransitionName = 'project-image'
    })
    transition.finished.finally(() => {
      art.style.removeProperty('view-transition-name')
      panel.querySelector('.cover')?.style.removeProperty('view-transition-name')
    })
  })
})

document.querySelectorAll('[data-panel]').forEach(link => {
  bindPanel(link, () => {
    const name = link.dataset.panel
    const details = document.getElementById(name + '-panel').content.cloneNode(true)
    if (name === 'contact') details.append(document.querySelector('footer .contact-details').cloneNode(true))
    // Chrome opens local file links in its PDF viewer even with a download attribute.
    const pdf = details.querySelector('a[download]')
    if (pdf?.protocol === 'file:') {
      pdf.removeAttribute('download')
      pdf.target = '_blank'
      pdf.rel = 'noopener'
      pdf.firstChild.textContent = 'View Resume '
      pdf.querySelector('use').setAttribute('href', '#ne')
    }
    showPanel(details)
  })
})

closeButton.addEventListener('click', () => dialog.close())
dialog.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.repeat) return
  if (event.key === 'ArrowLeft') panel.querySelector('.prev-project')?.click()
  if (event.key === 'ArrowRight') panel.querySelector('.next-project')?.click()
})
dialog.addEventListener('click', event => {
  if (event.target !== dialog) return
  const bounds = dialog.getBoundingClientRect()
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close()
})

document.querySelector('.copy').hidden = false
document.addEventListener('click', async event => {
  const copy = event.target.closest('.copy')
  if (!copy) return
  const email = copy.parentElement.querySelector('.email')
  const icon = copy.querySelector('use')
  const status = copy.nextElementSibling
  try {
    await navigator.clipboard.writeText(email.textContent.trim())
    icon.setAttribute('href', '#check')
    status.textContent = 'Copied'
  } catch {
    const selection = window.getSelection()
    selection.selectAllChildren(email)
    status.textContent = 'Email selected. Copy it to your clipboard.'
  }
  clearTimeout(copy.resetTimer)
  copy.resetTimer = setTimeout(() => {
    icon.setAttribute('href', '#copy')
    status.textContent = ''
  }, 2600)
})
