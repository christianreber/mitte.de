// Der lokale Worker verwendet eine eigene, nur bis zum Beenden bestehende D1-Datenbank.
const { Miniflare, convertV4MiniflareOptions } = require('miniflare')
const { execFileSync } = require('node:child_process')
const path = require('node:path')

async function starten() {
  const basis = path.resolve(__dirname, '..')
  const befehle = execFileSync('python3', ['-B', 'auswertung/aufrufe.py', '--startwerte'], {
    cwd: basis, encoding: 'utf8'
  })
  const vorschau = new Miniflare(convertV4MiniflareOptions({
    host: '127.0.0.1', port: 4320, cf: false,
    workers: [{
      name: 'mitte-de',
      modules: true,
      scriptPath: path.join(basis, 'website/worker.mjs'),
      compatibilityDate: '2026-12-19',
      d1Databases: { AUFRUFE: 'lokale-statistik' },
      assets: {
        directory: path.join(basis, 'website'), binding: 'ASSETS',
        run_worker_first: true, routerConfig: { has_user_worker: true },
        assetConfig: { html_handling: 'auto-trailing-slash' }
      }
    }]
  }))
  try {
    const db = await vorschau.getD1Database('AUFRUFE', 'mitte-de')
    const sql = befehle.replace(/^--.*$/gm, '').trim()
    for (const anweisung of sql.split(';')) {
      if (anweisung.trim()) await db.prepare(anweisung).run()
    }
    console.log('Lokaler Test mit eigenen Zählern unter http://127.0.0.1:4320/statistik/?stand')
    for (const signal of ['SIGINT', 'SIGTERM']) {
      process.once(signal, () => vorschau.dispose().catch(console.error))
    }
  } catch (fehler) {
    await vorschau.dispose()
    throw fehler
  }
}

starten().catch(fehler => {
  console.error(fehler)
  process.exitCode = 1
})
