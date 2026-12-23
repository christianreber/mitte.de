import test from 'node:test'
import assert from 'node:assert/strict'
import worker from '../website/worker.mjs'

const start = 'https://mitte.de'
const aufruf = (pfad, optionen) => worker.fetch(new Request(start + pfad, optionen), {}, {})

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
