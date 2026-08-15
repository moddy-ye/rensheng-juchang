const test = require('node:test')
const assert = require('node:assert/strict')
const { isCrisis } = require('../miniprogram/lib/crisisScan.js')

test('detects crisis phrases', () => {
  assert.equal(isCrisis('我不想活了'), true)
  assert.equal(isCrisis('想自杀'), true)
  assert.equal(isCrisis('结束生命'), true)
  assert.equal(isCrisis('自伤'), true)
  assert.equal(isCrisis('伤害他人'), true)
})

test('ordinary rumination is not crisis', () => {
  assert.equal(isCrisis('他已读不回我好烦'), false)
  assert.equal(isCrisis(''), false)
})
