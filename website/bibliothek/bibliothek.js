const element = id => document.getElementById(id)
// Der Vorschlag wird auf dem Gerät vorbereitet. Allein GitHub nimmt ihn entgegen.
const vorschlag = element('vorschlag')
const verweis = document.querySelector('.vorschlagen')
const adresse = element('adresse')
const grund = element('grund')
if (typeof vorschlag.showModal === 'function') {
  verweis.addEventListener('click', ereignis => {
    if (ereignis.ctrlKey || ereignis.metaKey || ereignis.shiftKey || ereignis.altKey) return
    ereignis.preventDefault()
    vorschlag.showModal()
  })
}
vorschlag.querySelector('button').addEventListener('click', () => vorschlag.close())
vorschlag.addEventListener('click', ereignis => {
  if (ereignis.target !== vorschlag) return
  const rahmen = vorschlag.getBoundingClientRect()
  if (ereignis.clientX < rahmen.left || ereignis.clientX > rahmen.right ||
      ereignis.clientY < rahmen.top || ereignis.clientY > rahmen.bottom) vorschlag.close()
})

function vereinheitlichen(link) {
  const url = new URL(link)
  const host = url.hostname.replace(/^www\./, '')
  if (host === 'youtu.be') return 'youtube:' + url.pathname.slice(1)
  if (host === 'youtube.com' && url.searchParams.has('v')) return 'youtube:' + url.searchParams.get('v')
  if (host === 'x.com' || host === 'twitter.com') {
    const treffer = url.pathname.match(/^\/[^/]+\/status\/(\d+)\/?$/)
    if (treffer) return 'x:' + treffer[1]
  }
  for (const name of [...url.searchParams.keys()]) {
    if (/^(utm_|fbclid$|gclid$)/i.test(name)) url.searchParams.delete(name)
  }
  url.searchParams.sort()
  return host + url.pathname.replace(/\/$/, '') + url.search
}
const bekannt = new Set([...document.querySelectorAll('main a[href^="https:"]:not(.vorschlagen)')]
  .map(link => vereinheitlichen(link.href)))
for (const beitrag of document.querySelectorAll('article[data-fundstelle]')) {
  bekannt.add(vereinheitlichen(beitrag.dataset.fundstelle))
}
function pruefen() {
  let link
  try { link = new URL(adresse.value.trim()) } catch { /* Die Eingabe ist noch unvollständig. */ }
  const gueltig = link && ['https:', 'http:'].includes(link.protocol) && !link.username && !link.password
  adresse.setCustomValidity(!gueltig ? 'Bitte gib einen vollständigen Weblink ohne Zugangsdaten ein.' : '')
  grund.setCustomValidity(grund.value.trim() ? '' : 'Bitte beschreibe kurz, warum die Quelle passt.')
  element('doppelt').hidden = !gueltig || !bekannt.has(vereinheitlichen(link.href))
  return link
}
adresse.addEventListener('input', pruefen)
grund.addEventListener('input', pruefen)
vorschlag.querySelector('form').addEventListener('submit', ereignis => {
  ereignis.preventDefault()
  const link = pruefen()
  if (!ereignis.target.reportValidity()) return
  const ziel = new URL(verweis.href)
  ziel.searchParams.set('title', '[Bibliothek] ' + link.hostname.replace(/^www\./, ''))
  ziel.searchParams.set('body', '### Link zur Quelle\n\n' + link.href +
    '\n\n### Was erfahren wir dort?\n\n' + grund.value.trim())
  window.open(ziel.href, '_blank', 'noopener,noreferrer')
})
