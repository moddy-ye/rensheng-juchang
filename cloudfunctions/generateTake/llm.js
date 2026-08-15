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
