// Wir zählen nur erfolgreich ausgelieferte Seiten, keine einzelnen Personen.
const seiten = new Map([
  ['/', 'startseite'], ['/bibliothek/', 'bibliothek'],
  ['/datenschutz/', 'weitere'], ['/impressum/', 'weitere'], ['/statistik/', 'weitere']
])
const monatsnamen = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.']
const zahl = wert => wert.toLocaleString('de-DE')
const datum = zeit => zeit.toISOString().slice(0, 10)
const eintragen = `INSERT INTO tageswerte (tag, startseite, bibliothek, weitere)
  VALUES (?, ?, ?, ?)
  ON CONFLICT(tag) DO UPDATE SET
    startseite = startseite + excluded.startseite,
    bibliothek = bibliothek + excluded.bibliothek,
    weitere = weitere + excluded.weitere`

async function zaehlen(db, tag, seite) {
  try {
    await db.prepare(eintragen).bind(tag, Number(seite === 'startseite'),
      Number(seite === 'bibliothek'), Number(seite === 'weitere')).run()
  } catch {
    console.error({meldung: 'Tageszähler konnte nicht erhöht werden.'})
  }
}

async function lesen(db, jetzt) {
  const heute = datum(jetzt)
  const beginn = datum(new Date(jetzt.getTime() - 6 * 86400000))
  const {results} = await db.prepare(
    'SELECT tag, startseite, bibliothek, weitere FROM tageswerte WHERE tag BETWEEN ? AND ? ORDER BY tag'
  ).bind(beginn, heute).all()
  const tage = results.map(({tag, startseite, bibliothek, weitere}) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tag) ||
        ![startseite, bibliothek, weitere].every(n => Number.isSafeInteger(n) && n >= 0)) {
      throw new Error('Ungültiger Tageswert')
    }
    const kurz = Number(tag.slice(8)) + '. ' + monatsnamen[Number(tag.slice(5, 7)) - 1]
    return {tag, kurz, offen: tag === heute, startseite, bibliothek, weitere, gesamt: startseite + bibliothek + weitere}
  })
  return {tage, stand: jetzt.toISOString().slice(0, 16) + '+00:00'}
}

function tabelle({tage, stand}) {
  const kopf = 'datum_utc,startseite,bibliothek,weitere,gesamt,vorlaeufig,stand_utc'
  const zeilen = tage.map(t => [t.tag, t.startseite, t.bibliothek, t.weitere, t.gesamt, t.offen ? 'ja' : 'nein', stand].join(','))
  return new Response([kopf, ...zeilen, ''].join('\n'), {headers: {'Content-Type': 'text/csv; charset=utf-8'}})
}

// Auch ohne JavaScript zeigt der erste Seitenaufruf den aktuellen Stand.
function anzeigen(datei, {tage, stand}) {
  const maximum = Math.max(1, ...tage.map(t => t.gesamt))
  const summe = tage.reduce((s, t) => s + t.gesamt, 0)
  const zeit = t => `<time datetime="${t.tag}">${t.kurz}${t.offen ? '*' : ''}</time>`
  const balken = tage.map(t => `<div>${zeit(t)}<meter min="0" max="${maximum}" value="${t.gesamt}"></meter><strong>${zahl(t.gesamt)}</strong></div>`)
  const zeilen = tage.map(t => {
    const zellen = [t.startseite, t.bibliothek, t.weitere, t.gesamt].map(n => `<td>${zahl(n)}</td>`).join('')
    return `<tr><th scope="row">${zeit(t)}</th>${zellen}</tr>`
  })
  const heute = tage.find(t => t.offen)
  const hinweis = heute ? `* Der ${heute.kurz} ist noch nicht abgeschlossen. ` : ''
  const uhrzeit = stand.slice(0, 10).split('-').reverse().join('.') + ' um ' + stand.slice(11, 16) + ' UTC'
  return new HTMLRewriter()
    .on('h1 span', {element(e) { e.setInnerContent(zahl(summe)) }})
    .on('.ueberblick p time', {element(e) { e.setAttribute('datetime', stand).setInnerContent(uhrzeit) }})
    .on('.verlauf', {element(e) { e.setInnerContent(balken.join(''), {html: true}) }})
    .on('tbody', {element(e) { e.setInnerContent(zeilen.join(''), {html: true}) }})
    .on('.anmerkung', {element(e) { e.setInnerContent(hinweis + '„Weitere“ umfasst Impressum, Datenschutz und Statistik.') }})
    .transform(datei)
}

export default {
  async fetch(anfrage, umgebung, kontext) {
    const url = new URL(anfrage.url)
    if (url.hostname === 'www.mitte.de' || (url.hostname === 'mitte.de' && url.protocol === 'http:')) {
      url.protocol = 'https:'
      url.host = 'mitte.de'
      url.port = ''
      return Response.redirect(url.href, 308)
    }

    const db = umgebung.AUFRUFE
    const jetzt = new Date()
    const csv = url.pathname === '/statistik/aufrufe.csv'
    const statistik = url.pathname === '/statistik/' || csv
    const abruf = anfrage.method === 'GET'
    // Die Prüfsumme der statischen Vorlage gilt nicht für die aktuellen Zahlen.
    const datei = await umgebung.ASSETS.fetch(statistik && abruf ? new Request(anfrage.url) : anfrage)
    let inhalt = datei
    if (db && abruf && datei.status === 200) {
      const seite = seiten.get(url.pathname)
      if (seite && !(statistik && url.search === '?stand')) {
        kontext.waitUntil(zaehlen(db, datum(jetzt), seite))
      }
      if (statistik) {
        try {
          const bericht = await lesen(db, jetzt)
          if (bericht.tage.length) inhalt = csv ? tabelle(bericht) : anzeigen(datei, bericht)
        } catch {
          console.error({meldung: 'Statistik nicht erreichbar. Zeige den mitgelieferten Stand.'})
        }
      }
    }
    const antwort = new Response(inhalt.body, inhalt)
    if (statistik) {
      antwort.headers.set('Cache-Control', 'no-store')
      for (const kopf of ['ETag', 'Last-Modified', 'Content-Length']) antwort.headers.delete(kopf)
    }
    antwort.headers.set('X-Content-Type-Options', 'nosniff')
    antwort.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
    antwort.headers.set('Content-Security-Policy', "default-src 'self'; frame-src https://www.youtube-nocookie.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'")
    return antwort
  }
}
