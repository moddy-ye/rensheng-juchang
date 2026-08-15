const { createFieldNotes } = require('../../lib/fieldNotes.js')
const { buildSeasonReport } = require('../../lib/seasonReport.js')
const { CAMERAS } = require('../../lib/cameras.js')
const wxStore = require('../../utils/wxStore.js')

Page({
  data: {
    visible: false,
    count: 0,
    cameras: '',
    blurb: ''
  },
  onShow() {
    const notes = createFieldNotes(wxStore)
    const report = buildSeasonReport(notes.list(), Date.now())
    if (!report.visible) {
      this.setData({ visible: false, count: 0, cameras: '', blurb: '' })
      return
    }
    const names = (report.topCameras || []).map((id) => (CAMERAS[id] && CAMERAS[id].name) || id)
    this.setData({
      visible: true,
      count: report.count,
      cameras: names.join(' · '),
      blurb: report.blurb
    })
  }
})
