// Die Wortmarke sitzt direkt im Punktraster. Alle Maße sind ganze Rasterzellen.
function wortmarke(zeilen) {
  const abstand = Math.max(1, Math.round(zeilen * .06))
  const stamm = Math.round(zeilen * .26)
  const balken = Math.round(zeilen * .23)
  const breiteM = Math.round(zeilen * 1.12)
  const breiteT = stamm + 2 * Math.round(zeilen * .29)
  const breiteE = Math.round(zeilen * .74)
  const spalten = breiteM + stamm + 2 * breiteT + breiteE + balken + 5 * abstand
  const maske = Array.from({length: zeilen}, () => new Uint8Array(spalten))

  for (let y = 0; y < zeilen; y++) {
    const reihe = maske[y]
    // Die beiden Schrägen des M spiegeln sich an der Mittelachse.
    for (let x = 0; x < breiteM; x++) {
      const rand = Math.min(x, breiteM - 1 - x) + .5
      const versatz = (y + .5) * .32
      if (rand < stamm || (rand >= .13 * zeilen + versatz && rand < .35 * zeilen + versatz)) {
        reihe[x] = 1
      }
    }
    let links = breiteM + abstand
    reihe.fill(1, links, links + stamm)
    links += stamm + abstand
    // Nur im Querbalken die Lücke zwischen den beiden T schließen.
    if (y < balken) reihe.fill(1, links + breiteT, links + breiteT + abstand)
    for (let t = 0; t < 2; t++) {
      const einzug = y < balken ? 0 : (breiteT - stamm) / 2
      reihe.fill(1, links + einzug, links + breiteT - einzug)
      links += breiteT + abstand
    }
    const mitte = Math.floor((zeilen - balken) / 2)
    const laenge = y < balken || y >= zeilen - balken ? breiteE
      : y >= mitte && y < mitte + balken ? Math.round(breiteE * .9) : stamm
    reihe.fill(1, links, links + laenge)
    // Der quadratische Punkt schließt bündig mit dem unteren Balken des E ab.
    if (y >= zeilen - balken) reihe.fill(1, spalten - balken)
  }
  return maske
}

function punktbild() {
  const leinwand = document.querySelector('canvas')
  const ersatz = document.querySelector('.ersatz')
  const bild = leinwand.getContext('2d')
  if (!bild) return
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
    const wortbreite = Math.min(breite * (breite < 760 ? .888 : .718), hoehe * 1.86)
    const zeilen = Math.max(12, Math.round(wortbreite / (4.38 * Math.max(3.2, breite / 188))))
    const maske = wortmarke(zeilen)
    const raster = wortbreite / maske[0].length
    const links = (breite - wortbreite + raster) / 2
    const mitte = hoehe * .456
    const oben = mitte - (zeilen - 1) * raster / 2
    reichweite = Math.min(126, breite * .16)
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
    for (let z = -Math.ceil(oben / raster); oben + z * raster < hoehe + raster; z++) {
      const y = oben + z * raster
      for (let s = -Math.ceil(links / raster); links + s * raster < breite; s++) {
        const x = links + s * raster
        const t = x / breite + .064 * Math.sin(y/hoehe * 8 + x / breite * 4) + (zufall()-.5) * .12
        const farben = t < .41 ? schwarz : t < .65 ? rot : gold
        const farbe = farben[Math.floor(zufall()*farben.length)]
        if (maske[z]?.[s]) {
          punkt(x,y,raster * (.38 + .108 * zufall()),farbe,1)
        } else if (zufall() < .08 + .055 * Math.cos(x/breite * 15 + y / hoehe * 8)) {
          const abstand = Math.abs(y - mitte) / hoehe
          punkt(x + (zufall() - .5) * raster,y + (zufall() - .5) * raster,
            raster * (.08 + zufall() * .29),farbe,(1 - abstand * 1.54) * (.25 + zufall() * .75))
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
