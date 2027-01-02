import { build } from 'esbuild'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const posts = ['nischay-inference', 'nischay-evaluation', 'nischay-1']
const blogRoutes = ['blog/', ...posts.map(slug => 'blog/' + slug + '/')]

const assets = [
  'style.css', 'mark.svg', 'inter.woff2', 'ibm-plex-mono.woff2', 'licenses.txt',
  'writing.css', 'editorial.woff2', 'editorial-license.txt',
  'orbit.webp', 'valley.webp', 'instruments.webp', 'post.webp',
  'Ajeet-Kumar-Upadhyay-Resume.pdf', 'preview.jpg'
]

export const settings = {
  entryPoints: ['src/movement.js', 'src/orbit.js'],
  outdir: 'assets',
  define: { EMBED_GLOBE: 'false' },
  bundle: true,
  minify: true,
  target: ['chrome105', 'firefox115', 'safari16'],
  loader: { '.jpg': 'dataurl', '.png': 'dataurl', '.webp': 'dataurl', '.vert': 'text', '.frag': 'text' },
  banner: { js: '/*! Three.js and Motion, MIT. See licenses.txt */' }
}

async function standalone(html, bundle) {
  const data = async (name, type) => {
    const file = await readFile('assets/' + name)
    return 'data:' + type + ';base64,' + file.toString('base64')
  }
  const licenses = await readFile('assets/licenses.txt', 'utf8') + '\n' + await readFile('assets/editorial-license.txt', 'utf8')
  let css = await readFile('assets/style.css', 'utf8')
  css += await readFile('assets/writing.css', 'utf8')
  // In the single-file edition each blog route is a local fragment.
  css += `
    .writing:not(:target), body:has(.writing:target) > :is(main, footer),
    body:not(:has(.writing:target .post)) .reader-progress { display: none }
    body:has(.writing:target) header::before { opacity: 1 }
  `
  let reading = ''
  for (const route of blogRoutes) {
    const id = route.split('/').at(-2)
    const source = await readFile(route + 'index.html', 'utf8')
    let section = source.match(/<main>[\s\S]*?<\/footer>/)[0]
      .replaceAll(/href="\.\/([\w-]+)\/"/g, 'href="#$1"')
      .replaceAll('href="../"', id === 'blog' ? 'href="#top"' : 'href="#blog"')
      .replace('href="#top">Back', 'href="#' + id + '">Back')
    for (const [, src] of section.matchAll(/src="([^"]+\.png)"/g)) {
      const png = await readFile(route + src)
      section = section.replace(src, 'data:image/png;base64,' + png.toString('base64'))
    }
    reading += '<div class="writing" id="' + id + '">' + section + '</div>'
  }
  for (const file of assets.filter(file => /\.(woff2|webp)$/.test(file))) {
    css = css.replaceAll('./' + file, await data(file, file.endsWith('woff2') ? 'font/woff2' : 'image/webp'))
  }
  const scripts = [await readFile('src/app.js', 'utf8'), bundle, await readFile('src/writing.js', 'utf8')]
  const pdf = await data('Ajeet-Kumar-Upadhyay-Resume.pdf', 'application/pdf')
  const embedded = html
    .replaceAll('href="./blog/"', 'href="#blog"')
    .replaceAll(/href="\.\/blog\/([\w-]+)\/"/g, 'href="#$1"')
    .replace('</body>', () => reading + '</body>')
    .replace(/^ *<meta property="og:image".*\n/gm, '')
    .replace(/^ *<script defer src=.*\n/gm, '')
    .replaceAll('./assets/mark.svg', await data('mark.svg', 'image/svg+xml'))
    .replace('<link rel="stylesheet" href="./assets/style.css">', () => '<style>/*' + licenses + '*/\n' + css + '</style>')
    .replaceAll('./assets/Ajeet-Kumar-Upadhyay-Resume.pdf', pdf)
    .replaceAll('data-panel="resume"', 'data-panel="resume" download="Ajeet-Kumar-Upadhyay-Resume.pdf"')
    .replace('</body>', () => scripts.map(js => '<script>' + js.replaceAll('</script', '<\\/script') + '</script>').join('\n') + '\n</body>')
  await writeFile('portfolio-offline.html', embedded)
}

async function release() {
  await mkdir('dist/assets', { recursive: true })
  await mkdir('dist/src', { recursive: true })
  // The standalone version needs embedded textures. On the web, let the
  // renderer check WebGL support before fetching the separate, cacheable maps.
  const [portable] = await Promise.all([
    build({ ...settings, entryPoints: ['src/movement.js'], define: { EMBED_GLOBE: 'true' }, write: false }),
    build(settings),
    build({
      ...settings, outdir: 'dist/assets', publicPath: './assets',
      assetNames: '[name]', loader: { ...settings.loader, '.jpg': 'file', '.png': 'file', '.webp': 'file' }
    })
  ])
  await Promise.all(assets.map(name => copyFile('assets/' + name, 'dist/assets/' + name)))
  await copyFile('src/app.js', 'dist/src/app.js')
  await copyFile('src/writing.js', 'dist/src/writing.js')
  const html = await readFile('index.html', 'utf8')
  const base = new URL((process.env.SITE_URL || 'https://ajeetkrup.github.io/').replace(/\/?$/, '/'))
  if (base.protocol !== 'https:') throw new Error('SITE_URL must start with https://')
  for (const route of ['', ...blogRoutes]) {
    const page = route ? await readFile(route + 'index.html', 'utf8') : html
    const url = new URL(route, base)
    const web = page
      .replace(/<link rel="stylesheet" href="(.*?)style.css">/, '<link rel="preload" as="font" href="$1editorial.woff2" type="font/woff2" crossorigin>\n  $&')
      .replace(/(<meta property="og:image" content=")([^"]+)/, (_, prefix, image) => prefix + new URL(image, url).href)
      .replace('</head>', '  <link rel="canonical" href="' + url.href + '">\n  <meta property="og:url" content="' + url.href + '">\n</head>')
    await mkdir('dist/' + route, { recursive: true })
    await writeFile('dist/' + route + 'index.html', web)
    for (const [, src] of page.matchAll(/src="([^"]+\.png)"/g)) {
      const file = resolve(route, src)
      await mkdir(resolve('dist', route, src, '..'), { recursive: true })
      await copyFile(file, resolve('dist', route, src))
    }
  }
  await standalone(html, portable.outputFiles[0].text)
  console.log('Built dist/ and portfolio-offline.html')
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) await release()
