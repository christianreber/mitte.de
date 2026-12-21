// Beide Hostnamen verwenden dieselben statischen Dateien und eine gemeinsame Hauptadresse.
export default {
  async fetch(anfrage, umgebung) {
    const url = new URL(anfrage.url)
    if (url.protocol === 'http:' || url.hostname === 'www.mitte.de') {
      url.protocol = 'https:'
      url.host = 'mitte.de'
      url.port = ''
      return Response.redirect(url.href, 308)
    }

    const datei = await umgebung.ASSETS.fetch(anfrage)
    const antwort = new Response(datei.body, datei)
    antwort.headers.set('X-Content-Type-Options', 'nosniff')
    antwort.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
    antwort.headers.set('Content-Security-Policy', "default-src 'self'; frame-src https://www.youtube-nocookie.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'")
    return antwort
  }
}
