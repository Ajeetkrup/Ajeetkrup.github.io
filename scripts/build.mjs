import { build } from 'esbuild'
import { readFile, writeFile, copyFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const fonts = ['manrope', 'newsreader']
const fontLicense = (await Promise.all(fonts.map(name => readFile('assets/' + name + '.txt', 'utf8')))).join('\n')
const images = ['bluehour', 'orbit']
const motionLicenses = await Promise.all(['motion', 'motion-dom', 'motion-utils', 'framer-motion'].map(name =>
  readFile('node_modules/' + name + '/LICENSE.md', 'utf8')))
export const settings = {
  entryPoints: ['src/app.js'],
  outfile: 'assets/app.js',
  bundle: true,
  minify: true,
  target: ['chrome105', 'firefox115', 'safari16'],
  banner: { js: '/*! Motion and dependencies\n' + [...new Set(motionLicenses)].join('\n') + '\n*/' }
}

export async function compile() {
  await build(settings)
}

async function release() {
  await compile()
  const assets = ['mark.svg', 'style.css', 'app.js', 'preview.jpg', 'Ajeet-Kumar-Upadhyay-Resume.pdf',
    ...fonts.flatMap(name => [name + '.woff2', name + '.txt']), ...images.map(name => name + '.webp')]
  await mkdir('dist/assets', { recursive: true })
  await Promise.all(assets.map(file => copyFile('assets/' + file, 'dist/assets/' + file)))
  const html = (await readFile('index.html', 'utf8')).replaceAll('\r\n', '\n')
  const site = process.env.SITE_URL
  // Chrome disallows cross-origin preloads when opening index.html via file://.
  const preload = fonts.map(name =>
    '  <link rel="preload" href="./assets/' + name + '.woff2" as="font" type="font/woff2" crossorigin>'
  ).join('\n')
  let web = html.replace('  <link rel="stylesheet"', preload + '\n  <link rel="stylesheet"')
  if (site) {
    const url = new URL(site.replace(/\/?$/, '/'))
    if (url.protocol !== 'https:') throw new Error('SITE_URL must be an HTTPS address.')
    web = web.replace('./assets/preview.jpg', new URL('assets/preview.jpg', url).href)
      .replace('</head>', '  <link rel="canonical" href="' + url.href + '">\n  <meta property="og:url" content="' + url.href + '">\n</head>')
  }
  await writeFile('dist/index.html', web)

  const data = async (name, type) => 'data:' + type + ';base64,' + (await readFile('assets/' + name)).toString('base64')
  const pdf = await data('Ajeet-Kumar-Upadhyay-Resume.pdf', 'application/pdf')
  let css = await readFile('assets/style.css', 'utf8')
  for (const name of fonts) css = css.replace('./' + name + '.woff2', await data(name + '.woff2', 'font/woff2'))
  const js = await readFile('assets/app.js', 'utf8')
  let embedded = html
  for (const name of images) embedded = embedded.replace('./assets/' + name + '.webp', await data(name + '.webp', 'image/webp'))
  const offline = embedded
    .replace(/  <meta property="og:image".*\n/g, '')
    .replace('./assets/mark.svg', await data('mark.svg', 'image/svg+xml'))
    .replaceAll(/href="\.\/assets\/Ajeet-Kumar-Upadhyay-Resume.pdf" (?:target="_blank" rel="noopener"|download)/g,
      'href="' + pdf + '" download="Ajeet-Kumar-Upadhyay-Resume.pdf"')
    .replace('<link rel="stylesheet" href="./assets/style.css">', () => '<style>/*' + fontLicense + '*/\n' + css + '</style>')
    .replace('  <script defer src="./assets/app.js"></script>\n', '')
    .replace('</body>', () => '<script>' + js.replaceAll('</script', '<\\/script') + '</script>\n</body>')
  await writeFile('portfolio-offline.html', offline)
  console.log('Built dist/ and portfolio-offline.html')
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) await release()
