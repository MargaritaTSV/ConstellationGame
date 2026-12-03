// Horizontal placement on the 720-wide sky map. The map is turned so that the route sits in the middle.
export function centerOffset(ras) {
  if (!ras.length) return 0
  const middle = (Math.min(...ras) + Math.max(...ras)) / 2
  return ((((180 - middle) % 360) + 540) % 360) - 180
}

export const mapX = (ra, offset) => ((((360 - ra - offset) * 2) % 720) + 720) % 720

// Area centre of the largest polygon. A bent shape can have it outside, so then
// take the middle of the widest stretch of the shape at that height.
export function labelPoint(polygons) {
  let best = { area: 0 }
  for (const points of polygons) {
    let area = 0, x = 0, y = 0
    points.forEach(([x0, y0], i) => {
      const [x1, y1] = points[(i + 1) % points.length]
      const cross = x0 * y1 - x1 * y0
      area += cross
      x += (x0 + x1) * cross
      y += (y0 + y1) * cross
    })
    if (Math.abs(area) > Math.abs(best.area)) best = { area, x: x / (3 * area), y: y / (3 * area), points }
  }
  const { x, y, points } = best
  const crossings = points
    .flatMap(([x0, y0], i) => {
      const [x1, y1] = points[(i + 1) % points.length]
      return y0 > y !== y1 > y ? [x0 + ((y - y0) * (x1 - x0)) / (y1 - y0)] : []
    })
    .sort((a, b) => a - b)
  let widest = [x, x]
  for (let i = 0; i + 1 < crossings.length; i += 2) {
    const [from, to] = [crossings[i], crossings[i + 1]]
    if (x >= from && x <= to) return [((x % 360) + 360) % 360, y]
    if (to - from > widest[1] - widest[0]) widest = [from, to]
  }
  const middle = (widest[0] + widest[1]) / 2
  return [((middle % 360) + 360) % 360, y]
}
