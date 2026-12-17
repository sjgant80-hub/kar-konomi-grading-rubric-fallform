import { test, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as K from './kernel.mjs';
import { MAX_QUESTION_ID, validateRubric, collectScores, generateSeal, encodeLink, verifySeal } from './kernel.mjs';

// kernel.test.mjs
// The test runner (node:test) and assert are provided globally.
// All exports from kernel.mjs are also in scope.

test('validateRubric – accepts boundary ids 0 and MAX', () => {
  const rubric = [
    {id:0, question:'Zero', maxScore:5},
    {id:MAX_QUESTION_ID, question:'Max', maxScore:5}
  ]
  const res = validateRubric(rubric)
  assert.deepStrictEqual(res, {ok:true, data:rubric})
})

test('validateRubric – rejects id below 0', () => {
  const rubric = [{id:-1, question:'Neg', maxScore:5}]
  const res = validateRubric(rubric)
  assert.strictEqual(res.ok, false)
  assert.match(res.why, /invalid id/)
})

test('validateRubric – rejects id above MAX', () => {
  const rubric = [{id:MAX_QUESTION_ID + 1, question:'Too big', maxScore:5}]
  const res = validateRubric(rubric)
  assert.strictEqual(res.ok, false)
  assert.match(res.why, /invalid id/)
})

test('validateRubric – rejects non‑integer id', () => {
  const rubric = [{id:1.5, question:'Float', maxScore:5}]
  const res = validateRubric(rubric)
  assert.strictEqual(res.ok, false)
  assert.match(res.why, /invalid id/)
})

test('validateRubric – rejects null entry', () => {
  const rubric = [null]
  const res = validateRubric(rubric)
  assert.strictEqual(res.ok, false)
  assert.match(res.why, /object/)
})

test('validateRubric – rejects missing question', () => {
  const rubric = [{id:1, question:'   ', maxScore:5}]
  const res = validateRubric(rubric)
  assert.strictEqual(res.ok, false)
  assert.match(res.why, /question missing/)
})

test('validateRubric – rejects maxScore <= 0', () => {
  const rubricZero = [{id:1, question:'Q', maxScore:0}]
  const rubricNeg = [{id:2, question:'Q', maxScore:-3}]
  assert.strictEqual(validateRubric(rubricZero).ok, false)
  assert.strictEqual(validateRubric(rubricNeg).ok, false)
})

test('collectScores – accepts boundary scores 0 and maxScore', () => {
  const rubric = [
    {id:1, question:'Low', maxScore:5},
    {id:2, question:'High', maxScore:10}
  ]
  const scores = {1:0, 2:10}
  const res = collectScores(rubric, scores)
  assert.deepStrictEqual(res, {ok:true, scores:{1:0,2:10}})
})

test('collectScores – rejects score below 0', () => {
  const rubric = [{id:1, question:'Q', maxScore:5}]
  const scores = {1:-0.1}
  const res = collectScores(rubric, scores)
  assert.strictEqual(res.ok, false)
  assert.match(res.why, /out of range/)
})

test('collectScores – rejects score above maxScore', () => {
  const rubric = [{id:1, question:'Q', maxScore:5}]
  const scores = {1:5.1}
  const res = collectScores(rubric, scores)
  assert.strictEqual(res.ok, false)
  assert.match(res.why, /out of range/)
})

test('collectScores – rejects missing score entry', () => {
  const rubric = [{id:1, question:'Q', maxScore:5}]
  const scores = {}
  const res = collectScores(rubric, scores)
  assert.strictEqual(res.ok, false)
  assert.match(res.why, /missing score/)
})

test('collectScores – rejects non‑object scores', () => {
  const rubric = [{id:1, question:'Q', maxScore:5}]
  const res = collectScores(rubric, null)
  assert.strictEqual(res.ok, false)
  assert.match(res.why, /must be an object/)
})

test('verifySeal – missing payload only', async () => {
  const frag = 'hash=abc123'
  const verified = await verifySeal(frag)
  assert.strictEqual(verified.ok, false)
  assert.match(verified.why, /missing payload or hash/)
})

test('verifySeal – missing hash only', async () => {
  const frag = 'payload=' + encodeURIComponent('{}')
  const verified = await verifySeal(frag)
  assert.strictEqual(verified.ok, false)
  assert.match(verified.why, /missing payload or hash/)
})

test('verifySeal – payload missing rubric field', async () => {
  const payloadObj = {scores:{1:2}}
  const payload = encodeURIComponent(JSON.stringify(payloadObj))
  const hash = await (async () => {
    const encoder = new TextEncoder()
    const data = encoder.encode(JSON.stringify(payloadObj))
    const h = await crypto.subtle.digest('SHA-256', data)
    return Array.from(new Uint8Array(h)).map(b=>b.toString(16).padStart(2,'0')).join('')
  })()
  const frag = `payload=${payload}&hash=${hash}`
  const verified = await verifySeal(frag)
  assert.strictEqual(verified.ok, false)
  assert.match(verified.why, /payload missing fields/)
})

test('verifySeal – payload missing scores field', async () => {
  const payloadObj = {rubric:[]}
  const payload = encodeURIComponent(JSON.stringify(payloadObj))
  const hash = await (async () => {
    const encoder = new TextEncoder()
    const data = encoder.encode(JSON.stringify(payloadObj))
    const h = await crypto.subtle.digest('SHA-256', data)
    return Array.from(new Uint8Array(h)).map(b=>b.toString(16).padStart(2,'0')).join('')
  })()
  const frag = `payload=${payload}&hash=${hash}`
  const verified = await verifySeal(frag)
  assert.strictEqual(verified.ok, false)
  assert.match(verified.why, /payload missing fields/)
})
