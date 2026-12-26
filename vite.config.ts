import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import type { HtmlTagDescriptor, Plugin } from 'vite'

const defaultPublicSiteUrl = 'https://bearlife-64000.curiocraft.workers.dev/'

function publicMetadata(): Plugin {
  return {
    name: 'public-metadata',
    apply: 'build',
    transformIndexHtml() {
      const tags: HtmlTagDescriptor[] = []
      const branch = process.env.WORKERS_CI_BRANCH
      if (branch && branch !== 'main') {
        tags.push({ tag: 'meta', attrs: { name: 'robots', content: 'noindex' } })
      }

      const siteUrl = process.env.PUBLIC_SITE_URL?.trim() || defaultPublicSiteUrl

      const url = URL.parse(siteUrl)
      if (
        url?.protocol !== 'https:' ||
        url.username ||
        url.password ||
        url.pathname !== '/' ||
        url.search ||
        url.hash
      ) {
        throw new Error('PUBLIC_SITE_URLには本番サイトのHTTPSルートURLを指定してください。')
      }

      const imageUrl = new URL('/ogp.png', url).href
      const imageAlt = '森にたたずむツキノワグマのドット絵と、ゲームのタイトル'
      tags.push(
        { tag: 'link', attrs: { rel: 'canonical', href: url.href } },
        { tag: 'meta', attrs: { property: 'og:url', content: url.href } },
        { tag: 'meta', attrs: { property: 'og:image', content: imageUrl } },
        { tag: 'meta', attrs: { property: 'og:image:type', content: 'image/png' } },
        { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
        { tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
        { tag: 'meta', attrs: { property: 'og:image:alt', content: imageAlt } },
        { tag: 'meta', attrs: { name: 'twitter:image', content: imageUrl } },
        { tag: 'meta', attrs: { name: 'twitter:image:alt', content: imageAlt } },
      )
      return tags
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), publicMetadata()],
  test: {
    environment: 'node',
    globals: false,
    include: ['src/**/*.test.ts'],
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    watch: {
      usePolling: process.env.VITE_USE_POLLING === 'true',
      interval: 300,
    },
  },
})
