const plugin = requirePlugin('WechatSI')
const { isCrisis } = require('../../lib/crisisScan.js')
const { createFieldNotes } = require('../../lib/fieldNotes.js')
const cloudSync = require('../../lib/cloudSync.js')
const wxStore = require('../../utils/wxStore.js')

Page({
  data: { phase: 'idle', original: '', echo: '', angles: [], current: null },
  onLoad() {
    this.recordManager = plugin.getRecordRecognitionManager()
    this.recordManager.onStop = (res) => {
      const text = (res && res.result) || ''
      if (text) this.setData({ original: (this.data.original || '') + text })
    }
    this.recordManager.onError = () => {
      wx.showToast({ title: '没听清，改打字吧', icon: 'none' })
    }
  },
  onSpeakStart() {
    this.recordManager.start({ duration: 30000, lang: 'zh_CN' })
  },
  onSpeakEnd() {
    this.recordManager.stop()
  },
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
      if (out.blocked) {
        wx.showToast({ title: '换种说法再写', icon: 'none' })
        this.setData({ phase: 'idle' })
        return
      }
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
  onEdit() {
    const current = this.data.current
    if (!current) return
    const content = current.line
    wx.showModal({
      title: '改几个字',
      content,
      editable: true,
      success: (e) => {
        if (!e.confirm) return
        const line = (e.content != null && String(e.content) !== '') ? String(e.content) : content
        const angles = this.data.angles.map((a) => (
          a.id === current.id ? Object.assign({}, a, { line }) : a
        ))
        this.setData({
          current: Object.assign({}, current, { line }),
          angles
        })
      }
    })
  },
  onAccept() {
    const notes = createFieldNotes(wxStore)
    const current = this.data.current
    if (!current) return
    try {
      notes.add({
        original: this.data.original,
        echo: this.data.echo,
        anglesUsed: this.data.angles.map((a) => a.id),
        acceptedId: current.id,
        acceptedLine: current.line,
        nextBeat: current.next_beat || '',
        mood: null
      })
      if (cloudSync.isOn()) cloudSync.pushPending(notes).catch(() => {})
    } catch (e) {
      if (e.code === 'quota') {
        wx.showModal({
          title: '本机空间满了',
          content: '请先导出场记或登录后同步。',
          showCancel: false
        })
        return
      }
      throw e
    }
    this.setData({ phase: 'done' })
  },
  onViewLog() {
    wx.switchTab({ url: '/pages/log/log' })
  },
  onAgain() {
    this.setData({
      original: '',
      echo: '',
      angles: [],
      current: null,
      phase: 'idle'
    })
  }
})
