import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { joined, readme } from './publish.mjs'
const T = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
test("the numbers in the README and on the judges' page are the saved ones", () => { assert.equal(T('public/results.json'), joined()); assert.equal(readme(T('README.md')), T('README.md')) })
test('every file that CLAIMS.md and the README name exists', () => { for (const f of ['CLAIMS.md', 'README.md']) for (const [, p] of T(f).matchAll(/`((?:public|server|test|results|cases|docs)\/[\w./-]+)`/g)) assert.ok(fs.existsSync(new URL('../' + p, import.meta.url)), `${f}: ${p}`) })
