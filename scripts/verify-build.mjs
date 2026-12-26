import { readFileSync, readdirSync, statSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Script } from 'node:vm'

const path = 'dist/index.html'
assert.deepEqual(readdirSync('dist'), ['index.html'])
const html = readFileSync(path, 'utf8')
assert.doesNotMatch(html, /<(?:script|img|audio)\b[^>]*\bsrc\s*=/i)
assert.doesNotMatch(html, /<link\b[^>]*href="(?!data:)/i)
assert.match(html, /<style>[^]+<\/style>/)
const scripts = [...html.matchAll(/<script>([^]*?)<\/script>/g)]
assert.equal(scripts.length, 1)
new Script(scripts[0][1])
console.log('Verified one inline HTML document, ' + statSync(path).size.toLocaleString('en-US') + ' bytes.')
