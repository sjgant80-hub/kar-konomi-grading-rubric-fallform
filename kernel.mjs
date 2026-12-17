// kernel.mjs
// Pure utility functions for a client‑side grading slip.
// No imports, no I/O, all errors reported via {ok:false, why:…}

export const MAX_QUESTION_ID = 9999

// Helper: turn an ArrayBuffer into a hex string.
function toHex(buf) {
  const bytes = new Uint8Array(buf)
  return Array.from(bytes)
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

// Helper: SHA‑256 of a UTF‑8 string, returns a Promise<string> (hex).
async function sha256Hex(str) {
  const encoder = new TextEncoder()
  const data = encoder.encode(str)
  const hash = await crypto.subtle.digest('SHA-256', data)
  return toHex(hash)
}

/**
 * Validate a rubric definition.
 * @param {Array} rubric – array of {id:number, question:string, maxScore:number}
 * @returns {{ok:true, data:Array}|{ok:false, why:string}}
 */
export function validateRubric(rubric) {
  if (!Array.isArray(rubric)) return {ok:false, why: 'rubric must be an array'}
  const ids = new Set()
  for (const q of rubric) {
    if (typeof q !== 'object' || q === null) return {ok:false, why: 'each entry must be an object'}
    const {id, question, maxScore} = q
    if (typeof id !== 'number' || !Number.isInteger(id) || id < 0 || id > MAX_QUESTION_ID) {
      return {ok:false, why: `invalid id ${id}`}
    }
    if (ids.has(id)) return {ok:false, why: `duplicate id ${id}`}
    ids.add(id)
    if (typeof question !== 'string' || question.trim() === '') return {ok:false, why: `question missing for id ${id}`}
    if (typeof maxScore !== 'number' || maxScore <= 0) return {ok:false, why: `bad maxScore for id ${id}`}
  }
  return {ok:true, data:rubric}
}

/**
 * Validate a scores object against a rubric.
 * @param {Array} rubric – as validated by validateRubric
 * @param {Object} scores – map id → numeric score
 * @returns {{ok:true, scores:Object}|{ok:false, why:string}}
 */
export function collectScores(rubric, scores) {
  if (typeof scores !== 'object' || scores === null) return {ok:false, why:'scores must be an object'}
  const result = {}
  for (const {id, maxScore} of rubric) {
    const raw = scores[id]
    if (raw === undefined) return {ok:false, why:`missing score for id ${id}`}
    const val = Number(raw)
    if (!Number.isFinite(val) || val < 0 || val > maxScore) {
      return {ok:false, why:`score out of range for id ${id}`}
    }
    result[id] = val
  }
  return {ok:true, scores:result}
}

/**
 * Produce a sealed payload: JSON + SHA‑256 hash.
 * @param {Array} rubric
 * @param {Object} scores
 * @returns {Promise<{ok:true, payload:string, hash:string}>}
 */
export async function generateSeal(rubric, scores) {
  const payload = JSON.stringify({rubric, scores})
  const hash = await sha256Hex(payload)
  return {ok:true, payload, hash}
}

/**
 * Encode a sealed slip into a URL fragment.
 * Example: https://example.com#payload=…&hash=…
 * @param {Array} rubric
 * @param {Object} scores
 * @returns {Promise<string>} – the fragment (without leading '#')
 */
export async function encodeLink(rubric, scores) {
  const {payload, hash} = await generateSeal(rubric, scores)
  const enc = encodeURIComponent
  return `payload=${enc(payload)}&hash=${enc(hash)}`
}

/**
 * Verify a fragment produced by encodeLink.
 * @param {string} fragment – e.g. "payload=…&hash=…"
 * @returns {Promise<{ok:true, rubric:Array, scores:Object}|{ok:false, why:string}>}
 */
export async function verifySeal(fragment) {
  const parts = new URLSearchParams(fragment)
  const payload = parts.get('payload')
  const hash = parts.get('hash')
  if (!payload || !hash) return {ok:false, why:'missing payload or hash'}
  const decoded = decodeURIComponent(payload)
  const recomputed = await sha256Hex(decoded)
  if (recomputed !== hash) return {ok:false, why:'hash mismatch'}
  let obj
  try { obj = JSON.parse(decoded) } catch {
    return {ok:false, why:'payload not valid JSON'}
  }
  if (!obj.rubric || !obj.scores) return {ok:false, why:'payload missing fields'}
  return {ok:true, rubric:obj.rubric, scores:obj.scores}
}
