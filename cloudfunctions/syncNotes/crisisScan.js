const PHRASES = ['不想活了', '自杀', '结束生命', '自伤', '伤害他人', '去死', '杀了自己']

function isCrisis(text) {
  const t = String(text || '')
  return PHRASES.some((p) => t.includes(p))
}

module.exports = { isCrisis, PHRASES }
