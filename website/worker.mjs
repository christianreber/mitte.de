import { versionenHtml } from './updates/ausgabe.mjs'

// Wir zählen nur erfolgreich ausgelieferte Seiten, keine einzelnen Personen.
const seiten = new Map([
  ['/', 'startseite'], ['/bibliothek/', 'bibliothek'], ['/updates/', 'weitere'],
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
    .on('.anmerkung', {element(e) { e.setInnerContent(hinweis + '„Weitere“ umfasst Updates, Impressum, Datenschutz und Statistik.') }})
    .transform(datei)
}

// Der historische Render-Name gehört zum Produktivdienst auf main.
const dienst = 'https://mitte-os-staging-4ghk.onrender.com'

// Der öffentliche Bildabruf überträgt weder die Sitzung noch andere Anfrageheader.
function weiterleitungskopf(umgebung, anfrage) {
  const kopf = {}
  if (umgebung?.MITTE_WEITERLEITUNG) {
    kopf['X-Mitte-Herkunft'] = umgebung.MITTE_WEITERLEITUNG
    const ip = anfrage?.headers.get('CF-Connecting-IP')
    if (ip) kopf['X-Mitte-Besucher'] = ip
  }
  return kopf
}

async function beitragsbild(pfad, method, umgebung) {
  const headers = {'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff'}
  if (!['GET', 'HEAD'].includes(method)) return new Response(null, {status: 405, headers: {...headers, Allow: 'GET, HEAD'}})
  if (!/^\/updates\/mitwirkende\/[a-z0-9-]{1,39}\.webp$/.test(pfad)) return new Response(null, {status: 404, headers})
  try {
    const bild = await fetch(dienst + pfad, {method, redirect: 'manual', signal: AbortSignal.timeout(4000), headers: umgebung?.MITTE_WEITERLEITUNG ? weiterleitungskopf(umgebung) : undefined})
    if (bild.status === 404) return new Response(null, {status: 404, headers})
    if (bild.status === 200 && bild.headers.get('Content-Type') === 'image/webp' && !bild.headers.has('Set-Cookie')) {
      return new Response(bild.body, {headers: {...headers, 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=300'}})
    }
  } catch { /* Bei einer Störung bleiben die Initialen sichtbar. */ }
  return new Response(null, {status: 503, headers})
}

// Ausschließlich den öffentlichen Changelog zwischenspeichern, nie die Seite mit Kontomenü.
export async function updatesLaden(kontext, speicher = globalThis.caches?.default, umgebung) {
  const schluessel = 'https://mitte.de/updates/stand.json'
  async function erneuern() {
    const antwort = await fetch(dienst + '/updates/stand.json', {
      redirect: 'manual', signal: AbortSignal.timeout(1800), headers: {Accept: 'application/json', ...weiterleitungskopf(umgebung)}
    })
    if (!antwort.ok || !antwort.headers.get('Content-Type')?.startsWith('application/json')) {
      throw new Error('Keine öffentliche Versionsliste')
    }
    const daten = await antwort.json()
    const html = versionenHtml(daten)
    if (speicher) {
      const kopie = Response.json(daten, {headers: {
        'Cache-Control': 'public, max-age=86400', 'X-Stand': String(Date.now())
      }})
      kontext.waitUntil(speicher.put(schluessel, kopie).catch(() => {}))
    }
    return html
  }
  try {
    const kopie = await speicher?.match(schluessel)
    if (!kopie) return await erneuern()
    const html = versionenHtml(await kopie.json())
    if (Date.now() - Number(kopie.headers.get('X-Stand')) > 300000) {
      kontext.waitUntil(erneuern().catch(() => {}))
    }
    return html
  } catch {
    // Bei einer Störung bleibt die mitgelieferte Version sichtbar.
    return null
  }
}
// Anmeldung und Rücksprung sind Browserseiten. Die App hat einen eigenen
// Namensraum ohne Sitzungscookies. Unbekannte Methoden bleiben gesperrt.
const appWege = {
  GET: /^(?:app-config\/ios|auth\/devices|me|home|tasks|discussions|messages|members|projects|teams|documents|decisions|search|polls|events|calls|media\/[a-f0-9]{16}|events\/[\da-f-]{36}\/calendar|(?:tasks|discussions|polls|events|calls)\/[\da-f-]{36})$/,
  PUT: /^(?:home\/read|tasks\/[\da-f-]{36}(?:\/status)?|discussions\/[\da-f-]{36}\/(?:preferences|vote)|messages\/[\da-f-]{36}\/read|(?:polls|events)\/[\da-f-]{36})$/,
  POST: /^(?:auth\/(?:token|revoke|devices\/[\da-f-]{36}\/revoke)|tasks|messages|discussions|events|calls|tasks\/[\da-f-]{36}\/comments|discussions\/[\da-f-]{36}\/replies|events\/[\da-f-]{36}\/join|calls\/[\da-f-]{36}\/(?:join|end))$/
}
function appAnfrage(url, method) {
  if (!url.pathname.startsWith('/api/v1/')) return false
  const pfad = url.pathname.slice(8)
  if (pfad === 'auth/authorize' || pfad === 'auth/callback') return false
  return Object.hasOwn(appWege, method) && appWege[method].test(pfad) ? true : null
}
const appHeader = ['Accept','Content-Type','Authorization','X-Mitte-Build','Idempotency-Key','Range']

// Der MCP und die OAuth-Schnittstellen nutzen eigene Zugangsbelege, nie Browser-Cookies.
const mcpWege = new Set(['/mcp', '/oauth/register', '/oauth/token', '/oauth/revoke',
  '/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp', '/.well-known/oauth-authorization-server'])
function ruecksprung(url, method, ort) {
  if (method !== 'POST' || url.pathname !== '/oauth/freigabe') return false
  const ziel = new URL(ort)
  return ziel.searchParams.get('iss') === url.origin && !ziel.username && !ziel.password &&
    (ziel.protocol === 'https:' || (ziel.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(ziel.hostname)))
}
const kontowege = new Set(['/oauth/authorize', '/oauth/freigabe', '/oauth/trennen', '/anmelden', '/zweiter-faktor', '/abmelden', '/verwaltung',
  '/passwort', '/passwort/abschliessen', '/einladung', '/einladung/abschliessen', '/konto.css', '/konto.js'])
const privat = {'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow'}

function cookies(anfrage) {
  return (anfrage.headers.get('Cookie') || '').split(/;\s*/)
    .filter(k => /^__Host-mitte-(sitzung|anmeldung|passkey|bestaetigung)=[a-f0-9]{64}$/.test(k)).join('; ')
}

async function arbeitsbereich(anfrage, url, umgebung) {
  const {method, body} = anfrage
  const schreiben = method === 'POST' || method === 'PUT'
  const mcp = mcpWege.has(url.pathname)
  const app = appAnfrage(url, method)
  if (app === null) return new Response(null, {status: 404, headers: privat})
  // Fetch fasst mehrfache Angaben desselben Headers mit Komma zusammen.
  if (app && ['Authorization','Content-Type','X-Mitte-Build','Idempotency-Key'].some(name => anfrage.headers.get(name)?.includes(','))) {
    return Response.json({code: 'INVALID_REQUEST'}, {status: 400, headers: privat})
  }
  const herkunft = anfrage.headers.get('Origin')
  if (url.origin !== 'https://mitte.de' || (mcp || app ? herkunft !== null && herkunft !== url.origin : schreiben && herkunft !== url.origin) ||
      (!schreiben && method !== 'GET' && method !== 'HEAD')) {
    return new Response('Zugriff verweigert.', {status: 403, headers: privat})
  }
  const headers = new Headers(weiterleitungskopf(umgebung, anfrage))
  for (const name of app ? appHeader : mcp ? ['Accept','Content-Type','Authorization','MCP-Protocol-Version','Mcp-Method','Mcp-Name'] : ['Content-Type', 'Range', 'X-Mitte-Profil']) {
    if (anfrage.headers.has(name)) headers.set(name, anfrage.headers.get(name))
  }
  if (url.pathname === '/api/bewerben/einreichen' && anfrage.headers.has('X-Mitte-Bewerbung')) {
    headers.set('X-Mitte-Bewerbung', anfrage.headers.get('X-Mitte-Bewerbung'))
  }
  if (schreiben) headers.set('Origin', dienst)
  const statisch = !schreiben && /^\/os\/(?:[\w-]+\/)*[\w.-]+\.(js|css|svg|woff2|webp|png)$/.test(url.pathname) &&
    /^\?v=[a-f0-9]{20}$/.test(url.search)
  if (schreiben && ['/zweiter-faktor', '/api/sitzung'].includes(url.pathname) && anfrage.headers.has('User-Agent')) {
    headers.set('User-Agent', anfrage.headers.get('User-Agent'))
  }
  const keks = cookies(anfrage)
  if (keks && !statisch && !mcp && !app) headers.set('Cookie', keks)
  try {
    const r = await fetch(dienst + url.pathname + url.search, {
      method, headers, body, redirect: 'manual', cache: 'no-store'
    })
    const ziel = r.headers.get('Location')
    if (ziel && !ruecksprung(url, method, ziel) && (!ziel.startsWith('/') || new URL(ziel, dienst).origin !== dienst)) throw new Error()
    const antwort = new Response(r.body, r)
    if (app) antwort.headers.delete('Set-Cookie')
    for (const [name, wert] of Object.entries(privat)) antwort.headers.set(name, wert)
    const cache = 'private, max-age=31536000, immutable'
    if (statisch && r.status === 200 && !r.headers.has('Set-Cookie') && r.headers.get('Cache-Control') === cache) {
      antwort.headers.set('Cache-Control', cache)
    }
    return antwort
  } catch {
    return new Response('MITTE OS ist gerade nicht erreichbar. Bitte versuche es später erneut.',
      {status: 503, headers: privat})
  }
}

async function sitzungPruefen(anfrage, umgebung) {
  let angemeldet = false
  if (cookies(anfrage).includes('__Host-mitte-sitzung=')) {
    const ziel = new URL('/api/sitzung', anfrage.url)
    try {
      const antwort = await arbeitsbereich(anfrage, ziel, umgebung)
      angemeldet = antwort.ok && (await antwort.json()).id > 0
    } catch { /* Auch bei einer Störung bleibt die Website lesbar. */ }
  }
  return angemeldet
}

function kontomenue(anfrage, datei, angemeldet) {
  const links = angemeldet
    ? '<form method="post" action="/abmelden"><button class="kontolink" type="submit">Abmelden</button></form><a class="knopf" href="/os/">Dashboard</a>'
    : '<a class="kontolink" href="/anmelden">Anmelden</a><a class="knopf" href="/registrieren">Bewerben</a>'
  const umschreiben = new HTMLRewriter()
  // Nur der Browser sieht Sprungmarken. Vor den Styles und Skripten der Startseite entscheiden.
  if (angemeldet && new URL(anfrage.url).pathname === '/') {
    umschreiben.on('head', {element(e) {
      e.prepend('<script>if(!location.hash&&!location.search)location.replace("/os/")</script>', {html: true})
    }})
  }
  if (['/', '/bibliothek/', '/updates/'].includes(new URL(anfrage.url).pathname)) {
    umschreiben.on('header .aktionen', {element(e) {
      e.setAttribute('class', 'aktionen konto').prepend(links, {html: true})
    }}).on('header .aktionen > a', {element(e) { e.remove() }})
      .on('header nav', {element(e) { e.append('<a class="mobil" href="/#mitmachen">Mitmachen</a>', {html: true}) }})
  } else {
    umschreiben.on('header .leiste > .verweis', {element(e) { e.remove() }})
      .on('header .leiste', {element(e) { e.append('<div class="aktionen konto">' + links + '</div>', {html: true}) }})
  }
  return umschreiben.transform(datei)
}

// Nur die Bilder in E-Mails und öffentlichen Linkvorschauen dürfen andere Seiten einbetten.
const vorschauBilder = new Set(['/medien/favicon.png', '/medien/mitte-os.png', '/medien/mitte.png', '/bibliothek/begegnung.webp'])
const sicherheitskontakt = [
  'Contact: mailto:christian@mitte.de',
  'Expires: 2027-12-01T00:00:00Z',
  'Canonical: https://mitte.de/.well-known/security.txt',
  'Preferred-Languages: de',
  ''
].join('\n')

const website = {
  async fetch(anfrage, umgebung, kontext) {
    const url = new URL(anfrage.url)
    if (url.hostname === 'www.mitte.de' || (url.hostname === 'mitte.de' && url.protocol === 'http:')) {
      url.protocol = 'https:'
      url.host = 'mitte.de'
      url.port = ''
      return Response.redirect(url.href, 308)
    }
    if (url.pathname === '/.well-known/security.txt') {
      if (!['GET', 'HEAD'].includes(anfrage.method)) return new Response(null, {status: 405, headers: {Allow: 'GET, HEAD'}})
      return new Response(anfrage.method === 'HEAD' ? null : sicherheitskontakt, {
        headers: {'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600'}
      })
    }

    if (url.pathname.startsWith('/updates/mitwirkende/')) return beitragsbild(url.pathname, anfrage.method, umgebung)
    if (/^\/registrieren(?:\/|\.html|$)/.test(url.pathname)) {
      if (!['GET', 'HEAD'].includes(anfrage.method) || url.pathname.startsWith('/registrieren/abschliessen')) {
        return new Response('Die freie Registrierung ist geschlossen. Bewerbungen an christian@mitte.de',
          {status: 403, headers: privat})
      }
      if (url.pathname !== '/registrieren') return Response.redirect(url.origin + '/registrieren', 302)
    }
    if (['/gesundheit', '/gesundheit/sicherung', '/gesundheit/letzte-sicherung'].includes(url.pathname) && ['GET', 'HEAD'].includes(anfrage.method)) {
      return arbeitsbereich(anfrage, url, umgebung)
    }
    if (mcpWege.has(url.pathname) || kontowege.has(url.pathname) || /^\/(?:os|api)(?:\/|$)/.test(url.pathname)) {
      return arbeitsbereich(anfrage, url, umgebung)
    }
    const db = umgebung.AUFRUFE
    const jetzt = new Date()
    const csv = url.pathname === '/statistik/aufrufe.csv'
    const statistik = url.pathname === '/statistik/' || csv
    const abruf = anfrage.method === 'GET'
    // Die Prüfsumme der statischen Vorlage gilt nicht für die aktuellen Zahlen.
    const mitKonto = abruf && seiten.has(url.pathname)
    const sitzung = mitKonto && sitzungPruefen(anfrage, umgebung)
    const updates = abruf && url.pathname === '/updates/' && updatesLaden(kontext, undefined, umgebung)
    const datei = await umgebung.ASSETS.fetch(mitKonto || (csv && abruf) ? new Request(anfrage.url) : anfrage)
    if (datei.status === 404 && (abruf || anfrage.method === 'HEAD') &&
        anfrage.headers.get('Accept')?.includes('text/html')) {
      const angemeldet = abruf && await (sitzung || sitzungPruefen(anfrage, umgebung))
      const links = angemeldet ? '<a href="/os/">Zum Dashboard →</a>' : ''
      const seite = `<!doctype html><html lang="de"><head><meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <title>Seite nicht gefunden · MITTE</title><link rel="stylesheet" href="/fehler.css"></head>
        <body><main><a class="marke" href="/"><img src="/medien/zeichen.webp" alt="">Mitte</a>
        <p>Fehler 404</p><h1>Diese Seite gibt es leider nicht.</h1>
        <p>Vielleicht wurde sie verschoben oder umbenannt.</p>
        <nav aria-label="Weiter zu">${links}<a href="/">Zur Startseite →</a><a href="/bibliothek/">Zur Bibliothek →</a></nav>
        </main></body></html>`
      return new Response(abruf ? seite : null, {status: 404, headers: {
        ...privat, 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'self'; base-uri 'none'; frame-ancestors 'none'"
      }})
    }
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
    if (mitKonto && inhalt.status === 200) {
      if (updates) {
        const liste = await updates
        if (liste) inhalt = new HTMLRewriter().on('#versionen', {element(e) {
          e.setInnerContent(liste, {html: true})
        }}).transform(inhalt)
      }
      if (['/impressum/', '/datenschutz/'].includes(url.pathname) && umgebung.MITTE_ANSCHRIFT) {
        inhalt = new HTMLRewriter().on('[data-anschrift]', {element(e) {
          for (const zeile of umgebung.MITTE_ANSCHRIFT.split('\n')) {
            e.append(zeile).append('<br>', {html: true})
          }
        }}).transform(inhalt)
      }
      inhalt = kontomenue(anfrage, inhalt, await sitzung)
    }
    const antwort = new Response(inhalt.body, inhalt)
    if (statistik || mitKonto) {
      antwort.headers.set('Cache-Control', mitKonto ? 'private, no-store' : 'no-store')
      for (const kopf of ['ETag', 'Last-Modified', 'Content-Length']) antwort.headers.delete(kopf)
    }
    antwort.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
    const skript = url.pathname === '/' ? "script-src 'self' 'sha256-BGG1u/6QeCwnMxXU3GnThZw4jYPEPvUC4mUNAyWRTR0='; " : ''
    antwort.headers.set('Content-Security-Policy', skript + "default-src 'self'; frame-src https://www.youtube-nocookie.com; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'")
    return antwort
  }
}

export default {
  async fetch(anfrage, umgebung, kontext) {
    const url = new URL(anfrage.url)
    const ergebnis = await website.fetch(anfrage, umgebung, kontext)
    // Auch die unveränderlichen Weiterleitungen von www erhalten den HTTPS-Schutz.
    const antwort = new Response(ergebnis.body, ergebnis)
    const kopf = antwort.headers
    if (url.protocol === 'https:') kopf.set('Strict-Transport-Security', 'max-age=31536000')
    // Nur ein erfolgreich ausgelieferter Videoraum kann die Gerätefreigabe des OS übernehmen.
    const raum = /^\/os\/konferenz\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(url.pathname)
    const freigabe = 'camera=(self), microphone=(self), display-capture=(self), geolocation=(), payment=()'
    if (!raum || antwort.status !== 200 || !kopf.get('Content-Type')?.startsWith('text/html') ||
        kopf.get('Permissions-Policy') !== freigabe) {
      kopf.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()')
    }
    kopf.set('Cross-Origin-Opener-Policy', 'same-origin')
    kopf.set('Cross-Origin-Resource-Policy', vorschauBilder.has(url.pathname) ? 'cross-origin' : 'same-origin')
    kopf.set('X-Frame-Options', 'DENY')
    kopf.set('X-Content-Type-Options', 'nosniff')
    kopf.delete('X-Render-Origin-Server')
    kopf.delete('Rndr-Id')
    return antwort
  }
}
