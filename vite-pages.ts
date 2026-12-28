import type { Plugin } from 'vite'
import { pageMeta, privatePages, publicPages, SITE, type PageMeta } from './src/lib/pageMeta'

const esc = (value: string) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

function head(meta: PageMeta): string {
  const url = `${SITE}${meta.path}`
  const lines = [
    `<title>${esc(meta.title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    meta.listed ? '' : '<meta name="robots" content="noindex" />',
    '<meta property="og:type" content="website" />',
    '<meta property="og:site_name" content="JourneyCook" />',
    '<meta property="og:locale" content="en_IN" />',
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    `<meta property="og:description" content="${esc(meta.description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(meta.image)}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${esc(meta.imageAlt)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
  ]
  if (meta.path === '/' && meta.listed) {
    const about = { '@context': 'https://schema.org', '@type': 'TravelAgency', name: 'JourneyCook', url: SITE, logo: `${SITE}/apple-touch-icon.png`, image: meta.image, description: meta.description }
    lines.push(`<script type="application/ld+json">${JSON.stringify(about).replaceAll('<', '\\u003c')}</script>`)
  }
  return lines.filter(Boolean).join('\n    ')
}

const START = '<!-- page -->'
const END = '<!-- /page -->'
const fill = (html: string, meta: PageMeta) => `${html.slice(0, html.indexOf(START))}${START}\n    ${head(meta)}\n    ${html.slice(html.indexOf(END))}`

/**
 * Link previews and some search engines read a page without running it, so each public page is also written as its own file
 * with its own title, description and picture. The app that loads in it is the same one. Also writes the sitemap and robots file.
 */
export function pageFiles(): Plugin {
  return {
    name: 'journeycook-pages',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!html.includes(START) || !html.includes(END)) throw new Error('index.html has lost its page markers.')
        return fill(html, pageMeta({ page: 'home' }))
      },
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const index = bundle['index.html']
        if (index?.type !== 'asset') return
        const html = String(index.source)
        const listed = publicPages()
        for (const meta of [...listed, ...privatePages()]) {
          if (meta.path !== '/') this.emitFile({ type: 'asset', fileName: `${meta.path.slice(1)}.html`, source: fill(html, meta) })
        }
        const urls = listed.map((meta) => `  <url><loc>${esc(`${SITE}${meta.path}`)}</loc></url>`).join('\n')
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n` })
        this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nDisallow: /api/\nDisallow: /crm\nDisallow: /dashboard\n\nSitemap: ${SITE}/sitemap.xml\n` })
      },
    },
  }
}
