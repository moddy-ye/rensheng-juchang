const { createFieldNotes } = require('../../lib/fieldNotes.js')
const wxStore = require('../../utils/wxStore.js')

Page({
  onLoad() {
    this._notes = createFieldNotes(wxStore)
  },
  onExport() {
    wx.setClipboardData({
      data: this._notes.exportJson(),
      success() {
        wx.showToast({ title: '已复制 JSON', icon: 'none' })
      }
    })
  },
  onClear() {
    wx.showModal({
      title: '清空本机',
      content: '确定清空本机场记？',
      success: (res) => {
        if (!res.confirm) return
        this._notes.clear()
      }
    })
  },
  onCrisis() {
    wx.navigateTo({ url: '/pages/crisis/crisis' })
  }
})
