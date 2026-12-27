import { defineConfig, type Plugin } from 'vite'
import { readFileSync } from 'node:fs'

// Bundle the production game into a classic script. file:// has no module fetches.
function offlinePage(): Plugin {
  return {
    name: 'offline-page',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const page = bundle['index.html']
      if (page.type !== 'asset') throw new Error('Missing HTML')
      let html = String(page.source)
      for (const [key, item] of Object.entries(bundle)) {
        if (item.type === 'chunk') {
          html = html.replace(/<script[^>]+src="[^"]+"[^>]*><\/script>/, '')
          const script = item.code.replace(/<\/script/gi, '<\\/script')
          html = html.replace('</body>', () => '<script>' + script + '</script></body>')
          delete bundle[key]
        } else if (key.endsWith('.css')) {
          html = html.replace(/<link[^>]*rel="stylesheet"[^>]*>/, () => '<style>' + item.source + '</style>')
          delete bundle[key]
        }
      }
      const license = readFileSync(new URL('./node_modules/three/LICENSE', import.meta.url), 'utf8')
      page.source = html.replace('</head>', () => '<!-- three.js\n' + license + '\n-->\n</head>')
    }
  }
}

export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'vite-game-entry',
      // GitHub Pages serves the raw redirect. Vite needs the source module instead.
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          return html.replace(/<script id="static-entry">[\s\S]*?<\/script>/,
            '<script type="module" src="/src/main.ts"></script>')
        },
      },
    },
    offlinePage(),
  ],
  build: {
    target: 'es2022',
    cssCodeSplit: false,
    modulePreload: false,
    assetsInlineLimit: 1_000_000,
    chunkSizeWarningLimit: 1600,
    rollupOptions: { output: { format: 'iife', inlineDynamicImports: true } },
  }
})
