const test = require('node:test')
const assert = require('node:assert/strict')
const { buildPrompt, parseModelJson } = require('../cloudfunctions/generateTake/prompt.js')

test('prompt includes original and three camera skeletons', () => {
  const p = buildPrompt('他已读不回一定是嫌我烦', [
    { id: 'friend', name: '朋友机位', prompt: '如果对面坐的是好友，你会怎么回？' },
    { id: 'evidence', name: '证据机位', prompt: '支持它的事实、反对它的事实、还有没有第三种解释？' },
    { id: 'ten_years', name: '十年后机位', prompt: '十年后的你会怎么看这场？' }
  ])
  assert.match(p, /他已读不回一定是嫌我烦/)
  assert.match(p, /朋友机位/)
  assert.match(p, /你想多了/)
  assert.match(p, /crisis/)
})

test('parseModelJson reads object or fenced json', () => {
  const obj = parseModelJson('{"echo":"疼","crisis":false,"angles":[]}')
  assert.equal(obj.echo, '疼')
  const fenced = parseModelJson('```json\n{"echo":"x","crisis":true,"angles":[]}\n```')
  assert.equal(fenced.crisis, true)
})

test('parseModelJson throws on garbage', () => {
  assert.throws(() => parseModelJson('not json'))
})
