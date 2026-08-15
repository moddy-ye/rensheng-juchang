const { STORAGE_KEY } = require('../lib/fieldNotes.js')

module.exports = {
  get(key) {
    try { return wx.getStorageSync(key) } catch (e) { return undefined }
  },
  set(key, val) {
    try {
      wx.setStorageSync(key, val)
    } catch (e) {
      const err = new Error('quota')
      err.code = 'quota'
      throw err
    }
  },
  remove(key) {
    wx.removeStorageSync(key)
  },
  STORAGE_KEY
}
