const { isCrisis } = require('../../lib/crisisScan.js')

Page({
  data: { phase: 'idle', original: '', echo: '', angles: [], current: null },
  onShow() {
    if (wx.getStorageSync('clearPresent')) {
      this.setData({ original: '', phase: 'idle' })
      wx.removeStorageSync('clearPresent')
    }
  },
  onInput(e) { this.setData({ original: e.detail.value }) },
  async onSubmit() {
    const original = (this.data.original || '').trim().slice(0, 500)
    if (!original) return
    if (isCrisis(original)) {
      wx.navigateTo({ url: '/pages/crisis/crisis' })
      this.setData({ original: '' })
      wx.cloud.callFunction({ name: 'generateTake', data: { original } }).catch(() => {})
      return
    }
    this.setData({ phase: 'loading', echo: '', angles: [], current: null })
    try {
      const res = await wx.cloud.callFunction({ name: 'generateTake', data: { original } })
      const out = res.result
      if (out.crisis) {
        wx.navigateTo({ url: '/pages/crisis/crisis' })
        this.setData({ phase: 'idle', original: '', echo: '' })
        return
      }
      const angles = out.angles || []
      this.setData({
        phase: 'ready',
        echo: out.echo || '',
        angles,
        current: angles[0] || null,
        original
      })
    } catch (e) {
      this.setData({ phase: 'idle' })
      wx.showToast({ title: '这台没拍清楚。再试一次。', icon: 'none' })
    }
  },
  onCut(e) {
    const id = e.currentTarget.dataset.id
    const current = this.data.angles.find((a) => a.id === id)
    if (current) this.setData({ current })
  },
  onEdit() {},
  onAccept() {}
})
