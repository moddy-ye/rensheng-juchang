const CAMERAS = {
  friend: { id: 'friend', name: '朋友机位', prompt: '如果对面坐的是好友，你会怎么回？' },
  ten_years: { id: 'ten_years', name: '十年后机位', prompt: '十年后的你会怎么看这场？' },
  evidence: { id: 'evidence', name: '证据机位', prompt: '支持它的事实、反对它的事实、还有没有第三种解释？' },
  wide: { id: 'wide', name: '远景机位', prompt: '这件事占整部片子的百分之几？' },
  next: { id: 'next', name: '下一场机位', prompt: '就算这句有一部分是真的，下一场最小的动作是什么？' },
  kind: { id: 'kind', name: '善意机位', prompt: '用对一个小孩说话的语气，重说一遍。' }
}

const SETS = {
  default: ['friend', 'evidence', 'next'],
  work: ['friend', 'wide', 'next'],
  intimate: ['kind', 'friend', 'evidence'],
  social: ['friend', 'evidence', 'ten_years']
}

const WORK = ['加班', '老板', '绩效', '同事', '项目', '开会', '离职', '汇报', '方案', '客户', 'kpi', 'KPI']
const INTIMATE = ['男朋友', '女朋友', '对象', '老公', '老婆', '分手', '复合', '结婚', '恋爱', '伴侣']
const SOCIAL = ['朋友圈', '聚餐', '同学', '饭局', '群里', '父母', '家里人', '亲戚', '没叫我']

function score(text, words) {
  return words.reduce((n, w) => n + (text.includes(w) ? 1 : 0), 0)
}

function classifyScene(text) {
  const t = String(text || '')
  const w = score(t, WORK)
  const i = score(t, INTIMATE)
  const s = score(t, SOCIAL)
  const max = Math.max(w, i, s)
  if (max === 0) return 'default'
  if (i === max && i > w && i > s) return 'intimate'
  if (w === max && w > i && w > s) return 'work'
  if (s === max && s > i && s > w) return 'social'
  if (i === max) return 'intimate'
  if (w === max) return 'work'
  if (s === max) return 'social'
  return 'default'
}

function pickCameras(scene) {
  return SETS[scene] ? SETS[scene].slice() : SETS.default.slice()
}

module.exports = { CAMERAS, SETS, classifyScene, pickCameras }
