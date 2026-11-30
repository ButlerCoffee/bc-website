/**
 * sitemap.mjs — runs after every build (npm "postbuild").
 *
 * Writes dist/sitemap.xml for Google: the fixed pages plus every visible
 * tier, machine, store product, legal page and published blog post.
 * Tiers, machines, products and legal pages come from src/data/snapshot.json
 * (refreshed by snapshot.mjs before the build); blog posts are fetched from
 * the Apps Script API. Admin saves trigger a rebuild, so the sitemap follows.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const ORIGIN = 'https://butler.coffee'
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(root, 'dist/sitemap.xml')

function apiUrl() {
  if (process.env.VITE_BUTLER_API_URL) return process.env.VITE_BUTLER_API_URL
  for (const f of ['.env.local', '.env']) {
    const p = join(root, f)
    if (!existsSync(p)) continue
    const m = readFileSync(p, 'utf8').match(/^VITE_BUTLER_API_URL=(.+)$/m)
    if (m) return m[1].trim()
  }
  return ''
}

// Same rules as src/data/machinesApi.js
function slugify(str = '') {
  return str.toLowerCase()
    .replace(/[àáâãä]/g, 'a').replace(/[èéêë]/g, 'e')
    .replace(/[ìíîï]/g, 'i').replace(/[òóôõö]/g, 'o')
    .replace(/[ùúûü]/g, 'u').replace(/ñ/g, 'n')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

const TIER_SLUGS = { 'Base Coffee': 'base', 'Explorer Coffee': 'explorer', 'Alpine Coffee': 'alpine', 'Summit Coffee': 'summit' }

const day = v => {
  const d = v ? new Date(v) : null
  return d && !isNaN(d) ? d.toISOString().slice(0, 10) : null
}

async function blogPosts(url) {
  if (!url) return []
  try {
    const res = await fetch(`${url}?sheet=blog`, { redirect: 'follow' })
    const json = await res.json()
    return Array.isArray(json.data) ? json.data.filter(p => p && p.slug && p.status === 'published') : []
  } catch { return [] }
}

const snap = JSON.parse(readFileSync(join(root, 'src/data/snapshot.json'), 'utf8'))
const urls = []
const add = (path, lastmod) => urls.push({ loc: ORIGIN + path, lastmod: day(lastmod) })

for (const p of ['/', '/subscriptions', '/store/coffee', '/store/machines', '/store/machines/jura',
  '/calculator', '/vs-pods', '/blog', '/about', '/contact', '/portal']) add(p)

for (const t of snap.subs || []) {
  const slug = TIER_SLUGS[t.title]
  if (slug) add(`/subscriptions/${slug}`, t.updatedAt)
}

const products = (snap.products || []).filter(p => p.visible !== false && p.slug)
if (products.some(p => p.category === 'goods')) add('/store/goods')
for (const p of products) add(`/store/product/${p.slug}`, p.updatedAt)

for (const m of (snap.machines || []).filter(m => m.visible)) {
  add(`/store/machines/${m.slug || slugify(`${m.brand}-${m.name}`)}`, m.updatedAt)
}

for (const l of (snap.legal || []).filter(l => l.slug && l.visible !== false)) add(`/legal/${l.slug}`, l.updatedAt)

for (const b of await blogPosts(apiUrl())) add(`/blog/${b.slug}`, b.updatedAt)

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...new Map(urls.map(u => [u.loc, u])).values()].map(u =>
  `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`
writeFileSync(OUT, xml)
console.log(`[sitemap] Wrote ${urls.length} URLs to dist/sitemap.xml`)
