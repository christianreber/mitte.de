// Gemeinsame Ausgabe für die Website, die lokale Prüfung und MITTE OS.
const git='https://github.com/christianreber/mitte-os/'
const datum=new Intl.DateTimeFormat('de-DE',{dateStyle:'long',timeZone:'UTC'})
const text=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const zeichen=(id,stil='')=>`<svg aria-hidden="true" class="${stil}"><use href="#${id}"/></svg>`
const pfeil=zeichen('pfeil','extern')
const symbole=new Set(['start','team','lesezeichen','rechner','schloss','code','aufgaben','person','diskussion'])

function auszug(v) {
  const treffer=v.auswahl.map(symbol=>v.eintraege.find(e=>e.symbol===symbol)).filter(Boolean)
  const punkte=[...new Set([...treffer,...v.eintraege])].slice(0,3)
  return punkte.map(e=>{
    const symbol=symbole.has(e.symbol)?e.symbol:'haken'
    return `<li>${zeichen('os-'+symbol,'strich')}<span>${text(e.text)}</span></li>`
  }).join('')
}

// Ein neuer Film darf nie das Titelbild einer älteren Veröffentlichung erben.
const titelbilder = new Map([
  ['1PHm21A-qi4', '/updates/film-04.jpg'],
  ['Vm3iKtfdOWU', '/updates/film-03.png'],
  ['OHd31crdyTs', '/updates/film-02.jpg'],
  ['zm8bHanrgQ0', '/medien/mitte-os.png']
])

function motiv(v) {
  if (!v.film) return `<div class="bild landsicht" aria-hidden="true">
    <img alt="" src="/updates/mac.png"></div>`
  if (!/^[\w-]{11}$/.test(v.film.id)) throw new Error('Ungültige Filmkennung')
  const quelle=titelbilder.get(v.film.id) ?? '/updates/tal.webp'
  const stil=['1PHm21A-qi4','Vm3iKtfdOWU'].includes(v.film.id)?'desktopfilm':v.nummer==='0.1'?'arbeitsplatz':''
  return `<a class="bild film ${stil}" href="https://www.youtube.com/watch?v=${encodeURIComponent(v.film.id)}"
      aria-label="Update ansehen · Video zu MITTE OS v${v.nummer}" data-titel="${text(v.film.titel)}" rel="noopener noreferrer" target="_blank">
    <img src="${quelle}" alt="" ${v.aktuell?'':'loading="lazy"'}>
    <span class="steuerung"><span class="spielen">${zeichen('start')}</span>Update ansehen
      <span class="youtube"><svg viewBox="0 0 30 21" aria-hidden="true"><rect width="30" height="21" rx="6" fill="currentColor"/><path d="M12 5.5v10l8-5z" fill="#26211f"/></svg>YouTube</span>
    </span>
  </a>`
}

function verweis(pfad) {
  if (typeof pfad!=='string' || !/^(?:pull\/\d+|commit\/[a-f0-9]{40}|tree\/main\/apps\/mcp#[a-z-]+)$/.test(pfad)) {
    throw new Error('Unbekannter Verweis auf GitHub')
  }
  const titel=pfad.startsWith('pull/')?'PR #'+pfad.slice(5):pfad.startsWith('commit/')?pfad.slice(7,14):'Anleitung'
  return `<a href="${git+pfad}" target="_blank" rel="noopener noreferrer" aria-label="${titel} auf GitHub">${titel}${pfeil}</a>`
}

function punkt(e,namen) {
  const name=namen[e.konto]
  if (!e.text || typeof name!=='string' || !name.trim() || !Object.hasOwn(namen,e.konto) ||
      typeof e.konto!=='string' || !/^[a-zA-Z0-9-]{1,39}$/.test(e.konto)) throw new Error('Eintrag unvollständig')
  const kuerzel=name.split(' ').map(w=>w[0]).slice(0,2).join('')
  const foto='/updates/mitwirkende/'+e.konto.toLowerCase()+'.webp'
  return `<li><span class="inhalt">${text(e.text)}</span>
    <a class="person" href="https://github.com/${encodeURIComponent(e.konto)}" target="_blank" rel="noopener noreferrer">
      <span aria-hidden="true">${text(kuerzel)}<img src="${foto}" loading="lazy" alt=""></span>${text(name)}</a>
    <span class="quellen">${e.quellen.map(verweis).join('')}</span>
    </li>`
}

function abschnitt(v,namen) {
  if (typeof v.nummer!=='string' || !/^\d+(?:\.\d+)+$/.test(v.nummer) || !v.eintraege.length ||
      (v.tag && (typeof v.tag!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(v.tag))) || (v.aktuell && v.vorschau)) {
    throw new Error('Ungültige Versionsdaten')
  }
  const id='v'+v.nummer.replaceAll('.','-')
  const wann=v.tag?`<time datetime="${v.tag}">${v.vorschau?'Stand ':''}${datum.format(new Date(v.tag))}</time>`:''
  const stand=v.aktuell?'Aktuelle Version':v.vorschau?'In Entwicklung':v.nummer==='0.1'?'Erste Version':'Frühere Version'
  const anzahl=v.eintraege.length===1?'Eine Änderung':'Alle '+v.eintraege.length+' Änderungen'
  return `<article id="${id}" aria-labelledby="titel-${id}" class="${v.aktuell?'aktuell':v.vorschau?'vorschau':'frueher'}">
    <div class="inhalt-kopf">
      <div class="daten"><span>${stand}</span>${wann}</div>
      <h2 id="titel-${id}"><a href="#${id}">MITTE OS v${v.nummer}${zeichen('os-link','strich')}</a></h2>
    </div>
    ${motiv(v)}
    <ul class="auszug" role="list">${auszug(v)}</ul>
    <details>
      <summary><span class="anzeigen">${anzahl}</span><span class="schliessen">Änderungen ausblenden</span>${zeichen('os-unten','strich')}</summary>
      <div class="liste">
        <h3>Alle Änderungen in v${v.nummer}</h3>
        <ul role="list">${v.eintraege.map(e=>punkt(e,namen)).join('')}</ul>
      </div>
    </details>
  </article>`
}

export function versionenHtml({versionen,namen}) {
  if (versionen.filter(v=>v.aktuell===true).length!==1 || new Set(versionen.map(v=>v.nummer)).size!==versionen.length) {
    throw new Error('Versionsliste unvollständig oder mehrdeutig')
  }
  return versionen.map(v=>abschnitt(v,namen)).join('\n')
}
