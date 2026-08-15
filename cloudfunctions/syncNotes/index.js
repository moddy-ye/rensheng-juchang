const { isCrisis } = require('./crisisScan.js')

// Collection field_notes: creator-only read/write in the cloud console.

const COLLECTION = 'field_notes'

function rowFromNote(note, openid) {
  return {
    _openid: openid,
    id: note.id,
    createdAt: note.createdAt,
    original: note.original,
    echo: note.echo || '',
    anglesUsed: note.anglesUsed || [],
    acceptedId: note.acceptedId,
    acceptedLine: note.acceptedLine,
    nextBeat: note.nextBeat || '',
    mood: note.mood == null ? null : note.mood
  }
}

async function syncNotes(event, deps) {
  const action = event && event.action
  const openid = deps && deps.openid
  const db = deps && deps.db
  if (!openid) throw new Error('openid required')
  if (!db) throw new Error('db required')
  const col = db.collection(COLLECTION)

  if (action === 'push') {
    const ids = []
    for (const n of event.notes || []) {
      if (!n || n.synced || isCrisis(n.original)) continue
      await col.add({ data: rowFromNote(n, openid) })
      ids.push(n.id)
    }
    return { ids }
  }

  if (action === 'pull') {
    const res = await col.where({ _openid: openid }).get()
    const notes = (res.data || [])
      .filter((n) => n && !isCrisis(n.original))
      .map((n) => ({
        id: n.id,
        createdAt: n.createdAt,
        original: n.original,
        echo: n.echo || '',
        anglesUsed: n.anglesUsed || [],
        acceptedId: n.acceptedId,
        acceptedLine: n.acceptedLine,
        nextBeat: n.nextBeat || '',
        mood: n.mood == null ? null : n.mood,
        synced: true
      }))
    return { notes }
  }

  if (action === 'deleteCloud') {
    await col.where({ _openid: openid }).remove()
    return { ok: true }
  }

  throw new Error('unknown action')
}

exports.main = async (event) => {
  const cloud = require('wx-server-sdk')
  cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
  const wxContext = cloud.getWXContext()
  return syncNotes(event, { db: cloud.database(), openid: wxContext.OPENID })
}

module.exports.syncNotes = syncNotes
module.exports.main = exports.main
