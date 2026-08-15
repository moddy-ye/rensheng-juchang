const STORAGE_KEY = 'fieldNotes'

function createFieldNotes(store) {
  function read() {
    const raw = store.get(STORAGE_KEY)
    return Array.isArray(raw) ? raw : []
  }
  function write(list) {
    store.set(STORAGE_KEY, list)
  }
  return {
    list() {
      return read().slice().sort((a, b) => b.createdAt - a.createdAt)
    },
    add(input) {
      const list = read()
      const now = Date.now()
      const latest = list.reduce((m, n) => Math.max(m, n.createdAt), 0)
      const createdAt = Math.max(now, latest + 1)
      const row = {
        id: `n_${createdAt}_${Math.random().toString(16).slice(2)}`,
        createdAt,
        original: input.original,
        echo: input.echo || '',
        anglesUsed: input.anglesUsed || [],
        acceptedId: input.acceptedId,
        acceptedLine: input.acceptedLine,
        nextBeat: input.nextBeat || '',
        mood: input.mood == null ? null : input.mood,
        synced: false
      }
      list.push(row)
      write(list)
      return row
    },
    remove(id) {
      write(read().filter((n) => n.id !== id))
    },
    clear() {
      store.remove(STORAGE_KEY)
    },
    exportJson() {
      return JSON.stringify(this.list())
    },
    update(id, patch) {
      write(read().map((n) => n.id === id ? Object.assign({}, n, patch) : n))
    },
    importRemote(rows) {
      const list = read()
      const have = new Set(list.map((n) => n.id))
      let added = 0
      for (const row of rows || []) {
        if (!row || !row.id || have.has(row.id)) continue
        list.push({
          id: row.id,
          createdAt: row.createdAt,
          original: row.original,
          echo: row.echo || '',
          anglesUsed: row.anglesUsed || [],
          acceptedId: row.acceptedId,
          acceptedLine: row.acceptedLine,
          nextBeat: row.nextBeat || '',
          mood: row.mood == null ? null : row.mood,
          synced: true
        })
        have.add(row.id)
        added++
      }
      if (added) write(list)
      return added
    }
  }
}

module.exports = { createFieldNotes, STORAGE_KEY }
