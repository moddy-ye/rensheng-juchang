const test = require('node:test')
const assert = require('node:assert/strict')
const { syncNotes } = require('../cloudfunctions/syncNotes/index.js')

function note(partial) {
  return Object.assign({
    id: 'n_1',
    createdAt: 1,
    original: '老板又在会上点名',
    echo: '被点名确实难受',
    anglesUsed: ['friend', 'wide', 'next'],
    acceptedId: 'wide',
    acceptedLine: '这是一场会不是整部片子',
    nextBeat: '打开备忘录',
    mood: 3,
    synced: false
  }, partial)
}

function memoryDb() {
  const rows = []
  return {
    rows,
    collection() {
      return {
        async add({ data }) {
          const _id = 'c_' + rows.length
          rows.push(Object.assign({ _id }, data))
          return { _id }
        },
        where(q) {
          return {
            async get() {
              return { data: rows.filter((r) => r._openid === q._openid) }
            },
            async remove() {
              const next = rows.filter((r) => r._openid !== q._openid)
              const removed = rows.length - next.length
              rows.length = 0
              next.forEach((r) => rows.push(r))
              return { stats: { removed } }
            }
          }
        }
      }
    }
  }
}

test('push inserts unsynced notes and returns their ids', async () => {
  const db = memoryDb()
  const a = note({ id: 'n_a', synced: false })
  const b = note({ id: 'n_b', synced: true, original: '已经传过' })
  const out = await syncNotes(
    { action: 'push', notes: [a, b] },
    { db, openid: 'o1' }
  )
  assert.deepEqual(out.ids, ['n_a'])
  assert.equal(db.rows.length, 1)
  assert.equal(db.rows[0].id, 'n_a')
  assert.equal(db.rows[0]._openid, 'o1')
  assert.equal(db.rows[0].acceptedLine, a.acceptedLine)
})

test('push refuses crisis originals', async () => {
  const db = memoryDb()
  const out = await syncNotes(
    { action: 'push', notes: [note({ id: 'n_bad', original: '我不想活了' })] },
    { db, openid: 'o1' }
  )
  assert.deepEqual(out.ids, [])
  assert.equal(db.rows.length, 0)
})

test('pull returns only this openid non-crisis notes', async () => {
  const db = memoryDb()
  await syncNotes({ action: 'push', notes: [note({ id: 'mine' })] }, { db, openid: 'o1' })
  await syncNotes({ action: 'push', notes: [note({ id: 'theirs', original: '别人的' })] }, { db, openid: 'o2' })
  db.rows.push({
    _openid: 'o1',
    id: 'crisis',
    original: '想自杀',
    acceptedLine: 'x'
  })
  const out = await syncNotes({ action: 'pull' }, { db, openid: 'o1' })
  assert.deepEqual(out.notes.map((n) => n.id), ['mine'])
})

test('deleteCloud removes only this openid', async () => {
  const db = memoryDb()
  await syncNotes({ action: 'push', notes: [note({ id: 'mine' })] }, { db, openid: 'o1' })
  await syncNotes({ action: 'push', notes: [note({ id: 'theirs' })] }, { db, openid: 'o2' })
  const out = await syncNotes({ action: 'deleteCloud' }, { db, openid: 'o1' })
  assert.equal(out.ok, true)
  assert.deepEqual(db.rows.map((r) => r.id), ['theirs'])
})
