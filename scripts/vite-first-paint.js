/**
 * Shortens the way to the first screen:
 * - the style sheet moves below the cover in <body>, so the cover does not wait for it;
 * - the files of the home screen and the visitor's language are requested right away,
 *   instead of one after another once each script has run.
 */
export default function firstPaint() {
  return {
    name: 'first-paint',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        if (!bundle) return html
        const chunks = Object.values(bundle).filter((c) => c.type === 'chunk')
        const find = (end) => chunks.find((c) => c.facadeModuleId?.endsWith(end))
        const scripts = new Set()
        const styles = new Set()
        const collect = (chunk) => {
          if (!chunk || scripts.has(chunk.fileName) || chunk.isEntry) return
          scripts.add(chunk.fileName)
          chunk.viteMetadata?.importedCss.forEach((f) => styles.add(f))
          chunk.imports.forEach((f) => collect(bundle[f]))
        }
        const home = ['/layouts/MainLayout.vue', '/pages/HomePage.vue'].map(find)
        const words = Object.fromEntries(
          ['bg', 'en'].map((l) => [l, find(`/i18n/${l}/index.js`)?.fileName]),
        )
        if (home.includes(undefined) || !words.bg || !words.en)
          throw new Error('first-paint: a home chunk was renamed')
        home.forEach(collect)
        const fonts = Object.keys(bundle).filter((f) => /cyrillic-wght.*woff2$/.test(f))
        // only for visitors who arrive at the home screen: [file, rel, as]
        const first = [
          ['worlds/sunrise.webp', 'preload', 'image'],
          ...[...scripts].map((f) => [f, 'modulepreload']),
          ...[...styles].map((f) => [f, 'preload', 'style']),
        ]
        const early = `<script>(function(){var s={};try{s=JSON.parse(localStorage.getItem('forma.settings.v1'))||{}}catch(e){}
var l=s.lang||((navigator.language||'bg').toLowerCase().indexOf('en')===0?'en':'bg'),w=${JSON.stringify(words)},f=${JSON.stringify(fonts)};
function a(h,r,t){var k=document.createElement('link');k.rel=r;if(t)k.as=t;if(t==='image')k.fetchPriority='high';else k.crossOrigin='';k.href='./'+h;document.head.appendChild(k)}
if(!location.hash||location.hash==='#/')${JSON.stringify(first)}.forEach(function(x){a(x[0],x[1],x[2])});
a(w[l]||w.bg,'modulepreload');if(l!=='en')f.forEach(function(x){a(x,'preload','font')})})()</script>`
        const sheet = html.match(/\s*<link rel="stylesheet"[^>]*>/)?.[0]
        if (!sheet) throw new Error('first-paint: no style sheet found')
        const at = html.indexOf('</div>', html.indexOf('id="boot"')) + 6
        html = html.slice(0, at) + sheet + html.slice(at)
        return html.replace(sheet, '').replace('</title>', `</title>${early}`)
      },
    },
  }
}
