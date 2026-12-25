// Veröffentlichung über die Cloudflare-Schnittstelle. Ohne Freigabe nur lokal prüfen.
import {readFile,readdir} from 'node:fs/promises'
import {extname} from 'node:path'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'

const wurzel=new URL('../website/',import.meta.url)
const module=['worker.mjs','updates/ausgabe.mjs']
const typen={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',
  csv:'text/csv; charset=utf-8',txt:'text/plain; charset=utf-8',xml:'application/xml',svg:'image/svg+xml',
  webp:'image/webp',jpg:'image/jpeg',ico:'image/x-icon',png:'image/png',woff2:'font/woff2'}
const einstellungen={
  main_module:module[0],compatibility_date:'2026-12-19',compatibility_flags:[],
  keep_bindings:['plain_text','secret_text'],
  observability:{enabled:true,head_sampling_rate:0.01,redact_query_string:true,
    logs:{enabled:true,invocation_logs:true,persist:true,head_sampling_rate:0.01},
    traces:{enabled:true,persist:true,head_sampling_rate:0.01}}
}

export async function paket() {
  const ignorieren=(await readFile(new URL('.assetsignore',wurzel),'utf8')).trim().split(/\r?\n/)
  const manifest={},daten=new Map()
  async function sammeln(weg) {
    for (const eintrag of await readdir(new URL(weg,wurzel),{withFileTypes:true})) {
      const pfad=weg+eintrag.name
      if (ignorieren.includes(pfad) || ignorieren.includes(eintrag.name)) continue
      if (eintrag.name.startsWith('.') || eintrag.isSymbolicLink()) throw new Error('Unzulässige Datei.')
      if (eintrag.isDirectory()) {await sammeln(pfad+'/'); continue}
      const endung=extname(pfad).slice(1),typ=typen[endung]
      if (!typ || !eintrag.isFile()) throw new Error('Unbekannter Dateityp.')
      const inhalt=await readFile(new URL(pfad,wurzel))
      const hash=createHash('sha256').update(inhalt).update(endung).digest('hex').slice(0,32)
      manifest['/'+pfad]={hash,size:inhalt.length}
      daten.set(hash,new Blob([inhalt.toString('base64')],{type:typ}))
    }
  }
  await sammeln('')
  return {manifest,daten}
}

export async function veroeffentlichen(api) {
  const {manifest,daten}=await paket()
  const weg='/workers/scripts/mitte-de'
  const {bindings}=await api(weg+'/settings')
  const statistik=bindings.find(b=>b.name==='AUFRUFE' && b.type==='d1')
  if (!statistik?.id || !bindings.some(b=>b.name==='MITTE_ANSCHRIFT') ||
      bindings.some(b=>!['assets','d1','secret_text','plain_text'].includes(b.type) ||
        (b.type==='d1' && b.name!=='AUFRUFE') || (b.type==='assets' && b.name!=='ASSETS'))) {
    throw new Error('Die Cloudflare-Bindungen vor der Freigabe prüfen.')
  }
  const sitzung=await api(weg+'/assets-upload-session','POST',JSON.stringify({manifest}))
  let jwt=sitzung.jwt
  for (const gruppe of sitzung.buckets) {
    const formular=new FormData()
    for (const hash of gruppe) formular.append(hash,daten.get(hash),hash)
    const r=await api('/workers/assets/upload?base64=true','POST',formular,sitzung.jwt)
    jwt=r.jwt
  }
  if (!jwt) throw new Error('Dateiübertragung unvollständig.')
  const formular=new FormData()
  for (const pfad of module) {
    formular.append(pfad,new Blob([await readFile(new URL(pfad,wurzel))],{type:'application/javascript+module'}),pfad)
  }
  formular.append('metadata',JSON.stringify({...einstellungen,assets:{jwt,config:{run_worker_first:true}},
    bindings:[{name:'ASSETS',type:'assets'},{name:'AUFRUFE',type:'d1',id:statistik.id}]}))
  await api(weg,'PUT',formular)
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const {GITHUB_REF,GITHUB_REPOSITORY,GITHUB_EVENT_NAME,CLOUDFLARE_KONTO,CLOUDFLARE_TOKEN}=process.env
  if (process.argv[2]!=='--freigeben') {
    console.log(Object.keys((await paket()).manifest).length,'öffentliche Dateien geprüft.')
  } else {
    if (GITHUB_REF!=='refs/heads/main' || GITHUB_EVENT_NAME!=='workflow_dispatch' ||
        GITHUB_REPOSITORY!=='christianreber/mitte.de' || !/^[a-f0-9]{32}$/.test(CLOUDFLARE_KONTO) ||
        !CLOUDFLARE_TOKEN) throw new Error('Freigabe oder Zugang fehlt.')
    await veroeffentlichen(async (weg,method='GET',body,token=CLOUDFLARE_TOKEN)=>{
      const r=await fetch('https://api.cloudflare.com/client/v4/accounts/'+CLOUDFLARE_KONTO+weg,{
        method,body,redirect:'error',headers:{Authorization:'Bearer '+token,
          ...(typeof body==='string'?{'Content-Type':'application/json'}:{})}})
      if (!r.ok) throw new Error('Cloudflare meldet HTTP '+r.status)
      const antwort=await r.json()
      if (!antwort.success) throw new Error('Übertragung fehlgeschlagen.')
      return antwort.result
    })
  }
}
