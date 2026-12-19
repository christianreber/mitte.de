const menue = document.querySelector('nav')
const schalter = document.querySelector('button.mobil')
const bewegungReduziert = matchMedia('(prefers-reduced-motion: reduce)')

function umschalten(offen) {
  menue.classList.toggle('offen', offen)
  schalter.setAttribute('aria-expanded', offen)
  schalter.setAttribute('aria-label', offen ? 'Menü schließen' : 'Menü öffnen')
}

schalter.addEventListener('click', () => umschalten(!menue.classList.contains('offen')))
document.addEventListener('click', ereignis => {
  if (menue.classList.contains('offen') && !schalter.contains(ereignis.target)) umschalten(false)
})
document.addEventListener('keydown', ereignis => {
  if (ereignis.key === 'Escape' && menue.classList.contains('offen')) {
    umschalten(false)
    schalter.focus()
  }
})
const abschnitte = document.querySelectorAll('main section')
const verweise = menue.querySelectorAll('a[href^="#"]')
function hervorheben() {
  const aktiv = Array.from(abschnitte).findLast(teil => teil.getBoundingClientRect().top <= innerHeight / 3)
  for (const link of verweise) {
    if (aktiv && link.hash === '#' + aktiv.id) {
      if (!link.hasAttribute('aria-current')) link.setAttribute('aria-current','location')
    } else link.removeAttribute('aria-current')
  }
}
addEventListener('scroll', hervorheben, {passive: true})
hervorheben()

// Die Wortwand reagiert nur, solange sie im sichtbaren Bereich liegt.
const wand = document.querySelector('.wortwand')
const zeilen = wand.querySelectorAll('.zeilen > div:not(.mitte)')
const richtungen = [1, -.8, .5, -.5, .8, -1]
for (const zeile of zeilen) {
  zeile.textContent = Array(11).fill(zeile.textContent).join(' ')
}

let zeiger = 0
function verschieben() {
  const { top, height } = wand.getBoundingClientRect()
  if (top > innerHeight || top + height < 0) return
  const weg = bewegungReduziert.matches ? 0 : (innerHeight / 2 - top - height / 2) * .14 + zeiger
  zeilen.forEach((zeile, i) => {
    zeile.style.transform = 'translateX(' + weg * richtungen[i] + 'px)'
  })
}
wand.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return
  zeiger = (e.clientX - innerWidth / 2) * .056
  verschieben()
})
wand.addEventListener('pointerleave', () => {
  zeiger = 0
  verschieben()
})
addEventListener('scroll', verschieben, {passive: true})
addEventListener('resize', verschieben)
bewegungReduziert.addEventListener('change', verschieben)
verschieben()
