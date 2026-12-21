// Erst die bewusste Auswahl des Films lädt den externen Player.
const kino = document.querySelector('#kino')
const filmstart = document.querySelector('.filmstart')
if (typeof kino.showModal === 'function') {
  filmstart.setAttribute('aria-haspopup', 'dialog')
  filmstart.addEventListener('click', ereignis => {
    if (ereignis.defaultPrevented || ereignis.ctrlKey || ereignis.metaKey || ereignis.shiftKey || ereignis.altKey) return
    ereignis.preventDefault()
    const player = document.createElement('iframe')
    player.title = document.querySelector('#filmtitel').textContent
    player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
    player.allowFullscreen = true
    player.referrerPolicy = 'strict-origin-when-cross-origin'
    const filmId = new URL(filmstart.href).searchParams.get('v')
    player.src = 'https://www.youtube-nocookie.com/embed/' + filmId + '?autoplay=1&playsinline=1&rel=0&hl=de'
    kino.querySelector('.leinwand').replaceChildren(player)
    kino.showModal()
  })
  kino.querySelector('button').addEventListener('click', () => kino.close())
  kino.addEventListener('click', ereignis => {
    if (ereignis.target === kino) kino.close()
  })
  kino.addEventListener('close', () => {
    kino.querySelector('.leinwand').replaceChildren()
    filmstart.focus({preventScroll: true})
  })
}
