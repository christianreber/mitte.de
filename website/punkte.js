// Eine unsichtbare Textschablone bestimmt die Lage der einzelnen Punkte.
async function punktbild() {
  const leinwand = document.querySelector('canvas')
  const ersatz = document.querySelector('.ersatz')
  const bild = leinwand.getContext('2d')
  if (!bild) return
  await document.fonts.load('870 100px Geist')
  let breite, hoehe, punkte, reichweite
  let maus = null
  let naechstesBild

  function aufbauen() {
    breite = leinwand.clientWidth
    hoehe = leinwand.clientHeight
    if (!breite || !hoehe) return
    const faktor = Math.min(2, devicePixelRatio)
    leinwand.width = breite * faktor
    leinwand.height = hoehe * faktor
    bild.setTransform(faktor,0,0,faktor,0,0)
    const raster = Math.max(3.2, breite / 188)
    reichweite = Math.min(126, breite * .16)
    const maske = document.createElement('canvas')
    maske.width = breite
    maske.height = hoehe
    const text = maske.getContext('2d')
    const groesse = Math.min(breite * (breite < 760 ? .282 : .228), hoehe * .59)
    text.font = '870 ' + groesse + 'px Geist'
    text.letterSpacing = -.025 * groesse + 'px'
    const wort = 'MITTE.'
    const masse = text.measureText(wort)
    const mitte = hoehe * .456
    text.fillText(wort, (breite - masse.actualBoundingBoxRight + masse.actualBoundingBoxLeft) / 2,
      mitte + masse.actualBoundingBoxAscent / 2)
    const pixel = text.getImageData(0,0,breite,hoehe).data
    punkte = []
    // Ein fester Startwert hält das Muster beim Größenwechsel stabil.
    let zahl = 37
    function zufall() {
      zahl = zahl * 16807 % 2147483647
      return zahl / 2147483647
    }
    const schwarz = ['#19191b','#171719','#27262a','#292525','#464240']
    const rot = ['#ad2814','#ec4f26','#c7381e','#af2a19','#eb6232']
    const gold = ['#e99022','#ffab32','#efa12d','#fac34a','#db8523']
    function punkt(x,y,r,farbe,alpha) {
      punkte.push({x,y,r,farbe,alpha,dx:0,dy:0})
    }
    for (let y = mitte; y < hoehe + raster; y += raster) {
      for (const yy of y === mitte ? [y] : [y, 2 * mitte - y]) {
        for (let x = (breite / 2) % raster; x < breite; x += raster) {
          const index = 4 * (Math.floor(yy) * breite + Math.floor(x))
          const innen = pixel[index+3] > 128
          const t = x / breite + .064 * Math.sin(yy/hoehe * 8 + x / breite * 4) + (zufall()-.5) * .12
          const farben = t < .41 ? schwarz : t < .65 ? rot : gold
          const farbe = farben[Math.floor(zufall()*farben.length)]
          if (innen) {
            punkt(x,yy,raster * (.38 + .108 * zufall()),farbe,1)
          } else {
            const abstand = Math.abs(yy - mitte) / hoehe
            if (zufall() < .08 + .055 * Math.cos(x/breite * 15 + yy / hoehe * 8)) {
              punkt(x + (zufall() - .5) * raster,yy + (zufall() - .5) * raster,
                raster * (.08 + zufall() * .29),farbe,(1 - abstand * 1.54) * (.25 + zufall() * .75))
            }
          }
        }
      }
    }
    vormerken()
  }

  function vormerken() {
    if (!naechstesBild) naechstesBild = requestAnimationFrame(zeichnen)
  }

  function zeichnen() {
    naechstesBild = null
    bild.clearRect(0,0,breite,hoehe)
    let bewegt = false
    for (const p of punkte) {
      const x = maus ? p.x - maus.x : 0
      const y = maus ? p.y - maus.y : 0
      const abstand = Math.sqrt(x*x+y*y) || 1
      const kraft = 1.8 * Math.max(0, 1 - abstand / reichweite) ** 2
      const dx = x * kraft - p.dx
      const dy = y * kraft - p.dy
      if (Math.abs(dx) + Math.abs(dy) > .05) {
        bewegt = true
        p.dx += dx * .23
        p.dy += dy * .23
      } else {
        p.dx = x * kraft
        p.dy = y * kraft
      }
      bild.globalAlpha = p.alpha
      bild.fillStyle = p.farbe
      bild.beginPath()
      bild.arc(p.x+p.dx,p.y+p.dy,p.r,0,2*Math.PI)
      bild.fill()
    }
    if (!ersatz.hidden) ersatz.hidden = true
    if (bewegt) naechstesBild = requestAnimationFrame(zeichnen)
  }
  new ResizeObserver(aufbauen).observe(leinwand)
  function beruehren(e) {
    if (bewegungReduziert.matches) return
    maus = {x:e.offsetX, y:e.offsetY}
    vormerken()
  }
  function loslassen() {
    maus = null
    vormerken()
  }
  leinwand.addEventListener('pointerdown', beruehren)
  leinwand.addEventListener('pointermove', beruehren)
  leinwand.addEventListener('pointerleave', loslassen)
  leinwand.addEventListener('pointercancel', loslassen)
  bewegungReduziert.addEventListener('change', loslassen)
}
punktbild()
