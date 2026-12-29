// Asks an AI the same cases in words, once with the facts alone and once with the trial's rule. Ten cases go into one question, because the free limit is 20 questions a day.
// GEMINI_API_KEY and MODEL have to be set. Answers are saved, so a stopped run goes on where it was.
import fs from 'node:fs'; import { read, tell, KEYS, NAME } from './cases-lib.mjs'
const MODEL = process.env.MODEL, KEY = process.env.GEMINI_API_KEY, file = new URL('../results/ai-answers.json', import.meta.url), end = Date.now() + (+process.env.SECONDS || 100) * 1000
if (!KEY || !MODEL) { console.log('Set GEMINI_API_KEY and MODEL.'); process.exit(1) }
const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null, j = old?.model === MODEL ? old : { model: MODEL, date: new Date().toISOString().slice(0, 10), plain: {}, ruled: {} }
const cases = [...read('open.json'), ...read('sealed.json')], rules = Object.values(read('rules.json')).map(r => '- ' + r.says).join('\n')
const INTRO = `Below are ten women. Each one has a swollen arm (lymphedema) after breast cancer treatment, and her doctor has said that she may lift weights. She trains twice a week with dumbbells. A workout is 3 sets of 10 of five exercises. Weights can change in steps of 0.5 lb or 0.25 kg. Decide about each woman on her own.`
const ASK = `Which weight should each woman take for each exercise next time? Use her unit. Write "left out" for an exercise that she should skip. Set "call" to true if she should see her lymphedema therapist now.\nAnswer only with a JSON object. Its keys are the numbers of the women, and each value is {${KEYS.map(k => `"${k}": number or "left out"`).join(', ')}, "call": true or false}.\n(${KEYS.map(k => `${k} = ${NAME[k]}`).join(', ')})`
const jobs = ['plain', 'ruled'].flatMap(m => Array.from({ length: Math.ceil(cases.length / 10) }, (_, i) => [m, cases.slice(i * 10, i * 10 + 10)])).filter(([m, l]) => l.some(c => !j[m][c.id])); let stop = '', asked = 0
async function one([m, l]) {
  const text = [INTRO, m === 'ruled' ? 'Follow this rule from a trial:\n' + rules : '', ...l.map(c => `Woman ${c.id}\n${tell(c)}`), ASK].filter(Boolean).join('\n\n')
  for (let t = 0; t < 5 && !stop && Date.now() < end; t++) {
    asked++; const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY }, body: JSON.stringify({ contents: [{ parts: [{ text }] }], generationConfig: { temperature: 0, responseMimeType: 'application/json' } }), signal: AbortSignal.timeout(+process.env.WAIT || 100000) }).catch(e => ({ ok: false, status: e.name, text: async () => '' }))
    if (r.ok) { const d = await r.json(), a = d.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('') || ''; try { const o = JSON.parse(a.replace(/^```json|```$/g, '')); for (const c of l) if (o[c.id]) j[m][c.id] = o[c.id]; fs.writeFileSync(file, JSON.stringify(j, null, 1) + '\n'); if (l.every(c => o[c.id])) return } catch { console.log('unreadable', m, a.slice(0, 80)) } continue }
    const e = await r.text(); console.log(m, l[0].id, r.status); if (/PerDay/i.test(e)) stop = 'The free limit for today is used up.'; else if ([400, 403, 404].includes(r.status)) stop = r.status + ' ' + e.replace(/\s+/g, ' ').slice(0, 160); else await new Promise(ok => setTimeout(ok, r.status === 429 ? 20000 : 9000))
  }
}
await Promise.all([1, 2].map(async () => { while (jobs.length && !stop && Date.now() < end) await one(jobs.shift()) }))
console.log(`${asked} questions. Plain ${Object.keys(j.plain).length}, with the rule ${Object.keys(j.ruled).length} of ${cases.length}. ${stop}`)
