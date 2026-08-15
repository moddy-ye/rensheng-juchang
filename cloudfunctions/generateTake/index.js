const { CAMERAS, classifyScene, pickCameras } = require('./cameras.js')
const { isCrisis } = require('./crisisScan.js')
const { buildPrompt, parseModelJson } = require('./prompt.js')
const { completeWithEnv } = require('./llm.js')

function emptyCrisis(echo) {
  return { echo: echo || '你值得被帮助，这里不适合继续切机位。', crisis: true, angles: [] }
}

function blocked() {
  return { blocked: true, crisis: false, echo: '', angles: [] }
}

async function cloudMsgSecCheck(text) {
  const cloud = require('wx-server-sdk')
  cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
  try {
    const res = await cloud.openapi.security.msgSecCheck({ content: text })
    const suggest = res && res.result && res.result.suggest
    if (suggest === 'risky' || (res && res.errCode && res.errCode !== 0)) {
      return { blocked: true }
    }
    return { blocked: false }
  } catch (e) {
    if (e && e.errCode === 87014) return { blocked: true }
    throw e
  }
}

async function generateTake(event, llm, safety) {
  const original = String((event && event.original) || '').trim().slice(0, 500)
  if (!original) throw new Error('original required')
  if (isCrisis(original)) return emptyCrisis()

  const check = safety && safety.check
  if (typeof check === 'function') {
    const s = await check(original)
    if (s && s.blocked) return blocked()
  }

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
  return generateTake(event, null, { check: cloudMsgSecCheck })
}

module.exports.generateTake = generateTake
module.exports.main = exports.main
