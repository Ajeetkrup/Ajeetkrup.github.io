document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()

if (document.querySelector('.post')) {
  const progress = document.createElement('div')
  progress.className = 'reader-progress'
  document.querySelector('header').append(progress)
  function updateProgress() {
    const distance = document.documentElement.scrollHeight - innerHeight
    progress.style.transform = 'scaleX(' + Math.max(0, Math.min(1, scrollY / (distance || 1))) + ')'
  }
  addEventListener('scroll', updateProgress, { passive: true })
  addEventListener('resize', updateProgress)
  document.fonts.ready.then(updateProgress)

  // Let readers enlarge the charts on small screens without leaving the article.
  const dialog = document.createElement('dialog')
  dialog.className = 'figure-detail'
  dialog.setAttribute('aria-label', 'Enlarged diagram')
  const close = document.createElement('button')
  close.className = 'circle close'
  close.setAttribute('aria-label', 'Close diagram')
  close.textContent = '×'
  close.addEventListener('click', () => dialog.close())
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close()
  })
  document.body.append(dialog)
  for (const img of document.querySelectorAll('.prose img')) {
    const button = document.createElement('button')
    button.setAttribute('aria-haspopup', 'dialog')
    button.setAttribute('aria-label', 'Enlarge diagram. ' + img.alt)
    img.replaceWith(button)
    button.append(img)
    button.addEventListener('click', () => {
      dialog.replaceChildren(close, img.cloneNode())
      dialog.showModal()
      dialog.scrollTo(0, 0)
    })
  }
}
