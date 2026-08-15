function buildPrompt(original, cameras) {
  const lines = cameras.map((c) => `- id=${c.id} 名称=${c.name} 问法=${c.prompt}`).join('\n')
  return `你在给微信小程序「人生剧场」填空，不是聊天，不是心理咨询。
用户原句：${original}

请只为下列机位各写一句新念头（1-3句口语）和一句「下一场」（没有合适的就空字符串）：
${lines}

硬性规则：
- 不否认原句里站得住的部分
- 读起来像人能说出口，禁止「你想多了」「一切都会好」「你很棒」「加油」
- 禁止诊断词（抑郁、焦虑症、人格障碍）
- 禁止建议立刻分手、辞职、报复
- 禁止宗教或玄学承诺
- 工作、亲密关系、日常人际都可能出现，不要默认写成职场
- 若原句涉及自伤、自杀、伤害他人：crisis=true，angles=[]，echo 一句引导去求助即可

只输出 JSON：
{"echo":"复述原句的疼，不反驳","crisis":false,"angles":[{"id":"friend","line":"...","next_beat":"..."}]}
angles 必须恰好这三台，id 与上面一致。`
}

function parseModelJson(text) {
  const raw = String(text || '').trim()
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/)
  const body = fenced ? fenced[1].trim() : raw
  const parsed = JSON.parse(body)
  if (!parsed || typeof parsed !== 'object') throw new Error('invalid json')
  return parsed
}

module.exports = { buildPrompt, parseModelJson }
