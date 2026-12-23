import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../website/worker.mjs'

const abruf = (url, method = 'GET') => worker.fetch(new Request(url, {method}), {
  ASSETS: {fetch: async () => new Response('Inhalt')}
}, {})

test('Startseite, www und Arbeitsbereich liefern dieselben Schutzregeln über HTTPS', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('Anmeldung', {headers: {
    'X-Render-Origin-Server': 'Render', 'Rndr-Id': 'Test', 'Content-Security-Policy': "default-src 'self'"
  }}))
  const start = await abruf('https://mitte.de/', 'HEAD')
  const weiter = await abruf('https://www.mitte.de/os/?test=1')
  assert.equal(weiter.status, 308)
  assert.equal(weiter.headers.get('Location'), 'https://mitte.de/os/?test=1')
  assert.equal((await abruf('http://mitte.de/')).headers.has('Strict-Transport-Security'), false)
  const os = await abruf('https://mitte.de/os/')
  assert.equal(os.headers.get('Content-Security-Policy'), "default-src 'self'")
  assert.equal(os.headers.has('X-Render-Origin-Server'), false)
  assert.equal(os.headers.has('Rndr-Id'), false)
  for (const {headers} of [start, weiter, os, await abruf('https://mitte.de/registrieren', 'POST')]) {
    assert.equal(headers.get('Strict-Transport-Security'), 'max-age=31536000')
    assert.equal(headers.get('Permissions-Policy'), 'camera=(), microphone=(), geolocation=(), payment=()')
    assert.equal(headers.get('Cross-Origin-Opener-Policy'), 'same-origin')
    assert.equal(headers.get('Cross-Origin-Resource-Policy'), 'same-origin')
    assert.equal(headers.get('X-Frame-Options'), 'DENY')
  }
})

test('E-Mail-Bilder und öffentliche Linkvorschauen bleiben einbettbar', async () => {
  for (const pfad of ['medien/favicon.png', 'medien/mitte-os.png', 'medien/mitte.png', 'bibliothek/begegnung.webp']) {
    const r = await abruf('https://mitte.de/' + pfad)
    assert.equal(r.headers.get('Cross-Origin-Resource-Policy'), 'cross-origin')
  }
})

test('Der Sicherheitskontakt ist als Text abrufbar und hat ein überprüfbares Ablaufdatum', async () => {
  const url = 'https://mitte.de/.well-known/security.txt'
  const r = await worker.fetch(new Request(url), {}, {})
  assert.equal(r.status, 200)
  assert.equal(r.headers.get('Content-Type'), 'text/plain; charset=utf-8')
  const inhalt = await r.text()
  assert.match(inhalt, /^Contact: mailto:christian@mitte\.de$/m)
  assert.ok(inhalt.includes('Canonical: ' + url + '\n'))
  const ablauf = Date.parse(inhalt.match(/^Expires: (.+)$/m)[1])
  assert.ok(ablauf > Date.now(), 'Bitte den Kontakt prüfen und security.txt aktualisieren.')
  assert.equal(await (await abruf(url, 'HEAD')).text(), '')
  assert.equal((await abruf(url, 'POST')).status, 405)
})
