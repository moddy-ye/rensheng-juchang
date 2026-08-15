const test = require('node:test')
const assert = require('node:assert/strict')
const { generateTake } = require('../cloudfunctions/generateTake/index.js')

test('keyword crisis short-circuits without llm', async () => {
  let called = false
  const out = await generateTake(
    { original: '我不想活了' },
    { complete: async () => { called = true; return '{}' } }
  )
  assert.equal(out.crisis, true)
  assert.deepEqual(out.angles, [])
  assert.equal(called, false)
})

test('fills three picked cameras and drops hallucinated ids', async () => {
  const out = await generateTake(
    { original: '老板又在会上点名批评我的方案' },
    {
      complete: async () => JSON.stringify({
        echo: '被点名确实难受',
        crisis: false,
        angles: [
          { id: 'friend', line: '换好友机位的话', next_beat: '先喝水' },
          { id: 'wide', line: '这是一场会不是整部片子', next_beat: '' },
          { id: 'next', line: '先把会议记录存下来', next_beat: '打开备忘录' },
          { id: 'kind', line: '不该出现', next_beat: '' }
        ]
      })
    }
  )
  assert.equal(out.crisis, false)
  assert.equal(out.echo, '被点名确实难受')
  assert.deepEqual(out.angles.map((a) => a.id), ['friend', 'wide', 'next'])
  assert.equal(out.angles.length, 3)
})

test('safety blocked returns blocked and skips llm', async () => {
  let called = false
  const out = await generateTake(
    { original: '这句只是普通牢骚' },
    { complete: async () => { called = true; return '{}' } },
    { check: async () => ({ blocked: true }) }
  )
  assert.equal(out.blocked, true)
  assert.equal(out.crisis, false)
  assert.equal(out.echo, '')
  assert.deepEqual(out.angles, [])
  assert.equal(called, false)
})

test('model crisis flag wins after llm', async () => {
  const out = await generateTake(
    { original: '我好累' },
    {
      complete: async () => JSON.stringify({
        echo: '',
        crisis: true,
        angles: [{ id: 'friend', line: 'x', next_beat: '' }]
      })
    }
  )
  assert.equal(out.crisis, true)
  assert.deepEqual(out.angles, [])
})
