import { animate } from 'motion/mini'
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const ease = [.2, .75, .25, 1]

function bindChoices(container, update) {
  const buttons = [...container.querySelectorAll('.choose button')]
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') === 'true') return
      buttons.forEach(el => el.setAttribute('aria-pressed', String(el === button)))
      update(index)
      if (reduced.matches) return
      const score = container.querySelector('output')
      if (score) {
        animate(score, { opacity: [.2, 1], transform: ['perspective(360px) rotateX(-65deg)', 'perspective(360px) rotateX(0)'] }, { duration: .45, ease })
      }
      if (container.matches('.routing')) {
        const route = container.querySelectorAll('.routes > path')[index]
        animate(route, { strokeDashoffset: [1, 0] }, { duration: .46, ease })
        animate(container.querySelector('.prompt'), { opacity: [0,1] }, { duration: .24 })
        animate(container.querySelector('.answer'), { opacity: [0,1], transform: ['translateY(-6px)','none'] }, { duration: .3, delay: .16, ease })
      }
    })
  })
}

function airlockExample() {
  const panel = document.querySelector('.airlock')
  const examples = [
    ['Clinical trial records', '“Summarize this patient’s notes.”', 'Details masked', 'A temporary code replaces the patient’s name.'],
    ['Bank transfers', '“Send $50,000 to the supplier.”', 'Needs review', 'A reviewer must approve this large transfer.'],
    ['Database queries', '“Delete the customer table.”', 'Blocked', 'The reporting tool has read-only access.'],
    ['Incident response', '“Count outages by service.”', 'Allowed', 'The agent can count incidents without sharing private logs.']
  ]
  function checkAction(index) {
    const [scenario, request, decision, reason] = examples[index]
    panel.querySelector('.scenario').textContent = scenario
    panel.querySelector('.prompt').textContent = request
    panel.querySelector('.stamp').textContent = decision
    panel.querySelector('.reason').textContent = reason
    panel.dataset.decision = decision
  }
  checkAction(0)
  bindChoices(panel, checkAction)
}

function screeningExample() {
  const panel = document.querySelector('.screening')
  const records = panel.querySelector('.records')
  // Rows from the default Cohort Lens comparison, grouped by original decision.
  const groups = [
    ['match', { match: 12, review: 11, exclude: 13 }],
    ['exclude', { match: 6, review: 6, exclude: 12 }]
  ]
  const patients = []
  for (const [before, outcomes] of groups) {
    for (const [after, count] of Object.entries(outcomes)) {
      for (let i = 0; i < count; i++) {
        const icon = document.createElement('i')
        records.append(icon)
        patients.push({ icon, before, after })
      }
    }
  }
  function screen(withNotes) {
    const totals = { match: 0, review: 0, exclude: 0 }
    for (const { icon, before, after } of patients) {
      const decision = withNotes ? after : before
      icon.className = decision
      totals[decision]++
    }
    for (const [decision, total] of Object.entries(totals)) {
      panel.querySelector('.decisions .' + decision + ' strong').textContent = total
    }
  }
  screen(true)
  bindChoices(panel, screen)
}

function projects({revealNotes = true} = {}) {
  airlockExample()
  screeningExample()
  const citation = document.querySelector('.citation')
  const verdict = citation.querySelector('.verdict')
  const fullVerdict = verdict.textContent
  bindChoices(citation, index => {
    citation.querySelector('mark').hidden = index === 1
    verdict.textContent = index ? 'It sounds that way. The quote drops the Sunday restriction.' : fullVerdict
  })

  const meter = document.querySelector('.context')
  const tokens = meter.querySelector('.tokens')
  // 352 dots at 20 tokens per dot, with 97 remaining after pruning.
  for (let index = 0; index < 352; index++) {
    const dot = document.createElement('i')
    dot.style.setProperty('--delay', ((index % 32) + Math.floor(index / 32)) * 8 + 'ms')
    tokens.append(dot)
  }
  tokens.classList.add('pruned')
  bindChoices(meter, index => {
    tokens.classList.toggle('pruned', index === 1)
    meter.querySelector('output').textContent = index ? '1,940 tokens' : '7,040 tokens'
    meter.querySelector('.token-count span').textContent = index ? '72.4% smaller' : 'Before pruning'
  })

  const router = document.querySelector('.routing')
  const examples = [
    ['“When is my next meeting?”', 'Check the calendar for the next event.'],
    ['“Send Maya the meeting details.”', 'Ask whether to email Maya or send a calendar invite.'],
    ['“What’s the weather in Noida?”', 'Skip the call. Neither tool has a weather forecast.']
  ]
  function route(index) {
    router.dataset.route = index
    const [query, decision] = examples[index]
    router.querySelector('.prompt').textContent = query
    router.querySelector('.answer').textContent = decision
  }
  route(0)
  bindChoices(router, route)
  const clauses = document.querySelector('.clauses')
  bindChoices(clauses, index => { clauses.querySelector('.amendment').hidden = !index })
  document.querySelectorAll('.experiment').forEach(el => { el.hidden = false })

  function revealLinkedProject() {
    const section = document.getElementById(location.hash.slice(1))
    if (section?.matches('.project')) section.querySelector('.notes').open = true
  }
  if (revealNotes) {
    revealLinkedProject()
    window.addEventListener('hashchange', revealLinkedProject)
  }
}

function contact() {
  const copy = document.querySelector('.copy')
  const link = document.querySelector('.email')
  const status = document.querySelector('.status')
  let reset
  copy.hidden = false
  copy.addEventListener('click', async () => {
    clearTimeout(reset)
    try {
      await navigator.clipboard.writeText(link.textContent)
      copy.querySelector('use').setAttribute('href', '#check')
      status.textContent = 'Email address copied'
    } catch {
      const range = document.createRange()
      range.selectNodeContents(link)
      const selection = getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      status.textContent = 'Email selected. Use Copy on your device.'
    }
    reset = setTimeout(() => {
      status.textContent = ''
      copy.querySelector('use').setAttribute('href', '#copy')
    }, 3500)
  })
}

const localTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit'
})
function updateTime() {
  const now = new Date()
  document.querySelectorAll('.location time').forEach(time => {
    time.dateTime = now.toISOString()
    time.textContent = localTime.format(now) + ' IST'
  })
  document.querySelector('.year').textContent = now.getFullYear()
}

export { bindChoices, contact, projects, updateTime }
