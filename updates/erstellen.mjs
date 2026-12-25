// Erzeugt die eigenständig lesbare Reservefassung. Aktuelle Daten kommen beim Abruf aus MITTE OS.
import { readFileSync, writeFileSync } from 'node:fs'
import { oeffentlicheUpdates } from '../../mitte-os/apps/web/neuerungen.js'
import { versionenHtml } from '../website/updates/ausgabe.mjs'

const lesen=pfad=>readFileSync(new URL(pfad,import.meta.url),'utf8')
const basis=lesen('../website/bibliothek/index.html')
const kopf=basis.match(/<header>[\s\S]*?<\/header>/)[0]
  .replace(' aria-current="page"','').replace('href="/updates/"','href="/updates/" aria-current="page"')
const fuss=basis.match(/<footer[\s\S]*?<\/footer>/)[0]
const marke=basis.slice(basis.indexOf('<svg aria-hidden'),basis.indexOf('<a class="sprung"')).trim()
const lizenz=lesen('../../mitte-os/apps/web/bildzeichen/LIZENZ.md')
const icons=lesen('../../mitte-os/apps/web/bildzeichen/hugeicons.svg')
const zeichen=['link','unten','haken','schliessen','start','team','lesezeichen','schloss','code','aufgaben','person','diskussion']
const symbole=zeichen.map(id=>icons.match(new RegExp('<symbol id="'+id+'"[^]*?</symbol>'))[0]
  .replace('<symbol id="','<symbol id="os-')).join('\n')
const html=`<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Updates – MITTE OS · MITTE</title>
  <meta name="description" content="Was ist neu in MITTE OS? Entdecke die neuesten Funktionen, schau dir die Videos an und lerne die Menschen hinter den Änderungen kennen.">
  <link rel="canonical" href="https://mitte.de/updates/">
  <link rel="icon" href="/medien/favicon.png">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="preload" href="/medien/geist.woff2" as="font" type="font/woff2" crossorigin>
  <meta property="og:title" content="Updates – MITTE OS">
  <meta property="og:description" content="Alle Versionen, Videos und Mitwirkenden im Überblick.">
  <meta property="og:type" content="website">
  <meta property="og:image" content="https://mitte.de/medien/mitte.png">
  <meta property="og:url" content="https://mitte.de/updates/">
  <link rel="stylesheet" href="/gestaltung.css">
  <link rel="stylesheet" href="/film.css">
  <link rel="stylesheet" href="/updates/gestaltung.css">
  <script defer src="/menue.js"></script>
  <script defer src="/punkte.js"></script>
  <script defer src="/updates/film.js"></script>
</head>
<body id="anfang">
  ${marke}
  <!-- ${lizenz} -->
  <svg aria-hidden="true" class="symbole">
    ${symbole}
    <symbol id="os-rechner" viewBox="0 0 24 24">
      <rect x="3.5" y="4" width="17" height="13" rx="2.5"/><path d="M1.5 20h21"/>
    </symbol>
  </svg>
  <a class="sprung" href="#updates">Zu den Updates</a>
  ${kopf}
  <main id="updates">
    <div class="einleitung">
      <div>
        <h1>Updates<span>.</span></h1>
        <p>Neue Funktionen und Verbesserungen in MITTE OS.</p>
      </div>
      <a class="git" href="https://github.com/christianreber/mitte-os" target="_blank" rel="noopener noreferrer"><svg aria-hidden="true"><use href="#github"/></svg>MITTE OS auf GitHub <svg aria-hidden="true" class="extern"><use href="#pfeil"/></svg></a>
    </div>
    <div id="versionen">${versionenHtml(oeffentlicheUpdates())}</div>
  </main>
  ${fuss}
  <dialog id="kino" aria-label="Update ansehen">
    <div class="filmleiste"><a href="https://www.youtube.com/@Mittede" target="_blank" rel="noopener noreferrer">Auf YouTube ansehen <svg aria-hidden="true" class="extern"><use href="#pfeil"/></svg></a>
      <button type="button" aria-label="Film schließen" autofocus><svg aria-hidden="true" class="strich"><use href="#os-schliessen"/></svg></button></div>
    <div class="leinwand"></div>
  </dialog>
</body>
</html>
`
writeFileSync(new URL('../website/updates/index.html',import.meta.url),html)
