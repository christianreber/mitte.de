const $ = selektor => document.querySelector(selektor)
const rahmen = $('iframe')
const leiste = $('aside')
const ziel = $('#ziel')
const status = $('#status')
const fehler = $('#fehler')
const bloecke = new Map()
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b)
let modus = 'kommentar', auswahl = null, seite = 'start'
let daten, stellen, fassung
let geaendert = false, schreibt = false, timer

// Alle freien Texte, auch aus gespeicherten Entwürfen, bleiben reiner Text.
function element(tag, text = '', klasse = '') {
  const knoten = document.createElement(tag)
  knoten.textContent = text
  knoten.className = klasse
  return knoten
}

function knopf(text, aktion, klasse) {
  const taste = element('button', text, klasse)
  taste.onclick = aktion
  return taste
}

function meldung(text, wartet = false) {
  status.textContent = text
  status.classList.toggle('wartet', wartet)
}

function problem(text, wiederholen) {
  meldung('Nicht gespeichert', true)
  fehler.hidden = false
  $('#fehler span').textContent = text
  $('#fehler button').hidden = !wiederholen
  $('#fehler button').onclick = wiederholen
}

async function lesen() {
  const antwort = await fetch('/redaktion/stand')
  if (!antwort.ok) throw new Error('Lokaler Stand nicht verfügbar.')
  return antwort.json()
}

async function senden(aktion, inhalt) {
  const antwort = await fetch('/redaktion/' + aktion, {
    method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({fassung, ...inhalt})
  })
  const stand = await antwort.json()
  if (!antwort.ok) throw new Error(stand.fehler)
  fassung = stand.fassung
}

// Höchstens ein Schreibvorgang gleichzeitig, auch bei schnellen Eingaben.
function vormerken(sofort = false) {
  geaendert = true
  meldung('Speichert …', true)
  clearTimeout(timer)
  timer = setTimeout(sichern, sofort ? 0 : 280)
  zaehlen()
}

async function sichern() {
  if (schreibt || !geaendert) return
  schreibt = true
  try {
    while (geaendert) {
      geaendert = false
      await senden('stand', {daten})
    }
    fehler.hidden = true
    meldung('Lokal gespeichert')
  } catch (e) {
    geaendert = true
    problem(e.message, sichern)
  } finally {
    schreibt = false
    pruefen()
  }
}

addEventListener('beforeunload', e => {
  if (schreibt || geaendert) {
    e.preventDefault()
    e.returnValue = true
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) sichern()
})

// Beim Zurückkehren auch Vorschläge einlesen, die lokal hinzugefügt wurden.
async function auffrischen() {
  if (!fassung || schreibt || geaendert) return
  const vorher = fassung
  try {
    const stand = await lesen()
    if (vorher !== fassung || schreibt || geaendert) return
    if (stand.fassung === vorher) {
      if (status.textContent === 'Server offline') meldung('Lokal gespeichert')
      return
    }
    if (!gleich(stand.stellen, stellen)) {
      problem('Die Website hat sich geändert. Bitte neu laden.', () => location.reload())
      return
    }
    daten = stand.daten
    fassung = stand.fassung
    zeigeModus(modus, auswahl)
    meldung('Aktualisiert')
  } catch {
    meldung('Server offline', true)
  }
}
addEventListener('focus', auffrischen)

function passt(id) {
  const entwurf = daten.entwuerfe[id]
  return entwurf && gleich(stellen[id]?.teile, entwurf.vorher) && entwurf.vorher.length === entwurf.nachher.length
}

function inhalt(id) {
  return passt(id) ? daten.entwuerfe[id].nachher : stellen[id].teile
}

function ort(id) {
  const stelle = stellen[id]
  if (!stelle) return 'Textstelle nicht mehr vorhanden'
  return (stelle.seite === 'start' ? 'Startseite / ' : '') + stelle.ort
}

function zaehlen() {
  const zahl = Object.keys(daten.entwuerfe).length
  $('#vergleich b').hidden = !zahl
  $('#vergleich b').textContent = zahl
}

function markieren() {
  const nummern = new Map()
  daten.kommentare.forEach((k, i) => {
    if (!k.erledigt && !nummern.has(k.stelle)) nummern.set(k.stelle, i + 1)
  })
  for (const [id, {block}] of bloecke) {
    block.toggleAttribute('data-aktiv', id === auswahl && modus !== 'vorschau')
    block.toggleAttribute('data-entwurf', !!daten.entwuerfe[id] && modus !== 'vorschau')
    if (modus === 'kommentar' && nummern.has(id)) block.dataset.nummer = nummern.get(id)
    else delete block.dataset.nummer
  }
}

function anzeigen(id) {
  const obj = bloecke.get(id)
  if (!obj) return
  const {block} = obj
  if (block.matches('.legende') && block.closest('.punkte').offsetHeight +
      rahmen.contentDocument.querySelector('header').offsetHeight <= rahmen.clientHeight) {
    abschnitt('anfang')
    return
  }
  const projekt = block.closest('#projekt')
  if (projekt && projekt.offsetHeight + 80 <= rahmen.clientHeight) {
    abschnitt('projekt')
    return
  }
  const offen = block.closest('details')
  if (offen) offen.open = true
  if (block.closest('nav') && block.getClientRects().length === 0) {
    rahmen.contentDocument.querySelector('button.mobil')?.click()
  }
  block.scrollIntoView({block: 'center', behavior: 'instant'})
}

function abschnitt(name) {
  const doc = rahmen.contentDocument
  const teil = name === 'fuss' ? doc.querySelector('footer') : doc.getElementById(name)
  if (teil) teil.scrollIntoView({behavior: 'instant'})
  else rahmen.contentWindow.scrollTo({top: 0, behavior: 'instant'})
}

function oeffnen(name, id = null) {
  seite = name
  auswahl = id
  bloecke.clear()
  rahmen.src = (name === 'start' ? '/' : '/impressum/') + '?redaktion'
}

function springen(id, neuerModus) {
  if (!stellen[id]) return
  modus = neuerModus
  if (stellen[id].seite !== seite) {
    ziel.value = stellen[id].seite === 'start' ? 'anfang' : 'impressum'
    oeffnen(stellen[id].seite, id)
  } else {
    zeigeModus(modus, id)
    anzeigen(id)
  }
}

ziel.onchange = () => {
  const name = ziel.value === 'impressum' ? 'impressum' : 'start'
  if (name !== seite) oeffnen(name)
  else {
    zeigeModus(modus, null)
    abschnitt(ziel.value)
  }
}

function positionMerken() {
  const doc = rahmen.contentDocument
  const teile = doc.querySelectorAll('.punkte, section, footer')
  const teil = [...teile].findLast(t => t.getBoundingClientRect().top <= rahmen.clientHeight / 3)
  if (teil) ziel.value = teil.id || (teil.matches('footer') ? 'fuss' : 'anfang')
}

for (const geraet of ['desktop', 'mobil']) {
  $('#' + geraet).onclick = () => {
    rahmen.classList.toggle('mobil', geraet === 'mobil')
    $('#mobil').setAttribute('aria-pressed', geraet === 'mobil')
    $('#desktop').setAttribute('aria-pressed', geraet === 'desktop')
    if (auswahl) anzeigen(auswahl)
    else abschnitt(ziel.value)
  }
}

// Gemischte Absätze behalten ihre Links, Hervorhebungen und Symbole.
// Nur die Textknoten selbst werden in der Vorschau editierbar.
function textfelder(block) {
  if (block.childNodes.length === 1 && block.firstChild.nodeType === Node.TEXT_NODE && !block.matches('summary')) return [block]
  const doc = block.ownerDocument
  const baum = doc.createTreeWalker(block, NodeFilter.SHOW_TEXT)
  const texte = []
  while (baum.nextNode()) {
    if (baum.currentNode.data.trim()) texte.push(baum.currentNode)
  }
  return texte.map(knoten => {
    const feld = doc.createElement('mitte-teil')
    feld.textContent = knoten.data.trim()
    knoten.replaceWith(knoten.data.match(/^\s*/)[0], feld, knoten.data.match(/\s*$/)[0])
    return feld
  })
}

function vorbereiten() {
  const doc = rahmen.contentDocument
  const stil = doc.createElement('link')
  stil.rel = 'stylesheet'
  stil.href = '/redaktion/marken.css'
  doc.head.append(stil)
  bloecke.clear()
  for (const block of doc.querySelectorAll('[data-stelle]')) {
    const id = block.dataset.stelle
    if (block.matches('.legende.mit-frage')) block.setAttribute('data-mit-frage', '')
    const felder = textfelder(block)
    if (!gleich(felder.map(f => f.textContent), stellen[id]?.teile)) {
      problem('Die Ausgangstexte haben sich geändert. Bitte neu laden.', () => location.reload())
      return
    }
    bloecke.set(id, {block, felder})
    for (const feld of felder) {
      feld.onfocus = () => {
        if (modus === 'text' && auswahl !== id) auswaehlen(id)
      }
      feld.onbeforeinput = e => {
        if (['insertParagraph', 'insertLineBreak'].includes(e.inputType)) e.preventDefault()
      }
      feld.oninput = () => {
        if (modus !== 'text') return
        const texte = felder.map(f => f.textContent.replace(/[\r\n]+/g, ' '))
        aendern(id, texte)
        leiste.querySelectorAll('textarea').forEach((t, i) => { t.value = texte[i] })
      }
    }
  }
  // Beim Bearbeiten zuerst den Text auswählen. In der Vorschau öffnet die Website den Film selbst.
  doc.addEventListener('click', e => {
    const link = e.target.closest('a')
    const block = e.target.closest('[data-stelle]')
    if (block && modus !== 'vorschau') {
      // Das Plus am rechten Rand öffnet auch beim Bearbeiten die Forschungsfrage.
      if (block.matches('summary') && e.clientX > block.getBoundingClientRect().right - 36) return
      e.preventDefault()
      const id = block.dataset.stelle
      if (modus === 'vergleich') {
        leiste.querySelector('[data-id="' + id + '"]')?.scrollIntoView({block: 'nearest'})
        return
      }
      if (modus === 'kommentar' || auswahl !== id) auswaehlen(id)
      if (modus === 'kommentar') $('#notiz')?.focus({preventScroll: true})
      if (modus === 'text' && !e.target.isContentEditable) bloecke.get(id).felder[0].focus()
    } else if (link && !link.matches('[aria-haspopup="dialog"]')) {
      if (link.hash && link.origin === location.origin && link.pathname === doc.location.pathname) return
      e.preventDefault()
      if (link.origin === location.origin && ['/', '/impressum/'].includes(link.pathname)) {
        ziel.value = link.pathname === '/' ? 'anfang' : 'impressum'
        ziel.onchange()
      } else window.open(link.href, '_blank', 'noopener,noreferrer')
    }
  }, {capture: true})
  doc.addEventListener('keydown', e => {
    if (e.key === 'Escape') zeigeModus(modus, null)
    if (modus === 'kommentar' && e.key === 'Enter' && e.target.closest('[data-stelle]')) {
      e.preventDefault()
      e.target.closest('[data-stelle]').click()
    }
  })
  zeigeModus(modus, auswahl)
  doc.fonts.ready.then(() => {
    if (auswahl) anzeigen(auswahl)
    else abschnitt(ziel.value)
    rahmen.contentWindow.addEventListener('scroll', positionMerken, {passive: true})
  })
}

function auswaehlen(id) {
  auswahl = id
  markieren()
  seitenleiste()
}

function zeigeModus(neu, id) {
  modus = neu
  leiste.hidden = modus === 'vorschau'
  for (const taste of document.querySelectorAll('[data-modus]')) {
    taste.setAttribute('aria-pressed', taste.dataset.modus === modus)
  }
  const wurzel = rahmen.contentDocument.documentElement
  if (modus === 'vorschau') delete wurzel.dataset.modus
  else wurzel.dataset.modus = modus
  for (const [kennung, {block, felder}] of bloecke) {
    if (block.matches('.legende')) {
      block.classList.toggle('mit-frage', block.hasAttribute('data-mit-frage') ||
        Boolean(passt(kennung) && daten.entwuerfe[kennung].mitFrage))
    }
    if (modus === 'kommentar') block.tabIndex = 0
    else block.removeAttribute('tabindex')
    felder.forEach((feld, i) => {
      const text = inhalt(kennung)[i]
      if (feld.textContent !== text) feld.textContent = text
      if (modus === 'text' && (!daten.entwuerfe[kennung] || passt(kennung))) feld.contentEditable = 'plaintext-only'
      else feld.removeAttribute('contenteditable')
    })
  }
  zaehlen()
  auswaehlen(id)
}

for (const taste of document.querySelectorAll('[data-modus]')) {
  taste.onclick = () => {
    zeigeModus(taste.dataset.modus, auswahl)
    if (auswahl) anzeigen(auswahl)
    if (modus === 'vergleich') auffrischen()
  }
}

function titel(text) {
  const kopf = element('div', '', 'titel')
  kopf.append(element('h1', text))
  if (auswahl || modus === 'vergleich') {
    const zurueck = knopf('×', () => zeigeModus(modus === 'vergleich' ? 'kommentar' : modus, null), 'schliessen')
    zurueck.setAttribute('aria-label', 'Schließen')
    kopf.append(zurueck)
  }
  leiste.append(kopf)
}

function notieren(id) {
  leiste.append(element('div', ort(id), 'pfad'), element('blockquote', inhalt(id).join(' ')))
  const label = element('label', 'Was möchtest du ändern?')
  const feld = element('textarea')
  feld.id = 'notiz'
  feld.rows = 5
  feld.value = daten.notizen[id]?.text ?? ''
  feld.placeholder = 'Schreibe dein Feedback zu dieser Stelle …'
  label.htmlFor = feld.id
  const speichern = knopf('Kommentar speichern', () => {
    if (!feld.value.trim()) return
    daten.kommentare.push({stelle: id, ort: ort(id), zitat: inhalt(id).join(' '),
      text: feld.value.trim(), erledigt: false})
    delete daten.notizen[id]
    vormerken(true)
    auswaehlen(id)
  }, 'primaer')
  speichern.disabled = !feld.value.trim()
  feld.oninput = () => {
    speichern.disabled = !feld.value.trim()
    if (feld.value) daten.notizen[id] = {ort: ort(id), text: feld.value}
    else delete daten.notizen[id]
    vormerken()
  }
  feld.onkeydown = e => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') speichern.click()
  }
  const kuerzel = navigator.platform.includes('Mac') ? '⌘' : 'Strg'
  leiste.append(label, feld, element('div', 'Entwurf wird automatisch gesichert · ' + kuerzel + ' + ↵', 'klein'), speichern)
}

function kommentare() {
  titel(auswahl ? 'Kommentar' : 'Kommentare')
  if (auswahl) {
    notieren(auswahl)
    if (daten.kommentare.length || Object.keys(daten.notizen).some(id => id !== auswahl)) leiste.append(element('hr'))
  } else {
    leiste.append(element('p', 'Klicke auf eine Überschrift, einen Absatz oder einen Link, um Feedback zu hinterlassen. Mit dem Plus öffnest du eine Forschungsfrage.', 'hilfe'))
  }
  for (const [id, notiz] of Object.entries(daten.notizen)) {
    if (id === auswahl) continue
    const entwurf = knopf('Entwurf · ' + notiz.ort, () => springen(id, 'kommentar'), 'sprung')
    leiste.append(entwurf, element('p', notiz.text, 'hilfe'))
  }
  const offen = daten.kommentare.filter(k => !k.erledigt).length
  if (offen) leiste.append(element('h2', 'Offene Kommentare (' + offen + ')'))
  const erledigt = element('details')
  erledigt.append(element('summary', 'Erledigt (' + (daten.kommentare.length - offen) + ')'))
  daten.kommentare.forEach((k, i) => {
    const eintrag = element('div', '', 'eintrag')
    const sprung = knopf(k.ort, () => springen(k.stelle, 'kommentar'), 'sprung')
    sprung.prepend(element('span', String(i + 1), 'plakette' + (k.erledigt ? ' fertig' : '')))
    const reihe = element('div', '', 'reihe')
    reihe.append(knopf(k.erledigt ? 'Wieder öffnen' : 'Erledigen', () => {
      k.erledigt = !k.erledigt
      vormerken(true)
      auswaehlen(auswahl)
    }))
    if (stellen[k.stelle]) reihe.append(knopf('Text ändern', () => springen(k.stelle, 'text')))
    eintrag.append(sprung, element('p', k.text), reihe)
    if (!stellen[k.stelle] || k.zitat !== inhalt(k.stelle).join(' ')) {
      eintrag.append(element('p', 'Ursprünglicher Bezug „' + k.zitat + '“', 'klein'))
    }
    ;(k.erledigt ? erledigt : leiste).append(eintrag)
  })
  if (offen < daten.kommentare.length) leiste.append(erledigt)
  if (!auswahl || offen) {
    leiste.append(element('hr'), element('h2', 'Feedback einarbeiten'),
      element('p', 'Sammle hier deine Kommentare. Sag anschließend im Chat „Arbeite mein Feedback ein“. Die Vorschläge kannst du unter „Änderungen ansehen“ einzeln prüfen.', 'hilfe'))
  }
}

function aendern(id, texte) {
  const vorher = stellen[id].teile
  const nachher = texte.map(t => t.trim())
  if (gleich(vorher, nachher)) delete daten.entwuerfe[id]
  else daten.entwuerfe[id] = {...daten.entwuerfe[id], ort: ort(id), vorher, nachher}
  vormerken()
  markieren()
  pruefen()
}

function pruefen() {
  const prueftaste = $('#pruefen')
  if (prueftaste) prueftaste.disabled = !daten.entwuerfe[auswahl]
  for (const taste of leiste.querySelectorAll('[data-annehmen]')) {
    const id = taste.dataset.annehmen
    taste.disabled = schreibt || geaendert || !passt(id) || daten.entwuerfe[id].nachher.some(t => !t.trim())
  }
}

function bearbeiten() {
  titel('Text ändern')
  if (!auswahl) {
    leiste.append(element('p', 'Klicke in der Website auf einen Text und schreibe direkt los. Deine Entwürfe sind auch in der Vorschau sichtbar.', 'hilfe'))
  } else {
    const id = auswahl
    leiste.append(element('div', ort(id), 'pfad'))
    if (daten.entwuerfe[id] && !passt(id)) {
      leiste.append(element('p', 'Der Ausgangstext hat sich geändert. Prüfe den alten Vorschlag unter „Änderungen ansehen“.', 'warnung'))
      return
    }
    const teile = inhalt(id)
    leiste.append(element('h2', 'Ausgangstext'), element('blockquote', stellen[id].teile.join(' ')))
    if (teile.length > 1) leiste.append(element('p', 'Die Textteile sind getrennt, damit Links und Hervorhebungen erhalten bleiben.', 'hilfe'))
    teile.forEach((text, i) => {
      const label = element('label', teile.length > 1 ? 'Textteil ' + (i + 1) : 'Entwurf')
      const feld = element('textarea')
      feld.rows = Math.min(7, Math.ceil(text.length / 34) + 1)
      feld.value = text
      feld.oninput = () => {
        const texte = Array.from(leiste.querySelectorAll('textarea'), t => t.value.replace(/[\r\n]+/g, ' '))
        bloecke.get(id).felder[i].textContent = texte[i]
        aendern(id, texte)
      }
      label.append(feld)
      leiste.append(label)
    })
    const pruefen = knopf('Änderung prüfen', () => zeigeModus('vergleich', id), 'primaer')
    pruefen.id = 'pruefen'
    leiste.append(pruefen)
    for (const k of daten.kommentare.filter(k => !k.erledigt && k.stelle === id)) {
      leiste.append(element('hr'), element('h2', 'Kommentar'), element('p', k.text))
    }
  }
  if (Object.keys(daten.entwuerfe).length) {
    leiste.append(element('hr'), element('h2', 'Entwürfe'))
    for (const id of Object.keys(daten.entwuerfe)) leiste.append(knopf(ort(id), () => springen(id, 'text'), 'sprung'))
  }
}

// Gemeinsamen Anfang und Schluss wortweise aus der Markierung ausnehmen.
function gegenueberstellen(eltern, entwurf) {
  const alt = entwurf.vorher.join(' ').split(/(\s+)/)
  const neu = entwurf.nachher.join(' ').split(/(\s+)/)
  let links = 0, rechts = 0
  const kurz = Math.min(alt.length, neu.length)
  while (links < kurz && alt[links] === neu[links]) links++
  while (rechts < kurz - links && alt.at(-1 - rechts) === neu.at(-1 - rechts)) rechts++
  for (const [worte, titel, marke] of [[alt, 'Vorher', 'del'], [neu, 'Nachher', 'ins']]) {
    const text = element('div', '', titel.toLowerCase())
    const ende = worte.length - rechts
    text.append(element('b', titel), worte.slice(0, links).join(''),
      element(marke, worte.slice(links, ende).join('')), worte.slice(ende).join(''))
    eltern.append(text)
  }
}

async function annehmen(id) {
  if (schreibt || geaendert) return
  schreibt = true
  document.querySelector('main').inert = true
  meldung('Übernimmt …', true)
  try {
    await senden('annehmen', {stelle: id})
    if (daten.entwuerfe[id].mitFrage) bloecke.get(id)?.block.setAttribute('data-mit-frage', '')
    stellen[id].teile = daten.entwuerfe[id].nachher
    delete daten.entwuerfe[id]
    fehler.hidden = true
    zeigeModus('vergleich', null)
    meldung('Lokal übernommen')
  } catch (e) {
    problem(e.message)
  } finally {
    schreibt = false
    document.querySelector('main').inert = false
    pruefen()
  }
}

function vergleichen() {
  titel('Änderungen')
  const ids = Object.keys(daten.entwuerfe)
  if (!ids.length) {
    leiste.append(element('p', 'Keine offenen Textänderungen. Mit „Text ändern“ kannst du einen neuen Entwurf schreiben.', 'hilfe'),
      knopf('Text ändern', () => zeigeModus('text', auswahl), 'sekundaer'))
    return
  }
  leiste.append(element('p', 'Annehmen schreibt den Text in die lokale Website. Die Veröffentlichung erfolgt separat.', 'hilfe'))
  if (ids.includes(auswahl)) ids.unshift(...ids.splice(ids.indexOf(auswahl), 1))
  for (const id of ids) {
    const eintrag = element('div', '', 'eintrag')
    eintrag.dataset.id = id
    const entwurf = daten.entwuerfe[id]
    eintrag.append(knopf(entwurf.ort || ort(id), () => springen(id, 'vergleich'), 'sprung'))
    gegenueberstellen(eintrag, entwurf)
    const reihe = element('div', '', 'reihe')
    const annehmenTaste = knopf('Annehmen', () => annehmen(id), 'primaer')
    annehmenTaste.dataset.annehmen = id
    if (!passt(id)) {
      eintrag.append(element('p', 'Der Ausgangstext hat sich geändert. Sichere deinen Vorschlag vor dem Ablehnen.', 'warnung'))
    } else {
      if (entwurf.nachher.some(t => !t.trim())) eintrag.append(element('p', 'Bitte fülle alle Textteile aus.', 'warnung'))
      reihe.append(knopf('Bearbeiten', () => springen(id, 'text')))
    }
    reihe.append(knopf('Ablehnen', () => {
      delete daten.entwuerfe[id]
      vormerken(true)
      zeigeModus('vergleich', null)
    }), annehmenTaste)
    eintrag.append(reihe)
    leiste.append(eintrag)
  }
}

function seitenleiste() {
  leiste.replaceChildren()
  leiste.scrollTop = 0
  if (modus === 'kommentar') kommentare()
  if (modus === 'text') bearbeiten()
  if (modus === 'vergleich') vergleichen()
  pruefen()
}

async function starten() {
  try {
    const stand = await lesen()
    stellen = stand.stellen
    daten = stand.daten
    fassung = stand.fassung
    fehler.hidden = true
    meldung('Lokal gespeichert')
    rahmen.onload = vorbereiten
    const erster = daten.kommentare.find(k => !k.erledigt && stellen[k.stelle])
    const id = erster?.stelle ?? Object.keys(daten.notizen).find(id => stellen[id])
    oeffnen(stellen[id]?.seite || 'start', id || 'start-projekt-p-2')
    if (seite === 'impressum') ziel.value = 'impressum'
  } catch (e) {
    problem(e.message, starten)
  }
}
starten()
