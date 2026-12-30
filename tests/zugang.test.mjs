import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../website/worker.mjs'

const start = 'https://mitte.de'
const aufruf = (pfad, optionen) => worker.fetch(new Request(start + pfad, optionen), {}, {})

test('Nur die bestätigte Raumseite erhält Zugriff auf Kamera, Mikrofon und Bildschirm', async t => {
  const weg = '/os/konferenz/12345678-0000-4000-8000-0123456789ab'
  const erlaubnis = 'camera=(self), microphone=(self), display-capture=(self), geolocation=(), payment=()'
  const headers = {'Content-Type': 'text/html; charset=utf-8', 'Permissions-Policy': erlaubnis}
  let status = 200
  t.mock.method(globalThis, 'fetch', async () => new Response('Inhalt', {status, headers}))
  const rechte = async pfad => (await aufruf(pfad)).headers.get('Permissions-Policy')
  assert.equal(await rechte(weg), erlaubnis)
  for (const pfad of [weg + '/mehr', '/os/konferenz/falsch', '/os/termine', '/api/termine']) {
    assert.match(await rechte(pfad), /camera=\(\), microphone=\(\)/)
  }
  status = 403
  assert.match(await rechte(weg), /camera=\(\)/)
  status = 200
  headers['Permissions-Policy'] = 'camera=*'
  assert.match(await rechte(weg), /camera=\(\)/)
  delete headers['Permissions-Policy']
  assert.match(await rechte(weg), /camera=\(\)/)
})

test('Nur versionierte Programmdateien bleiben im Browser und gehen ohne Sitzung an den Dienst',async t=>{
  const cache='private, max-age=31536000, immutable'
  const pfad='/os/speicher.js?v='+'a'.repeat(20)
  const headers={'Cache-Control':cache}
  const besuch=weg=>aufruf(weg,{headers:{Cookie:'__Host-mitte-sitzung='+'b'.repeat(64)}})
  t.mock.method(globalThis,'fetch',async(url,anfrage)=>{
    if (url.endsWith(pfad)) assert.equal(anfrage.headers.has('Cookie'),false)
    return new Response('Inhalt',{headers})
  })
  assert.equal((await besuch(pfad)).headers.get('Cache-Control'),cache)
  for (const weg of ['/os/speicher.js','/os/aufgaben','/api/stand','/api/bilder/123456789abced01?v='+'a'.repeat(20)]) {
    assert.match((await besuch(weg)).headers.get('Cache-Control'),/no-store/)
  }
  headers['Set-Cookie']='test=1'
  assert.match((await besuch(pfad)).headers.get('Cache-Control'),/no-store/)
})

for (const pfad of ['/os/konto/benachrichtigungen','/os/konto/sicherheit','/os/verbindungen']) {
  test('Datenschutz führt über die Anmeldung zu '+pfad,async t=>{
    const anmeldung='/anmelden?weiter='+encodeURIComponent(pfad)
    t.mock.method(globalThis,'fetch',async ziel=>{
      assert.equal(ziel,'https://mitte-os-staging-4ghk.onrender.com'+pfad)
      return new Response(null,{status:303,headers:{Location:anmeldung}})
    })
    const antwort=await aufruf(pfad)
    assert.equal(antwort.status,303)
    assert.equal(antwort.headers.get('Location'),anmeldung)
    assert.match(antwort.headers.get('Cache-Control'),/no-store/)
  })
}

test('Alte Registrierungsformulare und der letzte Schritt sind gesperrt', async () => {
  for (const weg of ['/registrieren', '/registrieren/', '/registrieren?weiter=/os/', '/registrieren/abschliessen']) {
    assert.equal((await aufruf(weg, {method: 'POST', headers: {Origin: start}})).status, 403)
  }
  assert.equal((await aufruf('/registrieren/abschliessen')).status, 403)
})

test('Schreibzugriffe brauchen die richtige Herkunft', async () => {
  for (const headers of [{}, {Origin: 'null'}, {Origin: 'https://example.org'}]) {
    assert.equal((await aufruf('/anmelden', {method: 'POST', headers})).status, 403)
    assert.equal((await aufruf('/api/stand', {method: 'PUT', headers})).status, 403)
  }
})

test('Private Anfragen übertragen nur die vorgesehenen Daten und bleiben ungepuffert', async t => {
  const sitzung = '__Host-mitte-sitzung=' + 'a'.repeat(64)
  t.mock.method(globalThis, 'fetch', async (ziel, optionen) => {
    assert.equal(ziel, 'https://mitte-os-staging-4ghk.onrender.com/api/stand?seit=2')
    assert.equal(optionen.headers.get('Origin'), new URL(ziel).origin)
    assert.equal(optionen.redirect, 'manual')
    assert.equal(optionen.method, 'PUT')
    assert.equal(optionen.headers.get('Cookie'), sitzung)
    assert.equal(optionen.headers.get('X-Mitte-Profil'), '3')
    assert.equal(optionen.headers.get('Authorization'), null)
    assert.equal(await new Response(optionen.body).text(), '{}')
    return new Response('{}')
  })
  const r = await aufruf('/api/stand?seit=2', {method: 'PUT', body: '{}', headers: {
    Cookie: 'anderer=1; ' + sitzung, 'X-Mitte-Profil': '3', Origin: start, Authorization: 'Test'
  }})
  assert.equal(r.status, 200)
  assert.match(r.headers.get('Cache-Control'), /no-store/)
})

test('Anmeldung behält einzelne Cookies und bleibt unter mitte.de', async t => {
  const headers = new Headers({Location: '/os/'})
  headers.append('Set-Cookie', '__Host-mitte-anmeldung=; Secure; Path=/; Max-Age=0')
  headers.append('Set-Cookie', '__Host-mitte-sitzung=test; Secure; Path=/; HttpOnly')
  t.mock.method(globalThis, 'fetch', async ziel => {
    assert.equal(new URL(ziel).hostname, 'mitte-os-staging-4ghk.onrender.com')
    return new Response(null, {status: 303, headers})
  })
  const r = await aufruf('/zweiter-faktor', {method: 'POST', headers: {Origin: start}})
  assert.equal(r.headers.get('Location'), '/os/')
  assert.equal(r.headers.getSetCookie().length, 2)
  headers.set('Location', '//example.org')
  assert.equal((await aufruf('/os/')).status, 503)
})

test('Nur eine bestätigte Sitzung bekommt den frühen Einstieg und die passende Skriptfreigabe',async t=>{
  const {createHash}=await import('node:crypto')
  let id=0
  t.mock.method(globalThis,'fetch',async()=>Response.json({id}))
  const umgebung={ASSETS:{fetch:async()=>new Response('<head><link rel="stylesheet"></head>')}}
  const vorher=globalThis.HTMLRewriter
  t.after(()=>{if (vorher) globalThis.HTMLRewriter=vorher; else delete globalThis.HTMLRewriter})
  globalThis.HTMLRewriter=class {
    anfang=''
    on(ort,regel) {
      if (ort==='head') regel.element({prepend:(text)=>{this.anfang=text}})
      return this
    }
    transform(){return new Response(this.anfang)}
  }
  const headers={Cookie:'__Host-mitte-sitzung='+'d'.repeat(64)}
  const laden=pfad=>worker.fetch(new Request(start+pfad,{headers}),umgebung,{})
  assert.equal(await (await laden('/')).text(),'')
  id=7
  assert.equal(await (await laden('/bibliothek/')).text(),'')
  const antwort=await laden('/')
  assert.equal(antwort.headers.get('Cache-Control'),'private, no-store')
  const skript=(await antwort.text()).match(/^<script>(.*)<\/script>$/)[1]
  assert.match(skript,/!location.hash&&!location.search/)
  const hash=createHash('sha256').update(skript).digest('base64')
  assert.ok(antwort.headers.get('Content-Security-Policy').includes("'sha256-"+hash+"'"))
})

test('Passkey und App-Code bleiben getrennt und auf die eigene Umgebung beschränkt', async t => {
  const anmeldung = '__Host-mitte-anmeldung=' + 'a'.repeat(64)
  const passkey = '__Host-mitte-passkey=' + 'b'.repeat(64)
  const fremd = '__Host-mitte-test-passkey=' + 'c'.repeat(64)
  t.mock.method(globalThis, 'fetch', async (ziel, optionen) => {
    assert.equal(optionen.headers.get('Cookie'), anmeldung + '; ' + passkey)
    return new Response(null, {status: 204})
  })
  const r = await aufruf('/zweiter-faktor', {method: 'POST', headers: {
    Cookie: [anmeldung, passkey, fremd].join('; '), Origin: start
  }})
  assert.equal(r.status, 204)
})
test('Nur MCP-Routen erhalten ihre eigene Autorisierung, die Browser-Sitzung bleibt getrennt',async t=>{
  const daten={Authorization:'Bearer Beispiel',Cookie:'__Host-mitte-sitzung='+'d'.repeat(64),Accept:'application/json, text/event-stream'}
  const weiter=t.mock.method(globalThis,'fetch',async(url,{headers})=>{
    if (url.endsWith('/oauth/freigabe')) {
      assert.equal(headers.get('Authorization'),null)
      assert.ok(headers.has('Cookie'))
      return new Response(null,{status:303,headers:{Location:'https://ki.example.org/antwort?iss='+encodeURIComponent(start)}})
    }
    assert.ok(!headers.has('Cookie'))
    assert.equal(headers.get('Authorization'),daten.Authorization)
    assert.equal(headers.get('Accept'),daten.Accept)
    return Response.json({})
  })
  for (const pfad of ['/mcp','/oauth/token','/oauth/register','/oauth/revoke']) {
    assert.equal((await aufruf(pfad,{method:'POST',headers:daten})).status,200)
    assert.equal((await aufruf(pfad,{method:'POST',headers:{...daten,Origin:'https://fremd.example.org'}})).status,403)
  }
  for (const pfad of ['/.well-known/oauth-authorization-server','/.well-known/oauth-protected-resource/mcp']) {
    assert.equal((await aufruf(pfad,{headers:daten})).status,200)
  }
  assert.equal((await aufruf('/oauth/freigabe',{method:'POST',headers:daten})).status,403)
  assert.equal((await aufruf('/oauth/freigabe',{method:'POST',headers:{...daten,Origin:start}})).status,303)
  assert.equal(weiter.mock.callCount(),7)
})

test('Fehlerseite hilft beim Weitergehen und bleibt privat',async t=>{
  const ASSETS={fetch:()=>new Response(null,{status:404})}
  t.mock.method(globalThis,'fetch',async()=>Response.json({id:1}))
  for (const mitKonto of [false,true]) {
    const r=await worker.fetch(new Request(start+'/fehlt', {headers:{Accept:'text/html',
      Cookie:mitKonto?'__Host-mitte-sitzung='+'a'.repeat(64):''}}),{ASSETS},{})
    assert.equal(r.status,404)
    assert.match(r.headers.get('Cache-Control'),/no-store/)
    const seite=await r.text()
    assert.equal(seite.includes('Zum Dashboard'),mitKonto)
    assert.match(seite,/Zur Bibliothek/)
  }
})

test('Nur die Weiterleitung setzt die Herkunft. Der Uploadbeleg gilt nur für die Bewerbung',async t=>{
  t.mock.method(globalThis,'fetch',async (ziel,{headers})=>{
    assert.equal(headers.get('X-Mitte-Herkunft'),'intern')
    assert.equal(headers.get('X-Mitte-Besucher'),'192.0.2.1')
    assert.equal(headers.get('X-Mitte-Bewerbung'),ziel.endsWith('/einreichen')?'beleg':null)
    return new Response('OK')
  })
  for (const pfad of ['/api/bewerben/einreichen','/mcp','/gesundheit']) {
    const r=await worker.fetch(new Request(start+pfad,{headers:{'X-Mitte-Herkunft':'fremd',
      'X-Mitte-Besucher':'fremd','CF-Connecting-IP':'192.0.2.1','X-Mitte-Bewerbung':'beleg'}}),{MITTE_WEITERLEITUNG:'intern'},{})
    assert.equal(r.status,200)
  }
})

test('Datenschutz und Impressum übernehmen dieselbe Anschrift erst bei der Auslieferung', async t => {
  const vorher = globalThis.HTMLRewriter
  t.after(() => { if (vorher) globalThis.HTMLRewriter = vorher; else delete globalThis.HTMLRewriter })
  const zeilen = []
  globalThis.HTMLRewriter = class {
    on(ort, regel) {
      if (ort === '[data-anschrift]') regel.element({
        append(wert, optionen) {
          if (optionen?.html) assert.equal(wert, '<br>')
          else zeilen.push(wert)
          return this
        }
      })
      return this
    }
    transform(antwort) { return antwort }
  }
  const umgebung = {ASSETS: {fetch: async () => new Response('Seite')}, MITTE_ANSCHRIFT: 'Musterweg 1\nMusterstadt'}
  for (const weg of ['/datenschutz/', '/impressum/', '/bibliothek/']) {
    await worker.fetch(new Request(start + weg), umgebung, {})
    assert.deepEqual(zeilen.splice(0), weg === '/bibliothek/' ? [] : ['Musterweg 1', 'Musterstadt'])
  }
})

test('Die iPhone-App erhält nur ihre eigenen Zugänge und sendet niemals Cookies',async t=>{
  const ursprung=start
  const cookie='__Host-mitte-sitzung='+'d'.repeat(64)
  const kopf={Cookie:cookie,Authorization:'Bearer Beispiel','X-Mitte-Build':'120',
    'Idempotency-Key':'93dd7900-f971-4df3-8540-6a36cd3578b2','X-Mitte-Profil':'8','Mcp-Method':'tools/list'}
  const pfad='/api/v1/tasks/921c3aea-a346-4593-b222-b9acdc52b739/status'
  const weiter=t.mock.method(globalThis,'fetch',async(url,{headers})=>{
    if (url.endsWith('auth/authorize')) {
      assert.equal(headers.get('Cookie'),cookie)
      assert.equal(headers.get('Authorization'),null)
      assert.equal(headers.get('X-Mitte-Build'),null)
      return new Response(null,{status:303,headers:{Location:'/api/v1/auth/callback?code=beispiel'}})
    }
    for (const name of ['Authorization','X-Mitte-Build','Idempotency-Key']) assert.equal(headers.get(name),kopf[name])
    for (const name of ['Cookie','X-Mitte-Profil','Mcp-Method']) assert.equal(headers.get(name),null)
    return Response.json({code:'APP_UPDATE_REQUIRED'},{status:403,headers:{'Set-Cookie':'unzulässig=1'}})
  })
  const anfrage=(weg,method,headers=kopf)=>aufruf(weg,{method,headers})
  const antwort=await anfrage(pfad,'PUT')
  assert.equal(antwort.status,403)
  assert.equal((await antwort.json()).code,'APP_UPDATE_REQUIRED')
  assert.equal(antwort.headers.get('Set-Cookie'),null)
  assert.match(antwort.headers.get('Cache-Control'),/no-store/)
  await anfrage('/api/v1/me','GET')
  await anfrage('/api/v1/home/read','PUT')
  await anfrage('/api/v1/auth/token','POST')
  const browser=await anfrage('/api/v1/auth/authorize','POST',{...kopf,Origin:ursprung})
  assert.equal(browser.headers.get('Location'),'/api/v1/auth/callback?code=beispiel')
  assert.equal((await anfrage(pfad,'PUT',{...kopf,Origin:'https://example.org'})).status,403)
  assert.equal((await anfrage('/api/v1/auth/authorize','POST')).status,403)
  assert.equal((await anfrage('/api/v1/stand','GET')).status,404)
  assert.equal((await anfrage('/api/v1/me','PUT')).status,404)
  for (const name of ['Authorization','X-Mitte-Build','Content-Type','Idempotency-Key']) {
    const doppelt=new Headers(kopf)
    doppelt.set(name,kopf[name]||'application/json')
    doppelt.append(name,doppelt.get(name))
    assert.equal((await anfrage(pfad,'PUT',doppelt)).status,400)
  }
  assert.equal(weiter.mock.callCount(),5)
})
