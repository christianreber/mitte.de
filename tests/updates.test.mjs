import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { updatesLaden } from '../website/worker.mjs'
import { versionenHtml } from '../website/updates/ausgabe.mjs'

const eintrag={text:'Für <alle> & "immer"',konto:'beispiel',quellen:['pull/10'],symbol:'team'}
const version={nummer:'0.3',aktuell:true,vorschau:false,auswahl:['team'],eintraege:[eintrag]}
const daten={namen:{beispiel:'Kim Beispiel'},versionen:[version]}

test('Nur Text und definierte GitHub-Verweise werden übernommen',()=>{
  const seite=versionenHtml(daten)
  assert.match(seite,/Für &lt;alle&gt; &amp; &quot;immer&quot;/)
  assert.match(seite,/https:\/\/github.com\/christianreber\/mitte-os\/pull\/10/)
  assert.throws(()=>versionenHtml({...daten,versionen:[]}))
  assert.throws(()=>versionenHtml({...daten,versionen:[{...version,vorschau:true}]}))
  assert.throws(()=>versionenHtml({...daten,versionen:[{...version,eintraege:[{...eintrag,quellen:['/os/konto']}]}]}))
})

test('Der öffentliche Abruf hat keine Kontodaten und eine Störung erhält die letzte gültige Fassung',async t=>{
  let gespeichert
  const ausstehend=[]
  const kontext={waitUntil:p=>ausstehend.push(p)}
  const speicher={match:async()=>gespeichert?.clone(),put:async(_,r)=>{gespeichert=r}}
  let gut=true
  const abruf=t.mock.method(globalThis,'fetch',async(url,anfrage)=>{
    assert.match(url,/\/updates\/stand\.json$/)
    assert.deepEqual(anfrage.headers,{Accept:'application/json'})
    return Response.json(gut?daten:{versionen:[]})
  })
  const lesen=()=>updatesLaden(kontext,speicher)
  assert.equal(await lesen(),versionenHtml(daten))
  await Promise.all(ausstehend)
  assert.equal(await lesen(),versionenHtml(daten))
  assert.equal(abruf.mock.callCount(),1)
  gut=false
  gespeichert.headers.set('X-Stand','1')
  assert.equal(await lesen(),versionenHtml(daten))
  await Promise.all(ausstehend)
  assert.equal(abruf.mock.callCount(),2)
  assert.deepEqual(await gespeichert.json(),daten)
  gespeichert=undefined
  assert.equal(await lesen(),null)
  abruf.mock.mockImplementation(async()=>{throw new Error('Verbindung unterbrochen')})
  assert.equal(await lesen(),null)
})

test('Die Reservefassung enthält die freigegebenen Versionen ohne interne Links',()=>{
  const seite=readFileSync(new URL('../website/updates/index.html',import.meta.url),'utf8')
  assert.match(seite,/id="v0-3"[\s\S]*In Entwicklung[\s\S]*id="v0-2"[\s\S]*Aktuelle Version[\s\S]*id="v0-1"/)
  assert.doesNotMatch(seite,/<iframe|\/api\/bilder|\/os\/konto|Zugriff verwalten|\/os\/verbindungen/)
  assert.equal(seite.match(/class="person" href=/g).length,30)
})
