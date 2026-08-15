const SYNC_KEY = 'syncOn'

function isOn() {
  return !!wx.getStorageSync(SYNC_KEY)
}

function setOn(on) {
  wx.setStorageSync(SYNC_KEY, !!on)
}

async function pushPending(notesApi) {
  const unsynced = notesApi.list().filter((n) => !n.synced)
  if (!unsynced.length) return []
  const res = await wx.cloud.callFunction({
    name: 'syncNotes',
    data: { action: 'push', notes: unsynced }
  })
  const ids = (res.result && res.result.ids) || []
  ids.forEach((id) => notesApi.update(id, { synced: true }))
  return ids
}

async function pullInto(notesApi) {
  const res = await wx.cloud.callFunction({
    name: 'syncNotes',
    data: { action: 'pull' }
  })
  const remote = (res.result && res.result.notes) || []
  notesApi.importRemote(remote)
  return remote
}

async function deleteCloud(notesApi) {
  await wx.cloud.callFunction({
    name: 'syncNotes',
    data: { action: 'deleteCloud' }
  })
  notesApi.list().forEach((n) => notesApi.update(n.id, { synced: false }))
}

module.exports = { SYNC_KEY, isOn, setOn, pushPending, pullInto, deleteCloud }
