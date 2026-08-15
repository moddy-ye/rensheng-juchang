const { createFieldNotes } = require('../../lib/fieldNotes.js')
const cloudSync = require('../../lib/cloudSync.js')
const wxStore = require('../../utils/wxStore.js')

Page({
  data: {
    syncOn: false
  },
  onLoad() {
    this._notes = createFieldNotes(wxStore)
  },
  onShow() {
    const syncOn = cloudSync.isOn()
    this.setData({ syncOn })
    if (syncOn) cloudSync.pushPending(this._notes).catch(() => {})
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
  },
  async onToggleSync() {
    if (this.data.syncOn) {
      cloudSync.setOn(false)
      this.setData({ syncOn: false })
      return
    }
    try {
      await cloudSync.pullInto(this._notes)
      await cloudSync.pushPending(this._notes)
      cloudSync.setOn(true)
      this.setData({ syncOn: true })
    } catch (e) {
      wx.showToast({ title: '登录没成功，仍只在本机。', icon: 'none' })
    }
  },
  onDeleteCloud() {
    wx.showModal({
      title: '删除云端副本',
      content: '本机场记仍在。确定删除云上的副本？',
      success: async (res) => {
        if (!res.confirm) return
        try {
          await cloudSync.deleteCloud(this._notes)
          wx.showToast({ title: '云端副本已删', icon: 'none' })
        } catch (e) {
          wx.showToast({ title: '没删掉，稍后再试。', icon: 'none' })
        }
      }
    })
  }
})
