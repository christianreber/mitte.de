const menue = document.querySelector('nav')
const schalter = document.querySelector('button.mobil')

function umschalten(offen) {
  menue.classList.toggle('offen', offen)
  schalter.setAttribute('aria-expanded', offen)
  schalter.setAttribute('aria-label', offen ? 'Menü schließen' : 'Menü öffnen')
  if (offen) menue.querySelector('a').focus({preventScroll: true})
}

schalter.addEventListener('click', () => umschalten(!menue.classList.contains('offen')))
document.addEventListener('focusin', ereignis => {
  if (menue.classList.contains('offen') && !menue.contains(ereignis.target) && ereignis.target !== schalter) {
    umschalten(false)
  }
})
matchMedia('(max-width: 760px)').addEventListener('change', () => umschalten(false))
document.addEventListener('click', ereignis => {
  if (menue.classList.contains('offen') && !schalter.contains(ereignis.target)) umschalten(false)
})
document.addEventListener('keydown', ereignis => {
  if (ereignis.key === 'Escape' && menue.classList.contains('offen')) {
    umschalten(false)
    schalter.focus()
  }
})
