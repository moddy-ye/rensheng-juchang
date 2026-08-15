const test = require('node:test')
const assert = require('node:assert/strict')
const { createFieldNotes, STORAGE_KEY } = require('../miniprogram/lib/fieldNotes.js')

function memoryStore() {
  const data = {}
  return {
    get(key) { return data[key] },
    set(key, val) { data[key] = val },
    remove(key) { delete data[key] }
  }
}

test('add list remove clear export', () => {
  const notes = createFieldNotes(memoryStore())
  assert.deepEqual(notes.list(), [])
  const row = notes.add({
    original: '我搞砸了',
    echo: '这句很疼',
    anglesUsed: ['friend'],
    acceptedId: 'friend',
    acceptedLine: '搞砸一次不等于整个人不行',
    nextBeat: '把邮件草稿先写三行',
    mood: 3
  })
  assert.equal(typeof row.id, 'string')
  assert.equal(typeof row.createdAt, 'number')
  assert.equal(row.synced, false)
  assert.equal(notes.list().length, 1)
  assert.equal(JSON.parse(notes.exportJson()).length, 1)
  notes.remove(row.id)
  assert.equal(notes.list().length, 0)
  notes.add({ original: 'x', echo: '', anglesUsed: [], acceptedId: 'next', acceptedLine: 'y', nextBeat: '', mood: null })
  notes.clear()
  assert.equal(notes.list().length, 0)
  assert.equal(STORAGE_KEY, 'fieldNotes')
})

test('list is newest first', () => {
  const notes = createFieldNotes(memoryStore())
  const a = notes.add({ original: 'a', echo: '', anglesUsed: [], acceptedId: 'friend', acceptedLine: 'a', nextBeat: '', mood: null })
  const b = notes.add({ original: 'b', echo: '', anglesUsed: [], acceptedId: 'friend', acceptedLine: 'b', nextBeat: '', mood: null })
  const ids = notes.list().map((n) => n.id)
  assert.deepEqual(ids, [b.id, a.id])
})

test('importRemote adds missing ids as synced and skips duplicates', () => {
  const notes = createFieldNotes(memoryStore())
  const local = notes.add({
    original: '本机已有', echo: '', anglesUsed: [], acceptedId: 'friend', acceptedLine: 'a', nextBeat: '', mood: null
  })
  notes.importRemote([
    {
      id: local.id, createdAt: local.createdAt, original: '本机已有', echo: '',
      anglesUsed: [], acceptedId: 'friend', acceptedLine: 'a', nextBeat: '', mood: null
    },
    {
      id: 'cloud_1', createdAt: 2, original: '云上的', echo: '',
      anglesUsed: ['next'], acceptedId: 'next', acceptedLine: 'y', nextBeat: '', mood: null
    }
  ])
  const list = notes.list()
  assert.equal(list.length, 2)
  assert.equal(list.find((n) => n.id === 'cloud_1').synced, true)
  assert.equal(list.filter((n) => n.id === local.id).length, 1)
})

test('quota exceeded surfaces error code', () => {
  const store = {
    get() { return [] },
    set() {
      const err = new Error('quota')
      err.code = 'quota'
      throw err
    },
    remove() {}
  }
  const notes = createFieldNotes(store)
  assert.throws(() => notes.add({
    original: 'a', echo: '', anglesUsed: [], acceptedId: 'friend', acceptedLine: 'a', nextBeat: '', mood: null
  }), (e) => e.code === 'quota')
})
