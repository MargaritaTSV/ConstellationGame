// SVG version of services/src/path_builder.py: RA 360→0 left to right, Dec −90→90.
import boundaries from "./boundaries.json"
import { useLang } from "../i18n"
import { centerOffset, mapX, labelPoint } from "./projection"

const GREEN = "#29d17d"
// Enough 360° copies to fill the map at any turn.
const SHIFTS = [-720, -360, 0, 360, 720]

// Removes the 360→0 jumps so that a shape stays continuous; the SHIFTS copies cover the wrap.
function unwrap(points) {
  let previous = points[0][0]
  return points.map(([ra, dec]) => {
    previous = ra + 360 * Math.round((previous - ra) / 360)
    return [previous, dec]
  })
}

const toSvg = (points, shift = 0) =>
  points.map(([ra, dec]) => `${(360 - ra - shift) * 2},${(90 - dec) * 2}`).join(" ")

const shapes = Object.entries(boundaries).flatMap(([name, parts]) =>
  parts.map((part) => {
    const outline = unwrap([...part, part[0]])
    const first = outline[0]
    const last = outline[outline.length - 1]
    let fill = outline
    // An outline that goes all the way round encloses a pole, so close the fill through it.
    if (Math.abs(last[0] - first[0]) > 180) {
      const pole = first[1] > 0 ? 90 : -90
      fill = [...outline, [last[0], pole], [first[0], pole]]
    }
    return { name, outline, fill }
  })
)

const centers = Object.fromEntries(
  Object.keys(boundaries).map((id) => [id, labelPoint(shapes.filter((shape) => shape.name === id).map((shape) => shape.fill))])
)
const center = (name) => centers[name]

function Label({ x, dec, children }) {
  return (
    <text
      x={Math.min(700, Math.max(20, x))}
      y={(90 - dec) * 2 - 8}
      textAnchor="middle"
      fontSize="12"
      fontWeight="bold"
      fill="#5eeaa0"
      stroke="#0a5c2e"
      strokeWidth="2.5"
      paintOrder="stroke"
    >
      {children}
    </text>
  )
}

function Dot({ x, dec, color }) {
  return <circle cx={x} cy={(90 - dec) * 2} r="3.5" fill={color} />
}

export default function SkyMap({ path, target, moveOwners, names }) {
  const { t, name: displayName } = useLang()
  // moveOwners[i] made the move that reached path[i + 1].
  const stops = path
    .map((name, i) => ({ name, owner: moveOwners[i - 1] }))
    .filter(({ name }) => Object.hasOwn(boundaries, name))
    .map((stop) => ({ ...stop, at: center(stop.name) }))
  const visited = new Set(stops.map((stop) => stop.name))
  const finishAt = Object.hasOwn(boundaries, target) ? center(target) : null
  // Stops plus finish on one continuous 360° copy, so the finish is centered together with the path.
  const all = [...stops.map((stop) => stop.at), ...(finishAt ? [finishAt] : [])]
  const route = all.length ? unwrap(all) : []
  const line = stops.length > 1 ? route.slice(0, stops.length) : []
  const finish = finishAt && route[route.length - 1]
  const offset = centerOffset(route.map(([ra]) => ra))
  // mapX keeps every point inside the map, so the route cannot leave it sideways.
  const place = ([ra, dec]) => ({ x: mapX(ra, offset), dec })

  return (
    <svg viewBox="0 0 720 360" className="h-auto w-full bg-[#090b17]" overflow="hidden" role="img" aria-label={t("result.map")}>
      {SHIFTS.map((shift) => (
        <g key={shift}>
          {shapes.map(({ name, outline, fill }, i) => (
            <g key={i}>
              {visited.has(name) && <polygon points={toSvg(fill, shift + offset)} fill={GREEN} fillOpacity="0.18" />}
              <polyline points={toSvg(outline, shift + offset)} fill="none" stroke="white" strokeOpacity="0.75" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
            </g>
          ))}
        </g>
      ))}
      {names &&
        Object.keys(boundaries).map((id) => {
          // A name under a route dot is moved below it so both stay visible.
          const [ra, dec] = center(id)
          // About half the label's width, so that a name by a side edge is not cut off.
          const half = displayName(id).length * 2.8
          return (
            <text key={id} x={Math.min(720 - half, Math.max(half, mapX(ra, offset)))} y={(90 - dec) * 2 + (visited.has(id) || id === target ? 11 : 0)} textAnchor="middle" dominantBaseline="central" fontFamily="Arial, sans-serif" fontSize="10" fill="white" fillOpacity="0.8" stroke="#090b17" strokeWidth="2" paintOrder="stroke">
              {displayName(id)}
            </text>
          )
        })}
      {line.length > 0 && (
        <polyline
          points={line.map(place).map(({ x, dec }) => `${x},${(90 - dec) * 2}`).join(" ")}
          fill="none"
          stroke={GREEN}
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {stops.map((stop, i) => (
        <Dot key={i} {...place(stop.at)} color={stop.owner === "model" ? "#6fdcff" : GREEN} />
      ))}
      {stops.length > 0 && <Label x={place(stops[0].at).x} dec={stops[0].at[1]}>{t("start")}</Label>}
      {finish && (
        <>
          <Dot {...place(finish)} color={GREEN} />
          <Label x={place(finish).x} dec={finish[1]}>{t("finish")}</Label>
        </>
      )}
    </svg>
  )
}
