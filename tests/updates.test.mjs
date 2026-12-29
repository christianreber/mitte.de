import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import worker, { updatesLaden } from '../website/worker.mjs'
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

test('Weitere Mitwirkende erhalten automatisch eine eigene Bildadresse mit Initialen als Ersatz',()=>{
  const seite=versionenHtml({...daten,bilder:{beispiel:'https://example.org/fremd'}})
  assert.match(seite,/KB<img src="\/updates\/mitwirkende\/beispiel.webp"[^>]+alt="">/)
  assert.doesNotMatch(seite,/example.org|\/api\/bilder/)
  for (const konto of ['../name','x?y','a'.repeat(40),'a"b',null]) {
    assert.throws(()=>versionenHtml({namen:{[konto]:'Kim'},versionen:[{...version,eintraege:[{...eintrag,konto}]}]}))
  }
})

test('Der Abruf der Porträts bleibt ohne Sitzung und lässt nur die Bildvorschau durch',async t=>{
  const pfad='/updates/mitwirkende/beispiel.webp'
  const abruf=(weg=pfad,method='GET')=>worker.fetch(new Request('https://mitte.de'+weg,{method,
    headers:{Cookie:'__Host-mitte-sitzung='+'a'.repeat(64),Authorization:'Test'}}),{},{})
  const quelle=t.mock.method(globalThis,'fetch',async(ziel,anfrage)=>{
    assert.equal(ziel,'https://mitte-os-staging-4ghk.onrender.com'+pfad)
    assert.equal(anfrage.headers,undefined)
    assert.equal(anfrage.redirect,'manual')
    return new Response(anfrage.method==='HEAD'?null:'Bild',{headers:{'Content-Type':'image/webp'}})
  })
  assert.equal((await abruf(pfad,'POST')).status,405)
  assert.equal((await abruf(pfad+'/anders')).status,404)
  assert.equal(quelle.mock.callCount(),0)
  const bild=await abruf(pfad+'?profil=123')
  assert.equal(await bild.text(),'Bild')
  assert.equal(bild.headers.get('Cache-Control'),'public, max-age=300')
  assert.equal((await abruf(pfad,'HEAD')).status,200)
  for (const antwort of [new Response('Anmeldung'),Response.redirect('https://example.org'),
    new Response('Privat',{headers:{'Content-Type':'image/webp','Set-Cookie':'Test'}}),
    new Response(null,{status:404}),null]) {
    quelle.mock.mockImplementation(async()=>{if (!antwort) throw new Error('Offline'); return antwort})
    const r=await abruf()
    assert.equal(r.status,antwort?.status===404?404:503)
    assert.equal(r.headers.get('Cache-Control'),'no-store')
    assert.equal(r.headers.has('Set-Cookie'),false)
    assert.equal(await r.text(),'')
  }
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

test('Jeder Film zeigt sein eigenes Titelbild, neue Filme zunächst die Landschaft',()=>{
  for (const [id,bild] of [['1PHm21A-qi4','/updates/film-04.jpg'],['Vm3iKtfdOWU','/updates/film-03.png'],['OHd31crdyTs','/updates/film-02.jpg'],
    ['zm8bHanrgQ0','/medien/mitte-os.png'],['abcdefghijk','/updates/tal.webp']]) {
    const seite=versionenHtml({...daten,versionen:[{...version,film:{id,titel:'Test'}}]})
    assert.ok(seite.includes('watch?v='+id+'"'))
    assert.ok(seite.includes('<img src="'+bild+'"'))
    assert.ok(readFileSync(new URL('../website'+bild,import.meta.url)).length>0)
  }
})

test('Die Reservefassung enthält die freigegebenen Versionen ohne interne Links',()=>{
  const seite=readFileSync(new URL('../website/updates/index.html',import.meta.url),'utf8')
  assert.match(seite,/id="v0-4"[\s\S]*Aktuelle Version[\s\S]*1PHm21A-qi4[\s\S]*film-04\.jpg[\s\S]*MITTE Video[\s\S]*id="v0-3"[\s\S]*Vm3iKtfdOWU[\s\S]*film-03\.png[\s\S]*id="v0-2"[\s\S]*id="v0-1"/)
  assert.doesNotMatch(seite,/<iframe|\/api\/bilder|\/os\/konto|Zugriff verwalten|\/os\/verbindungen/)
  const personen=[...seite.matchAll(/class="person" href="https:\/\/github.com\/([^"]+)"([^]*?)<\/a>/g)]
  assert.equal(personen.length,54)
  for (const nummer of [83,94,96]) assert.ok(seite.includes('mitte-os/pull/'+nummer+'"'))
  for (const [,konto,inhalt] of personen) {
    assert.ok(inhalt.includes('<img src="/updates/mitwirkende/'+konto.toLowerCase()+'.webp"'))
  }
})
