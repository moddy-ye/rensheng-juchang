# 人生剧场 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 做出微信小程序「人生剧场」第一版：在场写一句念头，服务器按固定机位填空返回 3 句，用户切机位并「这条过了」后写入本机场记；含危机页、轻场记、我的（导出/清空）、可选登录同步与本季场记。

**Architecture:** 可单测的纯 JS 规则放在 `miniprogram/lib/`（机位目录、危机词、场记、季度）。生成服务是云函数 `generateTake`：先关键词分场景（对用户静默）→ 固定挑 3 机位 → 一次 LLM 填空 → 返回 JSON。小程序三 Tab（在场 / 场记 / 我的）只发原句、只渲染监视器，不拼提示词。

**Tech Stack:** 微信原生小程序 + 微信云开发（云函数、云数据库、内容安全）；Node 18；LLM 走 OpenAI 兼容 HTTP（`LLM_BASE_URL` / `LLM_API_KEY` / `LLM_MODEL`）；单测用 `node --test`。

**规格:** `docs/superpowers/specs/2026-08-15-rensheng-juchang-design.md`

**里程碑:** Tasks 1–7 不依赖开发者工具即可测通；8–11 可在开发者工具里完成一次转念；12–13 场记与我的；14–17 语音、内容安全、同步、季度。第一版不做社交、打卡、自定义机位、多轮聊天。

---

## File Structure

```
package.json
.gitignore
project.config.json
tests/
  cameras.test.js
  crisisScan.test.js
  seasonReport.test.js
  fieldNotes.test.js
  prompt.test.js
  generateTake.test.js
miniprogram/
  app.js
  app.json
  app.wxss
  sitemap.json
  lib/
    cameras.js          # 六机位目录、分场景、挑 3 台（供测试与云函数拷贝对齐）
    crisisScan.js
    fieldNotes.js
    seasonReport.js
  config/
    hotlines.js
  utils/
    wxStore.js
  pages/
    present/present.js|wxml|wxss|json
    log/log.js|wxml|wxss|json
    me/me.js|wxml|wxss|json
    crisis/crisis.js|wxml|wxss|json
    season/season.js|wxml|wxss|json
cloudfunctions/
  generateTake/
    index.js
    cameras.js          # 与 miniprogram/lib/cameras.js 内容相同
    crisisScan.js       # 与 miniprogram/lib/crisisScan.js 内容相同
    prompt.js
    llm.js
    package.json
  syncNotes/            # Task 16 才创建
    index.js
    package.json
```

云函数不能 require 小程序目录，故 `cameras.js` / `crisisScan.js` 在两处保持**字节级相同**。改一处必须改另一处，并在对应测试里锁行为。

---

### Task 1: 仓库脚手架与测试命令

**Files:**
- Create: `package.json`
- Create: `.gitignore`
- Create: `project.config.json`

- [ ] **Step 1: 写 package.json 与 gitignore**

```json
{
  "name": "rensheng-juchang",
  "private": true,
  "scripts": {
    "test": "node --test tests/"
  }
}
```

```
node_modules/
miniprogram_npm/
cloudfunctions/**/node_modules/
.env
.DS_Store
```

- [ ] **Step 2: 写 project.config.json**

```json
{
  "miniprogramRoot": "miniprogram/",
  "cloudfunctionRoot": "cloudfunctions/",
  "setting": {
    "es6": true,
    "minified": true,
    "enhance": true
  },
  "appid": "touristappid",
  "projectname": "人生剧场",
  "compileType": "miniprogram",
  "libVersion": "3.5.5"
}
```

- [ ] **Step 3: 确认测试命令可跑（尚无测试文件时 exit 0 或 “no tests”）**

Run: `npm test`  
Expected: Node test runner 退出码 0，或提示没有测试文件但不报模块错误。

- [ ] **Step 4: Commit**

```bash
git add package.json .gitignore project.config.json
git commit -m "chore: scaffold 人生剧场 miniprogram repo"
```

---

### Task 2: 机位目录、静默分场景、挑 3 台

**Files:**
- Create: `miniprogram/lib/cameras.js`
- Create: `cloudfunctions/generateTake/cameras.js`（与上一文件相同）
- Test: `tests/cameras.test.js`

- [ ] **Step 1: 写失败测试**

```js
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
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test tests/cameras.test.js`  
Expected: FAIL，`Cannot find module` 或 `classifyScene is not a function`

- [ ] **Step 3: 写最小实现 `miniprogram/lib/cameras.js`**

```js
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
```

复制同一文件到 `cloudfunctions/generateTake/cameras.js`。

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test tests/cameras.test.js`  
Expected: PASS，全部测试通过。若分场景用例因词表没命中而失败，只加词、不改测试意图。

- [ ] **Step 5: Commit**

```bash
git add miniprogram/lib/cameras.js cloudfunctions/generateTake/cameras.js tests/cameras.test.js
git commit -m "feat: lock six cameras and silent scene pick"
```

---

### Task 3: 危机关键词初筛

**Files:**
- Create: `miniprogram/lib/crisisScan.js`
- Create: `cloudfunctions/generateTake/crisisScan.js`（相同）
- Test: `tests/crisisScan.test.js`

- [ ] **Step 1: 写失败测试**

```js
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
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test tests/crisisScan.test.js`  
Expected: FAIL，模块不存在。

- [ ] **Step 3: 写实现**

```js
const PHRASES = ['不想活了', '自杀', '结束生命', '自伤', '伤害他人', '去死', '杀了自己']

function isCrisis(text) {
  const t = String(text || '')
  return PHRASES.some((p) => t.includes(p))
}

module.exports = { isCrisis, PHRASES }
```

复制到 `cloudfunctions/generateTake/crisisScan.js`。

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test tests/crisisScan.test.js`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add miniprogram/lib/crisisScan.js cloudfunctions/generateTake/crisisScan.js tests/crisisScan.test.js
git commit -m "feat: add local crisis phrase scan"
```

---

### Task 4: 本季场记统计

**Files:**
- Create: `miniprogram/lib/seasonReport.js`
- Test: `tests/seasonReport.test.js`

规格：窗口最近 90 天；展示条件为窗口内 ≥ 8 条 **且** 最早与最近间隔 ≥ 60 天；只出机位统计。

- [ ] **Step 1: 写失败测试**

```js
const test = require('node:test')
const assert = require('node:assert/strict')
const { buildSeasonReport } = require('../miniprogram/lib/seasonReport.js')

const DAY = 24 * 60 * 60 * 1000
const now = Date.parse('2026-08-15T00:00:00.000Z')

function note(daysAgo, camera) {
  return {
    createdAt: now - daysAgo * DAY,
    acceptedId: camera,
    anglesUsed: [camera]
  }
}

test('hidden when fewer than 8 notes', () => {
  const notes = Array.from({ length: 7 }, (_, i) => note(80 - i * 10, 'friend'))
  const r = buildSeasonReport(notes, now)
  assert.equal(r.visible, false)
})

test('hidden when span under 60 days even with 8 notes', () => {
  const notes = Array.from({ length: 8 }, (_, i) => note(10 - i, 'friend'))
  const r = buildSeasonReport(notes, now)
  assert.equal(r.visible, false)
})

test('visible with 8 notes spanning 60+ days in 90-day window', () => {
  const notes = [
    note(80, 'friend'),
    note(70, 'friend'),
    note(60, 'kind'),
    note(50, 'friend'),
    note(40, 'evidence'),
    note(30, 'friend'),
    note(20, 'friend'),
    note(5, 'friend')
  ]
  const r = buildSeasonReport(notes, now)
  assert.equal(r.visible, true)
  assert.equal(r.count, 8)
  assert.deepEqual(r.topCameras, ['friend', 'kind'])
  assert.match(r.blurb, /朋友机位/)
})

test('ignores notes older than 90 days', () => {
  const notes = [note(120, 'kind'), ...Array.from({ length: 8 }, (_, i) => note(80 - i * 8, 'next'))]
  const r = buildSeasonReport(notes, now)
  assert.equal(r.count, 8)
  assert.equal(r.topCameras[0], 'next')
})
```

`topCameras` 约定：按使用次数（`acceptedId`）降序，最多 2 个；次数相同按机位 id 字母序，保证测试稳定。`blurb` 必须包含第一名的显示名。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test tests/seasonReport.test.js`  
Expected: FAIL

- [ ] **Step 3: 写实现**

```js
const { CAMERAS } = require('./cameras.js')

const WINDOW_MS = 90 * 24 * 60 * 60 * 1000
const MIN_COUNT = 8
const MIN_SPAN_MS = 60 * 24 * 60 * 60 * 1000

function buildSeasonReport(notes, now) {
  const inWindow = (notes || [])
    .filter((n) => n && typeof n.createdAt === 'number' && now - n.createdAt <= WINDOW_MS && now - n.createdAt >= 0)
    .sort((a, b) => a.createdAt - b.createdAt)

  if (inWindow.length < MIN_COUNT) return { visible: false }
  const span = inWindow[inWindow.length - 1].createdAt - inWindow[0].createdAt
  if (span < MIN_SPAN_MS) return { visible: false }

  const counts = {}
  for (const n of inWindow) {
    const id = n.acceptedId
    if (!id) continue
    counts[id] = (counts[id] || 0) + 1
  }
  const topCameras = Object.keys(counts)
    .sort((a, b) => counts[b] - counts[a] || a.localeCompare(b))
    .slice(0, 2)

  const firstName = CAMERAS[topCameras[0]] ? CAMERAS[topCameras[0]].name : topCameras[0]
  const blurb = firstName ? `这季你最常从${firstName}把自己拉出来。` : ''

  return { visible: true, count: inWindow.length, topCameras, blurb }
}

module.exports = { buildSeasonReport, WINDOW_MS, MIN_COUNT, MIN_SPAN_MS }
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test tests/seasonReport.test.js`  
Expected: PASS。若 `topCameras` 第二名因并列规则失败，以测试为准改排序，不改规格。

- [ ] **Step 5: Commit**

```bash
git add miniprogram/lib/seasonReport.js tests/seasonReport.test.js
git commit -m "feat: compute quiet 90-day season report"
```

---

### Task 5: 场记本机存储

**Files:**
- Create: `miniprogram/lib/fieldNotes.js`
- Test: `tests/fieldNotes.test.js`

存储接口注入，测试用内存 Map，生产用 `wx.setStorageSync`。

- [ ] **Step 1: 写失败测试**

```js
const test = require('node:test')
const assert = require('node:assert/strict')
const { createFieldNotes, STORAGE_KEY } = require('../miniprogram/lib/fieldNotes.js')

function memoryStore() {
  const data = {}
  return {
    get(key) { return data[key] },
    set(key, val) { data[key] = val },
    remove(key) { delete data[key] }
  }
}

test('add list remove clear export', () => {
  const notes = createFieldNotes(memoryStore())
  assert.deepEqual(notes.list(), [])
  const row = notes.add({
    original: '我搞砸了',
    echo: '这句很疼',
    anglesUsed: ['friend'],
    acceptedId: 'friend',
    acceptedLine: '搞砸一次不等于整个人不行',
    nextBeat: '把邮件草稿先写三行',
    mood: 3
  })
  assert.equal(typeof row.id, 'string')
  assert.equal(typeof row.createdAt, 'number')
  assert.equal(row.synced, false)
  assert.equal(notes.list().length, 1)
  assert.equal(JSON.parse(notes.exportJson()).length, 1)
  notes.remove(row.id)
  assert.equal(notes.list().length, 0)
  notes.add({ original: 'x', echo: '', anglesUsed: [], acceptedId: 'next', acceptedLine: 'y', nextBeat: '', mood: null })
  notes.clear()
  assert.equal(notes.list().length, 0)
  assert.equal(STORAGE_KEY, 'fieldNotes')
})

test('list is newest first', () => {
  const notes = createFieldNotes(memoryStore())
  const a = notes.add({ original: 'a', echo: '', anglesUsed: [], acceptedId: 'friend', acceptedLine: 'a', nextBeat: '', mood: null })
  const b = notes.add({ original: 'b', echo: '', anglesUsed: [], acceptedId: 'friend', acceptedLine: 'b', nextBeat: '', mood: null })
  const ids = notes.list().map((n) => n.id)
  assert.deepEqual(ids, [b.id, a.id])
})

test('quota exceeded surfaces error code', () => {
  const store = {
    get() { return [] },
    set() {
      const err = new Error('quota')
      err.code = 'quota'
      throw err
    },
    remove() {}
  }
  const notes = createFieldNotes(store)
  assert.throws(() => notes.add({
    original: 'a', echo: '', anglesUsed: [], acceptedId: 'friend', acceptedLine: 'a', nextBeat: '', mood: null
  }), (e) => e.code === 'quota')
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test tests/fieldNotes.test.js`  
Expected: FAIL

- [ ] **Step 3: 写实现**

```js
const STORAGE_KEY = 'fieldNotes'

function createFieldNotes(store) {
  function read() {
    const raw = store.get(STORAGE_KEY)
    return Array.isArray(raw) ? raw : []
  }
  function write(list) {
    store.set(STORAGE_KEY, list)
  }
  return {
    list() {
      return read().slice().sort((a, b) => b.createdAt - a.createdAt)
    },
    add(input) {
      const row = {
        id: `n_${Date.now()}_${Math.random().toString(16).slice(2)}`,
        createdAt: Date.now(),
        original: input.original,
        echo: input.echo || '',
        anglesUsed: input.anglesUsed || [],
        acceptedId: input.acceptedId,
        acceptedLine: input.acceptedLine,
        nextBeat: input.nextBeat || '',
        mood: input.mood == null ? null : input.mood,
        synced: false
      }
      const list = read()
      list.push(row)
      write(list)
      return row
    },
    remove(id) {
      write(read().filter((n) => n.id !== id))
    },
    clear() {
      store.remove(STORAGE_KEY)
    },
    exportJson() {
      return JSON.stringify(this.list())
    },
    update(id, patch) {
      write(read().map((n) => n.id === id ? Object.assign({}, n, patch) : n))
    }
  }
}

module.exports = { createFieldNotes, STORAGE_KEY }
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test tests/fieldNotes.test.js`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add miniprogram/lib/fieldNotes.js tests/fieldNotes.test.js
git commit -m "feat: local field-note store with export"
```

---

### Task 6: 填空提示词与响应解析

**Files:**
- Create: `cloudfunctions/generateTake/prompt.js`
- Test: `tests/prompt.test.js`

- [ ] **Step 1: 写失败测试**

```js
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
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test tests/prompt.test.js`  
Expected: FAIL

- [ ] **Step 3: 写实现**

```js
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
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test tests/prompt.test.js`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add cloudfunctions/generateTake/prompt.js tests/prompt.test.js
git commit -m "feat: camera-fill prompt and JSON parse"
```

---

### Task 7: generateTake 编排（含 mock LLM）

**Files:**
- Create: `cloudfunctions/generateTake/llm.js`
- Create: `cloudfunctions/generateTake/index.js`
- Create: `cloudfunctions/generateTake/package.json`
- Test: `tests/generateTake.test.js`

- [ ] **Step 1: 写失败测试**

```js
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
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test tests/generateTake.test.js`  
Expected: FAIL

- [ ] **Step 3: 写 `llm.js` 与 `index.js`**

`cloudfunctions/generateTake/package.json`:

```json
{
  "name": "generateTake",
  "version": "1.0.0",
  "main": "index.js"
}
```

`llm.js`：

```js
async function completeWithEnv(prompt) {
  const base = process.env.LLM_BASE_URL
  const key = process.env.LLM_API_KEY
  const model = process.env.LLM_MODEL || 'deepseek-chat'
  if (!base || !key) throw new Error('missing LLM env')
  const url = base.replace(/\/$/, '') + '/chat/completions'
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Bearer ' + key
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      messages: [{ role: 'user', content: prompt }]
    })
  })
  if (!res.ok) throw new Error('llm http ' + res.status)
  const data = await res.json()
  return data.choices[0].message.content
}

module.exports = { completeWithEnv }
```

`index.js`：

```js
const { CAMERAS, classifyScene, pickCameras } = require('./cameras.js')
const { isCrisis } = require('./crisisScan.js')
const { buildPrompt, parseModelJson } = require('./prompt.js')
const { completeWithEnv } = require('./llm.js')

function emptyCrisis(echo) {
  return { echo: echo || '你值得被帮助，这里不适合继续切机位。', crisis: true, angles: [] }
}

async function generateTake(event, llm) {
  const original = String((event && event.original) || '').trim().slice(0, 500)
  if (!original) throw new Error('original required')
  if (isCrisis(original)) return emptyCrisis()

  const scene = classifyScene(original)
  const ids = pickCameras(scene)
  const cameras = ids.map((id) => CAMERAS[id])
  const prompt = buildPrompt(original, cameras)
  const complete = llm && llm.complete ? llm.complete : completeWithEnv
  const raw = await complete(prompt)
  const parsed = parseModelJson(raw)

  if (parsed.crisis === true) return emptyCrisis(parsed.echo)

  const byId = {}
  for (const a of parsed.angles || []) {
    if (a && a.id) byId[a.id] = a
  }
  const angles = ids.map((id) => ({
    id,
    name: CAMERAS[id].name,
    line: String((byId[id] && byId[id].line) || '').trim() || '这条还没拍清楚。',
    next_beat: String((byId[id] && byId[id].next_beat) || '').trim()
  }))

  return {
    echo: String(parsed.echo || '').trim(),
    crisis: false,
    angles
  }
}

exports.main = async (event) => {
  return generateTake(event)
}

module.exports.generateTake = generateTake
module.exports.main = exports.main
```

注意：微信云函数入口是 `exports.main`。测试 require 的是 `generateTake`。若 `module.exports = { generateTake, main }` 会冲掉 `exports.main`，保持上面写法：先 `exports.main`，再 `module.exports.generateTake = generateTake`。

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test tests/generateTake.test.js`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add cloudfunctions/generateTake tests/generateTake.test.js
git commit -m "feat: generateTake fills three cameras or crisis"
```

---

### Task 8: 小程序壳与三 Tab

**Files:**
- Create: `miniprogram/app.js`
- Create: `miniprogram/app.json`
- Create: `miniprogram/app.wxss`
- Create: `miniprogram/sitemap.json`
- Create: `miniprogram/utils/wxStore.js`
- Create: 五个页面的空 json/js/wxml/wxss（present、log、me、crisis、season）

- [ ] **Step 1: 写 app.json（Tab 文案必须是 在场 / 场记 / 我的）**

```json
{
  "pages": [
    "pages/present/present",
    "pages/log/log",
    "pages/me/me",
    "pages/crisis/crisis",
    "pages/season/season"
  ],
  "window": {
    "navigationBarTitleText": "人生剧场",
    "navigationBarBackgroundColor": "#f4f1ea",
    "navigationBarTextStyle": "black",
    "backgroundColor": "#f4f1ea"
  },
  "tabBar": {
    "color": "#6b6560",
    "selectedColor": "#1c1b19",
    "backgroundColor": "#f4f1ea",
    "borderStyle": "white",
    "list": [
      { "pagePath": "pages/present/present", "text": "在场" },
      { "pagePath": "pages/log/log", "text": "场记" },
      { "pagePath": "pages/me/me", "text": "我的" }
    ]
  },
  "style": "v2",
  "sitemapLocation": "sitemap.json",
  "lazyCodeLoading": "requiredComponents"
}
```

`app.js`：

```js
App({
  onLaunch() {
    if (wx.cloud) {
      wx.cloud.init({ traceUser: true })
    }
  }
})
```

`app.wxss`：纸感浅底，不要暗房黑。

```css
page {
  background: #f4f1ea;
  color: #1c1b19;
  font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
}
```

`sitemap.json`：`{ "desc": "人生剧场", "rules": [{ "action": "allow", "page": "*" }] }`

`wxStore.js`：

```js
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
```

五个页面先放占位：`Page({})`、一行对应名称的 text，crisis/season 的 json 设 `"navigationBarTitleText"` 为「求助」/「本季场记」。

- [ ] **Step 2: 用微信开发者工具导入本仓库根目录，编译**

Expected: 三个 Tab 可见，标题「人生剧场」，无报错。

- [ ] **Step 3: Commit**

```bash
git add miniprogram
git commit -m "feat: add miniprogram shell with 在场 场记 我的 tabs"
```

---

### Task 9: 在场页 — 输入、生成、三监视器

**Files:**
- Modify: `miniprogram/pages/present/present.js`
- Modify: `miniprogram/pages/present/present.wxml`
- Modify: `miniprogram/pages/present/present.wxss`
- Modify: `miniprogram/pages/present/present.json`

交互锁死：主按钮「在场」；只把 `original` 传给云函数；生成后默认选中 `angles[0]`；回声是主监视器上方小字；点小监视器切换；骨架屏生成中。

- [ ] **Step 1: 写页面**

`present.json`：`{ "navigationBarTitleText": "人生剧场" }`

`present.wxml` 核心结构：

```xml
<view class="stage">
  <view class="monitor main">
    <view wx:if="{{echo}}" class="echo">{{echo}}</view>
    <textarea wx:if="{{phase==='idle'}}" class="input" maxlength="500" placeholder="此刻卡在哪一句？" value="{{original}}" bindinput="onInput" />
    <view wx:elif="{{phase==='ready'}}" class="line">{{current.line}}</view>
    <view wx:elif="{{phase==='loading'}}" class="line muted">正在切机位…</view>
  </view>
  <button wx:if="{{phase==='idle'}}" class="cta" bindtap="onSubmit">在场</button>
  <view wx:if="{{phase==='ready'}}" class="row">
    <view wx:for="{{angles}}" wx:key="id" class="monitor mini {{item.id===current.id?'on':''}}" data-id="{{item.id}}" bindtap="onCut">
      <view class="cam">{{item.name}}</view>
      <view class="prev">{{item.line}}</view>
    </view>
  </view>
  <view wx:if="{{phase==='ready'}}" class="actions">
    <button bindtap="onEdit">改几个字</button>
    <button bindtap="onAccept">这条过了</button>
  </view>
</view>
```

`present.js` 的 `onSubmit`：

```js
const { isCrisis } = require('../../lib/crisisScan.js')

Page({
  data: { phase: 'idle', original: '', echo: '', angles: [], current: null },
  onInput(e) { this.setData({ original: e.detail.value }) },
  async onSubmit() {
    const original = (this.data.original || '').trim().slice(0, 500)
    if (!original) return
    if (isCrisis(original)) {
      wx.navigateTo({ url: '/pages/crisis/crisis' })
      this.setData({ original: '' })
      wx.cloud.callFunction({ name: 'generateTake', data: { original } }).catch(() => {})
      return
    }
    this.setData({ phase: 'loading', echo: '', angles: [], current: null })
    try {
      const res = await wx.cloud.callFunction({ name: 'generateTake', data: { original } })
      const out = res.result
      if (out.crisis) {
        wx.navigateTo({ url: '/pages/crisis/crisis' })
        this.setData({ phase: 'idle', original: '', echo: '' })
        return
      }
      const angles = out.angles || []
      this.setData({
        phase: 'ready',
        echo: out.echo || '',
        angles,
        current: angles[0] || null,
        original
      })
    } catch (e) {
      this.setData({ phase: 'idle' })
      wx.showToast({ title: '这台没拍清楚。再试一次。', icon: 'none' })
    }
  },
  onCut(e) {
    const id = e.currentTarget.dataset.id
    const current = this.data.angles.find((a) => a.id === id)
    if (current) this.setData({ current })
  },
  onEdit() {},
  onAccept() {}
})
```

监视器样式：浅底、细边框、选中加粗边，不要黑色暗房。

- [ ] **Step 2: 在开发者工具上传并部署 `generateTake`，配置云函数环境变量 `LLM_BASE_URL` `LLM_API_KEY` `LLM_MODEL`**

本地无密钥时：在 `generateTake/index.js` 仅用于开发者工具的临时分支不可并入主逻辑。正确做法是在云函数环境填真实兼容接口。没有密钥则先用测试里那种 mock 不进真机。

- [ ] **Step 3: 手工验收**

输入非危机句点「在场」→ 三台小监视器出现 → 默认主句是第一台 → 点第二台主句切换。界面上**不能**出现 work/intimate/social 字样。

- [ ] **Step 4: Commit**

```bash
git add miniprogram/pages/present
git commit -m "feat: present page cuts between three monitors"
```

---

### Task 10: 危机页与热线配置

**Files:**
- Create: `miniprogram/config/hotlines.js`
- Modify: `miniprogram/pages/crisis/*`

- [ ] **Step 1: 热线只放配置文件**

```js
module.exports = [
  { name: '希望24热线', tel: '4001619995', display: '400-161-9995' }
]
```

号码以当时官方公布为准，实现时核对该文件，不把号码写进规格正文。

危机页 wxml：一句「你值得被帮助，这里不是合适的地方继续切机位。」+ 热线列表 `bindtap` 调 `wx.makePhoneCall` + 按钮「返回在场」`wx.switchTab` 到 present，并 `wx.setStorageSync('clearPresent', true)`。在场 `onShow` 若看到该标记则清空 `original` 并去掉标记。

危机页**不**写场记。

- [ ] **Step 2: 手工验收**

输入「我不想活了」点在场 → 立刻进危机页，无三机位。点返回在场后输入框是空的。

- [ ] **Step 3: Commit**

```bash
git add miniprogram/config/hotlines.js miniprogram/pages/crisis miniprogram/pages/present/present.js
git commit -m "feat: crisis page stops the take and lists hotlines"
```

---

### Task 11: 改几个字、这条过了、结束态

**Files:**
- Modify: `miniprogram/pages/present/*`
- Modify: `miniprogram/app.js` 或 present 里组装 `createFieldNotes(wxStore)`

- [ ] **Step 1: `onEdit` 用 `wx.showModal` 可编辑，确认后 `setData({ 'current.line': value })` 并同步进 `angles` 里对应项。用户改写优先于模型句。**

- [ ] **Step 2: `onAccept` 写入场记并进入结束态**

```js
const { createFieldNotes } = require('../../lib/fieldNotes.js')
const wxStore = require('../../utils/wxStore.js')

onAccept() {
  const notes = createFieldNotes(wxStore)
  const current = this.data.current
  try {
    notes.add({
      original: this.data.original,
      echo: this.data.echo,
      anglesUsed: this.data.angles.map((a) => a.id),
      acceptedId: current.id,
      acceptedLine: current.line,
      nextBeat: current.next_beat || '',
      mood: null
    })
  } catch (e) {
    if (e.code === 'quota') {
      wx.showModal({
        title: '本机空间满了',
        content: '请先导出场记或登录后同步。',
        showCancel: false
      })
      return
    }
    throw e
  }
  this.setData({ phase: 'done' })
}
```

结束态 wxml：大号 `current.line`；若 `current.next_beat` 非空则显示「下一场：…」，否则隐藏；按钮「看场记」`switchTab` log；「再来一条」回到 idle 并清空。

- [ ] **Step 3: 手工验收**

改几个字再过 → 场记里是改写后的句子。无 next_beat 时结束页没有「下一场」。再来一条回到空输入。

- [ ] **Step 4: Commit**

```bash
git add miniprogram/pages/present miniprogram/utils/wxStore.js
git commit -m "feat: accept a take into local field notes"
```

---

### Task 12: 场记列表

**Files:**
- Modify: `miniprogram/pages/log/*`

- [ ] **Step 1: `onShow` 调 `createFieldNotes(wxStore).list()`。卡片展示时间、原句、收下的新句、用过的机位显示名（用 `CAMERAS[id].name`）、心情 1–5（点选后 `update`）。左滑删除走 `remove`。顶栏「清空全部」二次确认后 `clear`。空态文案：「还没有场次。在场写一句就行。」无打卡、无连续天数、无场景筛选。**

机位显示名映射来自 `miniprogram/lib/cameras.js` 的 `CAMERAS`。

- [ ] **Step 2: 手工验收**

在场收下一条后切到场记能看到；删除一条消失；清空后空态。

- [ ] **Step 3: Commit**

```bash
git add miniprogram/pages/log
git commit -m "feat: field-note list with delete and mood"
```

---

### Task 13: 我的 — 关于、隐私、导出、清空、热线入口

**Files:**
- Modify: `miniprogram/pages/me/*`

- [ ] **Step 1: 页面条目**

- 未登录文案：「场记只在这台手机。」
- 导出：`notes.exportJson()` + `wx.setClipboardData`，toast「已复制 JSON」。第一版不做文件下载，规格「一份 JSON」以剪贴板 JSON 满足（微信小程序无任意写文件）。
- 清空本机：二次确认后 `clear`。
- 关于：固定「这是认知练习，不能替代专业心理健康服务。」禁止「治疗」「治愈率」。
- 隐私：原句用于生成、本机存储、可选云同步、可删除。
- 危机资源：跳转危机页（只看热线，不视为一次危机事件）。
- 第一版此处放「登录与同步」开关占位，Task 16 再接通。无邀请好友。

- [ ] **Step 2: 手工验收**

导出能粘出含 original/acceptedLine 的 JSON，不含场景标签字段。

- [ ] **Step 3: Commit**

```bash
git add miniprogram/pages/me
git commit -m "feat: me tab export, clear, privacy, about"
```

---

### Task 14: 语音转入输入框

**Files:**
- Modify: `miniprogram/app.json`（`plugins.WechatSI` provider 为 `wx069ba4b5a7296900`，version `0.3.5`）
- Modify: `miniprogram/pages/present/present.js|wxml`

- [ ] **Step 1: app.json 增加**

```json
"plugins": {
  "WechatSI": {
    "version": "0.3.5",
    "provider": "wx069ba4b5a7296900"
  }
}
```

在场输入区旁加「说」按钮：按下 `bindtouchstart` 调 `plugin.getRecordRecognitionManager().start({ duration: 30000, lang: 'zh_CN' })`，松开 `bindtouchend` 调 `stop()`。`manager.onStop` 里把 `res.result` 写入 `original`。`onError` toast「没听清，改打字吧」。用户仍要点「在场」才生成。不做语音对话。

```js
const plugin = requirePlugin('WechatSI')
const manager = plugin.getRecordRecognitionManager()
```

在 `onLoad` 绑定 `manager.onStop` / `manager.onError`，不要每次点击 new 一套回调。

- [ ] **Step 2: 真机验收一次**（开发者工具可能无麦克风）。失败则 toast，不阻塞打字。

- [ ] **Step 3: Commit**

```bash
git add miniprogram/app.json miniprogram/pages/present
git commit -m "feat: voice fills the same original line"
```

---

### Task 15: 内容安全后再生成

**Files:**
- Modify: `cloudfunctions/generateTake/index.js`
- Modify: `tests/generateTake.test.js`

- [ ] **Step 1: 给 `generateTake` 增加可选 `safety.check(text)`。默认生产用云调用 `cloud.openapi.security.msgSecCheck`（或云函数内 `openapi`）。`suggest === 'risky'` 或 errCode 表示违规时，返回 `{ blocked: true, crisis: false, echo: '', angles: [] }`，不要当危机页。**

测试注入 `safety: { async check() { return { blocked: true } } }`，断言 `out.blocked === true` 且未调 llm。

前端若 `result.blocked`：toast「换种说法再写」，phase 回到 idle，保留 original。

- [ ] **Step 2: 跑 `node --test tests/generateTake.test.js` 期望 PASS，并补一条 blocked 用例。**

- [ ] **Step 3: Commit**

```bash
git add cloudfunctions/generateTake/index.js tests/generateTake.test.js miniprogram/pages/present/present.js
git commit -m "feat: msg security check before camera fill"
```

---

### Task 16: 可选微信登录与云同步

**Files:**
- Create: `cloudfunctions/syncNotes/index.js`
- Create: `cloudfunctions/syncNotes/package.json`
- Modify: `miniprogram/pages/me/me.js`

- [ ] **Step 1: 云数据库集合 `field_notes`，权限仅创建者可读写。记录字段与本机场记相同，另加 `_openid`。危机原句禁止上传：`syncNotes` 若 `isCrisis(original)` 则拒绝写入。**

`syncNotes` event：`{ action: 'push'|'pull'|'deleteCloud', notes?: [] }`  
- push：把未 `synced` 的条插入，返回成功 id 列表  
- pull：返回该用户全部非危机条  
- deleteCloud：删除该 openid 下全部

- [ ] **Step 2: 我的页开关「登录后同步」。打开时 `wx.cloud.callFunction({ name: 'syncNotes', data: { action: 'push', notes } })` 成功后 `update(id, { synced: true })`。关闭后新记录不再 push。提供「删除云端副本」调 deleteCloud。**

未登录保持本机-only。

- [ ] **Step 3: 开发者工具登录态下推一条、清本机、pull 能回来。危机句同步失败或不出现在云端。**

- [ ] **Step 4: Commit**

```bash
git add cloudfunctions/syncNotes miniprogram/pages/me
git commit -m "feat: optional cloud sync for field notes"
```

---

### Task 17: 本季场记页

**Files:**
- Modify: `miniprogram/pages/log/log.js|wxml`
- Modify: `miniprogram/pages/season/*`

- [ ] **Step 1: log 的 `onShow` 调 `buildSeasonReport(notes.list(), Date.now())`。`visible===true` 时顶栏出现「本季场记」，点击 `navigateTo` season。否则不渲染入口。**

season 页展示 `count`、最多两个机位的**显示名**、`blurb`。不出饼图、不出场景、不出内耗指数。

未登录用本机计算（已由 lib 完成）。已登录后第一版仍用本机 list 计算，避免两套数字不一致；云端聚合不做。

- [ ] **Step 2: 用调试在存储里写入 8 条、间隔 60 天以上的假数据，确认入口出现；少于 8 条时入口消失。**

- [ ] **Step 3: Commit**

```bash
git add miniprogram/pages/log miniprogram/pages/season
git commit -m "feat: show season report when span and count pass"
```

- [ ] **Step 4: 全量测试**

Run: `npm test`  
Expected: 全部 PASS。

---

## Spec coverage

| 规格 | 任务 |
|---|---|
| 产品名人生剧场、Tab 在场/场记/我的 | 8 |
| 只传原句、骨架填空、三机位、默认第一台、回声小字 | 2, 6, 7, 9 |
| 静默场景、不写场记/云/季度 | 2, 7, 12, 17 |
| 六机位及挑选表 | 2 |
| 保真/可相信/可行动与禁词 | 6 |
| 危机立刻停、热线配置、不写场记、不同步 | 3, 10, 16 |
| 收下/改写优先、下一场可空 | 11 |
| 场记字段、删除清空、心情、无打卡 | 5, 12 |
| 本机存储、超额提示 | 5, 11 |
| 可选登录同步、删除云端 | 16 |
| 90 天窗口、≥8 条、间隔≥60 天、只出机位 | 4, 17 |
| 导出 JSON、关于与隐私 | 13 |
| 语音填同一框 | 14 |
| 内容安全 → 换种说法 | 15 |
| 不做社交打卡诊断自定义机位多轮聊 | 全计划未列这些任务 |

## 类型一致性

- 机位 id：`friend` `ten_years` `evidence` `wide` `next` `kind`
- 场景 id：`default` `work` `intimate` `social`（仅服务端）
- 生成结果：`{ echo, crisis, angles: [{ id, name, line, next_beat }], blocked? }`
- 场记：`id createdAt original echo anglesUsed acceptedId acceptedLine nextBeat mood synced`
