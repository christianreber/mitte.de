import test from 'node:test'
import assert from 'node:assert/strict'
import {paket,veroeffentlichen} from '../betrieb/website.mjs'

test('Nur öffentliche Dateien, beide Module, vorhandene Bindungen und vollständige Übertragung',async()=>{
  const {manifest}=await paket()
  for (const pfad of ['/index.html','/bibliothek/index.html','/fehler.css']) assert.ok(manifest[pfad])
  assert.ok(!Object.keys(manifest).some(p=>p.endsWith('.mjs') || p.includes('/.')))
  const aufrufe=[]
  await veroeffentlichen(async (weg,art,daten,token)=>{
    aufrufe.push(weg)
    if (weg.endsWith('/settings')) return {bindings:[{name:'AUFRUFE',type:'d1',id:'beispiel'},{name:'MITTE_ANSCHRIFT',type:'plain_text',text:'ausgeschlossen'}]}
    if (weg.endsWith('/assets-upload-session')) return {jwt:'anfang',buckets:[[manifest['/index.html'].hash]]}
    if (weg.includes('/assets/upload')) {
      assert.equal(token,'anfang')
      assert.equal(daten.get(manifest['/index.html'].hash).type,'text/html; charset=utf-8')
      return {jwt:'fertig'}
    }
    assert.equal(art,'PUT')
    assert.ok(daten.has('worker.mjs') && daten.has('updates/ausgabe.mjs'))
    const m=JSON.parse(daten.get('metadata'))
    assert.equal(m.assets.jwt,'fertig')
    assert.equal(m.assets.config.run_worker_first,true)
    assert.ok(!daten.get('metadata').includes('ausgeschlossen'))
    assert.ok(m.keep_bindings.includes('secret_text'))
    assert.equal(m.bindings[1].id,'beispiel')
  })
  assert.equal(aufrufe.length,4)
  await assert.rejects(veroeffentlichen(async()=>({bindings:[]})),/Bindungen/)
})
