// Kleine Ausgaben der vorhandenen Bilder. Die Originale bleiben unverändert.
import {readFileSync, mkdirSync, writeFileSync, statSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'

const quellen=JSON.parse(readFileSync(new URL('quellen.json',import.meta.url)))
const ordner=fileURLToPath(new URL('../website/bibliothek/bilder/',import.meta.url))
const klein=join(ordner,'klein')
mkdirSync(klein,{recursive:true})
const breiten={}
let vorher=0,nachher=0
for (const datei of new Set(quellen.map(q=>q.bild.datei))) {
  if (!/^[\w-]+\.(jpg|webp|png)$/.test(datei)) throw new Error('Bildname prüfen')
  const eingang=join(ordner,datei)
  const groesse=statSync(eingang).size
  vorher+=groesse
  let mobil=groesse
  const breite=Number(execFileSync('sips',['-g','pixelWidth',eingang],{encoding:'utf8'}).match(/pixelWidth: (\d+)/)[1])
  for (const ziel of [420,840]) {
    if (breite<=ziel || groesse<24000) continue
    const daten=execFileSync('cwebp',['-quiet','-q','82','-resize',String(ziel),'0',eingang,'-o','-'])
    if (daten.length>=groesse*.9) continue
    breiten[datei]=breite
    mobil=Math.min(mobil,daten.length)
    writeFileSync(join(klein,datei+'.'+ziel+'.webp'),daten)
  }
  nachher+=mobil
}
writeFileSync(new URL('breiten.json',import.meta.url),JSON.stringify(breiten,null,2)+'\n')
console.log('Alle Originale und kleinste Ausgaben in Byte',vorher,nachher)
