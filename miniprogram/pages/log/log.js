const { createFieldNotes } = require('../../lib/fieldNotes.js')
const { CAMERAS } = require('../../lib/cameras.js')
const { buildSeasonReport } = require('../../lib/seasonReport.js')

function pad(n) {
  return n < 10 ? '0' + n : String(n)
}

function formatTime(ts) {
  const d = new Date(ts)
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
    ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
}

function cameraNames(ids) {
  return (ids || []).map((id) => (CAMERAS[id] && CAMERAS[id].name) || id).join('、')
}

function viewNotes(list) {
  return list.map((n) => Object.assign({}, n, {
    datetime: formatTime(n.createdAt),
    cameras: cameraNames(n.anglesUsed),
    x: 0
  }))
}

Page({
  data: {
    notes: [],
    moods: [1, 2, 3, 4, 5],
    seasonVisible: false
  },
  onShow() {
    this._notes = createFieldNotes(require('../../utils/wxStore.js'))
    this._x = {}
    const sys = wx.getSystemInfoSync()
    this._deletePx = sys.windowWidth * 160 / 750
    this.refresh()
  },
  refresh() {
    const list = this._notes.list()
    const report = buildSeasonReport(list, Date.now())
    this.setData({
      notes: viewNotes(list),
      seasonVisible: !!(report && report.visible)
    })
  },
  onSeason() {
    wx.navigateTo({ url: '/pages/season/season' })
  },
  onMood(e) {
    const id = e.currentTarget.dataset.id
    const mood = Number(e.currentTarget.dataset.mood)
    this._notes.update(id, { mood })
    this.refresh()
  },
  onRemove(e) {
    this._notes.remove(e.currentTarget.dataset.id)
    this.refresh()
  },
  onClear() {
    wx.showModal({
      title: '清空全部',
      content: '确定清空全部场记？',
      success: (res) => {
        if (!res.confirm) return
        this._notes.clear()
        this.refresh()
      }
    })
  },
  onSwipeChange(e) {
    const src = e.detail.source
    if (src === 'touch' || src === 'friction') {
      this._x[e.currentTarget.dataset.id] = e.detail.x
    }
  },
  onSwipeEnd(e) {
    const id = e.currentTarget.dataset.id
    const x = this._x[id] || 0
    const open = x < -this._deletePx / 2
    const notes = this.data.notes.map((n) =>
      Object.assign({}, n, { x: n.id === id && open ? -this._deletePx : 0 })
    )
    this.setData({ notes })
  }
})
