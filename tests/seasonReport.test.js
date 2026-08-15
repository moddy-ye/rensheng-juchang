const test = require('node:test')
const assert = require('node:assert/strict')
const { buildSeasonReport } = require('../miniprogram/lib/seasonReport.js')

const DAY = 24 * 60 * 60 * 1000
const now = Date.parse('2026-08-15T00:00:00.000Z')

function note(daysAgo, camera) {
  return {
    createdAt: now - daysAgo * DAY,
    acceptedId: camera,
    anglesUsed: [camera]
  }
}

test('hidden when fewer than 8 notes', () => {
  const notes = Array.from({ length: 7 }, (_, i) => note(80 - i * 10, 'friend'))
  const r = buildSeasonReport(notes, now)
  assert.equal(r.visible, false)
})

test('hidden when span under 60 days even with 8 notes', () => {
  const notes = Array.from({ length: 8 }, (_, i) => note(10 - i, 'friend'))
  const r = buildSeasonReport(notes, now)
  assert.equal(r.visible, false)
})

test('visible with 8 notes spanning 60+ days in 90-day window', () => {
  const notes = [
    note(80, 'friend'),
    note(70, 'friend'),
    note(60, 'kind'),
    note(50, 'friend'),
    note(40, 'evidence'),
    note(30, 'friend'),
    note(20, 'friend'),
    note(5, 'friend')
  ]
  const r = buildSeasonReport(notes, now)
  assert.equal(r.visible, true)
  assert.equal(r.count, 8)
  assert.deepEqual(r.topCameras, ['friend', 'evidence'])
  assert.match(r.blurb, /朋友机位/)
})

test('ignores notes older than 90 days', () => {
  const notes = [
    note(120, 'kind'),
    note(80, 'next'),
    note(70, 'next'),
    note(60, 'next'),
    note(50, 'next'),
    note(40, 'next'),
    note(30, 'next'),
    note(20, 'next'),
    note(5, 'next')
  ]
  const r = buildSeasonReport(notes, now)
  assert.equal(r.visible, true)
  assert.equal(r.count, 8)
  assert.equal(r.topCameras[0], 'next')
})
