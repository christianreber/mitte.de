// Nur die Zahlen ersetzen. Scrollposition und Tastaturfokus bleiben erhalten.
let laeuft = false
async function aktualisieren() {
  if (document.hidden || laeuft) return
  laeuft = true
  try {
    const antwort = await fetch('/statistik/?stand', {cache: 'no-store', signal: AbortSignal.timeout(10000)})
    if (!antwort.ok) return
    const neu = new DOMParser().parseFromString(await antwort.text(), 'text/html')
    const zeit = neu.querySelector('.ueberblick p time')?.dateTime
    if (!zeit || Date.parse(zeit) < Date.parse(document.querySelector('.ueberblick p time').dateTime)) return
    const teile = ['.ueberblick', 'tbody', '.anmerkung']
    if (teile.every(teil => neu.querySelector(teil))) {
      for (const teil of teile) document.querySelector(teil).replaceWith(neu.querySelector(teil))
    }
  } catch {
    // Bei einer unterbrochenen Verbindung bleibt der letzte Stand lesbar.
  } finally {
    laeuft = false
  }
}

setInterval(aktualisieren, 60_000)
document.addEventListener('visibilitychange', aktualisieren)
window.addEventListener('pageshow', ereignis => {
  if (ereignis.persisted) aktualisieren()
})
