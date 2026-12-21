const fenster = document.querySelector('#statistik')
const hinweis = fenster.querySelector('.hilfe')
const inhalt = fenster.querySelector('section')
const zahl = wert => wert.toLocaleString('de-DE')

function anzeigen(bericht) {
  const tage = Object.entries(bericht.tage).sort(([a], [b]) => b.localeCompare(a))
  const tabelle = fenster.querySelector('tbody')
  tabelle.replaceChildren()
  const werte = tage.map(([datum, tag]) => {
    const start = tag.startseite ?? 0
    const bibliothek = tag.bibliothek ?? 0
    const weitere = (tag.impressum ?? 0) + (tag.datenschutz ?? 0) + (tag.statistik ?? 0)
    return {datum, start, bibliothek, weitere, gesamt: start + bibliothek + weitere}
  })
  const maximum = Math.max(1, ...werte.map(tag => tag.gesamt))
  for (const {datum, start, bibliothek, weitere, gesamt} of werte) {
    const zeile = tabelle.insertRow()
    const kopf = document.createElement('th')
    kopf.scope = 'row'
    kopf.textContent = new Date(datum).toLocaleDateString('de-DE', {day:'2-digit', month:'2-digit', timeZone:'UTC'})
    zeile.append(kopf)
    const balken = document.createElement('div')
    balken.style.width = 100 * gesamt / maximum + '%'
    balken.className = 'balken'
    zeile.insertCell().append(balken)
    for (const wert of [start, bibliothek, weitere, gesamt]) zeile.insertCell().textContent = zahl(wert)
  }
  fenster.querySelector('strong').textContent = zahl(werte.reduce((summe, tag) => summe + tag.gesamt, 0))
  fenster.querySelector('time').textContent = new Date(bericht.stand).toLocaleString('de-DE',
    {dateStyle:'medium', timeStyle:'short', timeZone:'UTC'}) + ' UTC'
  fenster.querySelector('table').hidden = !tage.length
  inhalt.hidden = false
}

async function oeffnen() {
  fenster.showModal()
  inhalt.hidden = true
  hinweis.textContent = 'Tageswerte werden geladen …'
  try {
    const antwort = await fetch('/redaktion/statistik')
    if (!antwort.ok) throw new Error()
    const {bericht, modus} = await antwort.json()
    if (bericht) anzeigen(bericht)
    if (modus === 'fehler') hinweis.textContent = 'Cloudflare konnte die Daten gerade nicht aktualisieren.'
    if (modus === 'automatisch') hinweis.textContent = 'Beim Öffnen werden die Zahlen höchstens alle zehn Minuten aktualisiert.'
    if (modus === 'import') hinweis.textContent = (bericht ? 'Lokaler Stand. ' : 'Noch keine Daten. ') +
      'Für aktuelle Zahlen sag im Chat „Aktualisiere die Statistik“.'
  } catch {
    hinweis.textContent = 'Die Statistik ist gerade nicht erreichbar.'
  }
}

document.querySelector('#auswertung').onclick = oeffnen
fenster.querySelector('button').onclick = () => fenster.close()
if (location.hash === '#statistik') oeffnen()
