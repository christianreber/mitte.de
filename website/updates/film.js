// Erst die Auswahl eines Films stellt eine Verbindung zu YouTube her.
// Bei lokal geöffneten Dateien führt der Link direkt zum Video.
const kino = document.querySelector('#kino')
if (location.protocol !== 'file:' && typeof kino.showModal === 'function') {
  for (const film of document.querySelectorAll('.film')) {
    film.setAttribute('aria-haspopup','dialog')
    film.addEventListener('click', e=>{
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.defaultPrevented) return
      e.preventDefault()
      const player = document.createElement('iframe')
      const id = new URL(film.href).searchParams.get('v')
      player.title = film.dataset.titel
      player.src = 'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id)+'?autoplay=1&playsinline=1&rel=0&hl=de'
      player.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
      player.allowFullscreen = true
      player.referrerPolicy = 'strict-origin-when-cross-origin'
      kino.querySelector('a').href = film.href
      kino.querySelector('.leinwand').replaceChildren(player)
      kino.showModal()
    })
  }
  kino.querySelector('button').addEventListener('click',()=>kino.close())
  kino.addEventListener('click',e=>{ if(e.target === kino) kino.close() })
  kino.addEventListener('close',()=>kino.querySelector('.leinwand').replaceChildren())
}
