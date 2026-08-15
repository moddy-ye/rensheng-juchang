const test = require('node:test')
const assert = require('node:assert/strict')
const { CAMERAS, classifyScene, pickCameras } = require('../miniprogram/lib/cameras.js')

test('six cameras exist with display names', () => {
  assert.deepEqual(Object.keys(CAMERAS).sort(), [
    'evidence', 'friend', 'kind', 'next', 'ten_years', 'wide'
  ])
  assert.equal(CAMERAS.friend.name, '朋友机位')
  assert.equal(CAMERAS.ten_years.name, '十年后机位')
  assert.equal(CAMERAS.evidence.name, '证据机位')
  assert.equal(CAMERAS.wide.name, '远景机位')
  assert.equal(CAMERAS.next.name, '下一场机位')
  assert.equal(CAMERAS.kind.name, '善意机位')
})

test('unsure text uses default three cameras', () => {
  assert.equal(classifyScene('今天天气还行'), 'default')
  assert.deepEqual(pickCameras('default'), ['friend', 'evidence', 'next'])
})

test('work scene cameras', () => {
  assert.equal(classifyScene('老板又在会上点名批评我的方案'), 'work')
  assert.deepEqual(pickCameras('work'), ['friend', 'wide', 'next'])
})

test('intimate scene cameras', () => {
  assert.equal(classifyScene('男朋友三天没回我消息我是不是该分手'), 'intimate')
  assert.deepEqual(pickCameras('intimate'), ['kind', 'friend', 'evidence'])
})

test('social scene cameras', () => {
  assert.equal(classifyScene('朋友圈里大家聚餐没叫我'), 'social')
  assert.deepEqual(pickCameras('social'), ['friend', 'evidence', 'ten_years'])
})

test('unknown scene id falls back to default cameras', () => {
  assert.deepEqual(pickCameras('nope'), ['friend', 'evidence', 'next'])
})
