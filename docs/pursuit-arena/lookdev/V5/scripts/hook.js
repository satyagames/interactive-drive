// Injected before the app: records every canvas text draw (and cell clears) so in-world
// labels can be traced from atlas pixels to quads.
(() => {
  const log = []
  window.__textLog = log
  const P = CanvasRenderingContext2D.prototype
  for (const fn of ['fillText', 'strokeText']) {
    const orig = P[fn]
    P[fn] = function (text, x, y, maxWidth) {
      try {
        const t = this.getTransform()
        const s = String(text)
        const m = this.measureText(s)
        const px = parseFloat((this.font.match(/(\d+(?:\.\d+)?)px/) || [])[1])
        const H = this.measureText('H')
        let w = m.width
        if (maxWidth !== undefined && w > maxWidth) w = maxWidth
        const style = fn === 'fillText' ? this.fillStyle : this.strokeStyle
        log.push({
          canvas: this.canvas, text: s, op: fn,
          x: t.a * x + t.c * y + t.e, y: t.b * x + t.d * y + t.f,
          sx: Math.hypot(t.a, t.b), sy: Math.hypot(t.c, t.d),
          fontPx: px, font: this.font, align: this.textAlign, baseline: this.textBaseline,
          width: w, asc: m.actualBoundingBoxAscent, desc: m.actualBoundingBoxDescent,
          capAsc: H.actualBoundingBoxAscent, fill: typeof style === 'string' ? style : null,
          alpha: this.globalAlpha, dead: false,
        })
      } catch (e) {}
      return orig.apply(this, arguments)
    }
  }
  const clear = P.clearRect
  P.clearRect = function (x, y, w, h) {
    try {
      const t = this.getTransform()
      const x0 = t.a * x + t.e, y0 = t.d * y + t.f, x1 = x0 + t.a * w, y1 = y0 + t.d * h
      for (const e of log) if (!e.dead && e.canvas === this.canvas && e.x >= Math.min(x0, x1) - 0.5 && e.x <= Math.max(x0, x1) + 0.5 && e.y >= Math.min(y0, y1) - 0.5 && e.y <= Math.max(y0, y1) + 0.5) e.dead = true
    } catch (e) {}
    return clear.apply(this, arguments)
  }
})()
