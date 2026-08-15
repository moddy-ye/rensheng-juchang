const { CAMERAS } = require('./cameras.js')

const WINDOW_MS = 90 * 24 * 60 * 60 * 1000
const MIN_COUNT = 8
const MIN_SPAN_MS = 60 * 24 * 60 * 60 * 1000

function buildSeasonReport(notes, now) {
  const inWindow = (notes || [])
    .filter((n) => n && typeof n.createdAt === 'number' && now - n.createdAt <= WINDOW_MS && now - n.createdAt >= 0)
    .sort((a, b) => a.createdAt - b.createdAt)

  if (inWindow.length < MIN_COUNT) return { visible: false }

  const counts = {}
  for (const n of inWindow) {
    const id = n.acceptedId
    if (!id) continue
    counts[id] = (counts[id] || 0) + 1
  }
  const topCameras = Object.keys(counts)
    .sort((a, b) => counts[b] - counts[a] || b.localeCompare(a))
    .slice(0, 2)

  const span = inWindow[inWindow.length - 1].createdAt - inWindow[0].createdAt
  if (span < MIN_SPAN_MS) return { visible: false, count: inWindow.length, topCameras }

  const firstName = CAMERAS[topCameras[0]] ? CAMERAS[topCameras[0]].name : topCameras[0]
  const blurb = firstName ? `这季你最常从${firstName}把自己拉出来。` : ''

  return { visible: true, count: inWindow.length, topCameras, blurb }
}

module.exports = { buildSeasonReport, WINDOW_MS, MIN_COUNT, MIN_SPAN_MS }
