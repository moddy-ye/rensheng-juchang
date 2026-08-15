const hotlines = require('../../config/hotlines.js')

Page({
  data: { hotlines: [] },
  onLoad() {
    this.setData({ hotlines })
  },
  onCall(e) {
    const tel = e.currentTarget.dataset.tel
    if (tel) wx.makePhoneCall({ phoneNumber: tel })
  },
  onBack() {
    wx.setStorageSync('clearPresent', true)
    wx.switchTab({ url: '/pages/present/present' })
  }
})
