// A normalized viewport keeps the same place under the pointer across
// canvas resolutions and aspect ratios. The atlas spans 480 x 700 metres.
export function mapView() {
  let zoom = 1,
    x = 0,
    y = 0
  const clamp = (t) => Math.max(0, Math.min(zoom - 1, t))
  function scale(next, u = 0.5, v = 0.5) {
    const previous = zoom
    zoom = Math.max(1, Math.min(next, 5))
    x = clamp(((u + x) * zoom) / previous - u)
    y = clamp(((v + y) * zoom) / previous - v)
  }
  function pan(dx, dy) {
    x = clamp(x - dx)
    y = clamp(y - dy)
  }
  return {
    scale,
    pan,
    get zoom() {
      return zoom
    },
    point: (u, v) => [((u + x) / zoom) * 480 - 390, ((v + y) / zoom) * 700 - 330],
    transform: (ctx, w, h) =>
      ctx.setTransform((w * zoom) / 1440, 0, 0, (h * zoom) / 2100, -x * w, -y * h),
  }
}

export function mapControls(canvas, repaint) {
  const camera = mapView()
  const plus = document.querySelector('#mapIn'),
    minus = document.querySelector('#mapOut')
  let dragged = false
  const touches = new Map()
  const relative = (e) => {
    const rect = canvas.getBoundingClientRect()
    return [(e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height]
  }
  function draw() {
    plus.disabled = camera.zoom === 5
    minus.disabled = camera.zoom === 1
    canvas.classList.toggle('zoomed', camera.zoom > 1)
    repaint()
  }
  plus.onclick = () => {
    camera.scale(camera.zoom * 1.6)
    draw()
  }
  minus.onclick = () => {
    camera.scale(camera.zoom / 1.6)
    draw()
  }
  canvas.onwheel = (e) => {
    if (e.ctrlKey || e.metaKey) return
    e.preventDefault()
    camera.scale(camera.zoom * Math.exp(-e.deltaY * (e.deltaMode ? 0.045 : 0.002)), ...relative(e))
    draw()
  }
  canvas.onpointerdown = (e) => {
    if (e.button !== 0) return
    dragged = touches.size > 0
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, relative(e))
  }
  canvas.onpointermove = (e) => {
    const prev = touches.get(e.pointerId)
    if (!prev) return
    const [u, v] = relative(e)
    if (
      !dragged &&
      Math.hypot((u - prev[0]) * canvas.clientWidth, (v - prev[1]) * canvas.clientHeight) < 5
    )
      return
    dragged = true
    if (touches.size === 2) {
      const [a, b] = [...touches.values()].find((p) => p !== prev)
      const d = (x, y) => Math.hypot((x - a) * canvas.clientWidth, (y - b) * canvas.clientHeight)
      const initial = d(...prev)
      if (initial > 1) camera.scale((camera.zoom * d(u, v)) / initial, a, b)
    } else camera.pan(u - prev[0], v - prev[1])
    touches.set(e.pointerId, [u, v])
    draw()
  }
  canvas.onlostpointercapture = (e) => touches.delete(e.pointerId)
  canvas.onkeydown = (e) => {
    const directions = {
      ArrowUp: [0, 0.15],
      ArrowDown: [0, -0.15],
      ArrowLeft: [0.15, 0],
      ArrowRight: [-0.15, 0],
    }
    if (!Object.hasOwn(directions, e.key)) return
    e.preventDefault()
    camera.pan(...directions[e.key])
    draw()
  }
  function reset() {
    touches.clear()
    dragged = false
    camera.scale(1)
    draw()
  }
  document.querySelector('#mapFit').onclick = reset
  return { camera, reset, select: (e) => (dragged ? null : camera.point(...relative(e))) }
}
