import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, posix } from 'node:path'
import ts from 'typescript'

await mkdir('dist', { recursive: true })
await cp('public', 'dist', { recursive: true })

// 浏览器直接打开本地文件时会限制模块加载。只打包入口可达的模块，和在线版共享同一份产物。
const files = new Map()
async function collect(id) {
  if (files.has(id)) return
  const source = await readFile('dist/js/' + id, 'utf8')
  const {outputText} = ts.transpileModule(source, {
    compilerOptions: {module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022},
  })
  files.set(id,outputText)
  for (const {fileName} of ts.preProcessFile(source,true,true).importedFiles) {
    if (fileName.startsWith('.')) await collect(posix.join(dirname(id),fileName))
  }
}
await collect('main.js')
const definitions = [...files].map(([id,source]) => {
  const resolved = source.replace(/require\("([.][^"]+)"\)/g,(_,path) =>
    'require(' + JSON.stringify(posix.join(dirname(id),path)) + ')')
  return JSON.stringify(id)+':function(exports,require){\n'+resolved+'\n}'
})
const anchors = await readFile('public/art/anchors.json','utf8')
const bundle = `(() => {
  const modules = {${definitions.join(',\n')}}
  const cache = new Map()
  function require(id) {
    if (cache.has(id)) return cache.get(id)
    const result = {}
    cache.set(id,result)
    modules[id](result,require)
    return result
  }
  window.spinAnchors = ${anchors}
  require("main.js")
})()`
await writeFile('dist/game.js',bundle)
const html = await readFile('public/index.html','utf8')
await writeFile('dist/index.html',html.replace('type="module" src="js/main.js"','defer src="game.js"'))
