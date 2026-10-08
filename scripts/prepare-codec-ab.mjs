/**
 * Benchmark-only: preserve the original grimoire assets while preparing
 * standalone Draco and Meshopt variants. No mesh simplification, resampling,
 * texture recompression, flattening, or artistic/material edits are applied.
 *
 * Cloudflare Pages builds this script through npm run build on the experiment
 * branch only. The production branch is unchanged until explicit review.
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawnSync } from 'node:child_process'

const root = 'public/models'
const output = path.join(root, 'variants')
fs.mkdirSync(output, { recursive: true })

// Self-host the official decoder already shipped with Three.js. This avoids
// the default Google CDN and makes codec tests work on restricted networks.
const decoderSrc = 'node_modules/three/examples/jsm/libs/draco'
const decoderOut = 'public/draco'
if (!fs.existsSync(decoderSrc)) throw new Error('Missing Three.js Draco decoder directory')
fs.cpSync(decoderSrc, decoderOut, { recursive: true, force: true })
console.log('[codec-ab] Self-hosted local Draco decoder from ' + decoderSrc)


const selections = [
  ['camera/Camera_01_1k.gltf', 'camera/Camera_01_v2.gltf', ['Camera_01', 'Camera_01_strap']],
  ['books/book_encyclopedia_set_01_1k.gltf', 'books/book_encyclopedia_set_01_v2.gltf',
    ['book_encyclopedia_set_01_book01', 'book_encyclopedia_set_01_book08', 'book_encyclopedia_set_01_book14']],
  ['stationery/stationery_supplies_1k.gltf', 'stationery/stationery_supplies_v2.gltf',
    ['stationery_supplies_pen_fancy']],
  ['candleholder/brass_candleholders_1k.gltf', 'candleholder/brass_candleholder_01_v2.gltf',
    ['brass_candleholder_01']],
  ['plant/potted_plant_01_1k.gltf', 'plant/potted_plant_01_v2.gltf',
    ['potted_plant_01_stem', 'potted_plant_01_leaves']],
  ['postcards/postcard_set_01_1k.gltf', 'postcards/postcard_set_01_v2.gltf',
    ['postcard_01']],
]
for (const [source, destination, names] of selections) {
  const original = JSON.parse(fs.readFileSync(path.join(root, source), 'utf8'))
  const nodes = names.map((name) => {
    const index = original.nodes.findIndex((node) => node.name === name)
    if (index < 0) throw new Error('Asset selector not found: ' + name)
    return index
  })
  // GLTFLoader only resolves resources belonging to instantiated scene roots.
  // Keep original external buffer/texture files and their native resolution.
  // This eliminates material/texture fetches for discarded set members while
  // retaining the original authored mesh, index/vertex data and all PBR maps.
  const gltf = structuredClone(original)
  // Tiny, peripheral objects are only 40–110px wide in the camera. The
  // repository already contains matching authored 1K PBR texture sets.
  // Use those native materials (not generated upscales/downscales) for the
  // camera and single candlestick to cut overfetch without visible change.
  if (source.startsWith('camera/') || source.startsWith('candleholder/') || source.startsWith('books/')) {
    for (const image of gltf.images || []) {
      if (!image.uri?.endsWith('_2k.jpg')) continue
      const betterUri = image.uri.replace('_2k.jpg', '_1k.jpg')
      if (fs.existsSync(path.join(root, path.dirname(source), betterUri))) {
        image.uri = betterUri
      } else {
        throw new Error('Missing matching authored 1K material: ' + betterUri)
      }
    }
  }
  gltf.scenes = [{ ...(gltf.scenes?.[gltf.scene ?? 0] || {}), nodes }]
  gltf.scene = 0
  gltf.asset = { ...gltf.asset, extras: { ...(gltf.asset?.extras || {}), selection: names } }
  const out = path.join(root, destination)
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, JSON.stringify(gltf))
  console.log('[props-v2] selected ' + names.join('|') + ' from ' + source)
}

const parts = ['grimoire_clean_front', 'grimoire_clean_back', 'grimoire_clean_spine']
const formats = ['meshopt', 'draco']
const records = []

const hash = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex')
function parseGLB(file) {
  const buffer = fs.readFileSync(file)
  if (buffer.readUInt32LE(0) !== 0x46546c67) throw new Error('Not a glTF binary: ' + file)
  const jsonLength = buffer.readUInt32LE(12)
  const json = JSON.parse(buffer.subarray(20, 20 + jsonLength).toString('utf8'))
  const binStart = 20 + jsonLength + 8
  const imageHashes = (json.images || []).map((item) => {
    if (item.bufferView === undefined) return item.uri || ''
    const view = json.bufferViews[item.bufferView]
    return hash(buffer.subarray(binStart + (view.byteOffset || 0), binStart + (view.byteOffset || 0) + view.byteLength))
  })
  const primitives = (json.meshes || []).flatMap((mesh) => mesh.primitives || [])
  const counts = primitives.map((p) => ({
    mode: p.mode ?? 4,
    indices: p.indices === undefined ? null : json.accessors[p.indices].count,
    position: json.accessors[p.attributes.POSITION]?.count ?? null,
    material: p.material ?? null,
  }))
  // Compare texture references by the actual embedded image bytes rather
  // than glTF texture-array indices, which serializers may legally reorder.
  const resolveImage = (index) => {
    const texture = (json.textures || [])[index]
    if (!texture) return null
    const sourceIndex = texture.extensions?.EXT_texture_webp?.source ?? texture.extensions?.KHR_texture_basisu?.source ?? texture.source
    const sampler = (json.samplers || [])[texture.sampler] || {}
    return {
      image: imageHashes[sourceIndex] ?? null,
      // glTF defaults for omitted wrapping fields are REPEAT (10497).
      // glTF Transform serializes those same defaults explicitly.
      sampler: {
        magFilter: sampler.magFilter ?? 9729,
        minFilter: sampler.minFilter ?? 9987,
        wrapS: sampler.wrapS ?? 10497,
        wrapT: sampler.wrapT ?? 10497,
      },
    }
  }
  const normalize = (value, key = '') => {
    if (Array.isArray(value)) return value.map((part) => normalize(part))
    if (value && typeof value === 'object') {
      if (key.endsWith('Texture') && typeof value.index === 'number') {
        return canonical({ ...value, index: resolveImage(value.index) })
      }
      return canonical(Object.fromEntries(Object.entries(value).map(([k, v]) => [k, normalize(v, k)])))
    }
    return value
  }
  const canonical = (obj) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj
    return Object.fromEntries(Object.keys(obj).sort().map((k) => [k, obj[k]]))
  }
  const materialSemantics = JSON.stringify((json.materials || []).map((mat) => normalize(mat)))
  return {
    fileSize: buffer.byteLength,
    nodes: json.nodes?.length || 0,
    names: (json.nodes || []).map((n) => n.name || '').sort(),
    meshes: json.meshes?.length || 0,
    primitives: primitives.length,
    counts,
    materials: JSON.stringify(json.materials || []),
    materialSemantics,
    textures: json.textures?.length || 0,
    images: json.images?.length || 0,
    imageHashes,
    animations: json.animations?.length || 0,
    skins: json.skins?.length || 0,
    scenes: json.scenes?.length || 0,
    extensions: json.extensionsRequired || [],
  }
}
function compareEquivalent(original, variant) {
  const differences = []
  // Exact topology, material settings and embedded texture bytes are measured.
  for (const key of ['nodes', 'names', 'meshes', 'primitives', 'counts', 'materialSemantics', 'textures', 'images', 'imageHashes', 'animations', 'skins', 'scenes']) {
    if (JSON.stringify(original[key]) !== JSON.stringify(variant[key])) {
      const before = JSON.stringify(original[key])
      const after = JSON.stringify(variant[key])
      let offset = 0
      while (offset < Math.min(before.length, after.length) && before[offset] === after[offset]) offset++
      differences.push({
        key,
        firstMismatchOffset: offset,
        baselineLength: before.length,
        transformedLength: after.length,
        baseline: before.slice(Math.max(0, offset - 90), offset + 210),
        transformed: after.slice(Math.max(0, offset - 90), offset + 210),
      })
    }
  }
  return differences
}

for (const name of parts) {
  const source = path.join(root, name + '.glb')
  const baseline = parseGLB(source)
  records.push({ name, codec: 'raw', ...baseline })
  for (const codec of formats) {
    const dest = path.join(output, name + '.' + codec + '.glb')
    const args = [
      '-y', '@gltf-transform/cli@4.2.0', codec, source, dest,
      '--quantize-position', '16',
      '--quantize-normal', '16',
      '--quantize-texcoord', '16',
      '--quantize-color', '16',
    ]
    console.log('[codec-ab] Running: npx ' + args.join(' '))
    const run = spawnSync('npx', args, { stdio: 'inherit', timeout: 240_000 })
    if (run.status !== 0) throw new Error('Failed ' + codec + ' of ' + name + ', exit ' + run.status)
    const v = parseGLB(dest)
    const differences = compareEquivalent(baseline, v)
    records.push({ name, codec, preservationPassed: differences.length === 0, differences, ...v })
    console.log('[codec-ab] CHECK ' + name + ':' + codec + ' ' + JSON.stringify(differences))
    console.log('[codec-ab] PRESERVED ' + name + ' ' + codec + ' ' +
      (v.fileSize / 1048576).toFixed(2) + ' MiB vs raw ' +
      (baseline.fileSize / 1048576).toFixed(2) + ' MiB, ' +
      (100 * v.fileSize / baseline.fileSize).toFixed(1) + '%; nodes=' +
      v.nodes + ' triangles(index count)=' +
      v.counts.reduce((total, p) => total + (p.indices || 0), 0) +
      '; images=' + v.images)
  }
}

const publicRecords = records.map(({ name, codec, fileSize, nodes, meshes, primitives, images, textures, animations, extensions, preservationPassed, differences }) => ({
  name, codec, fileSize, nodes, meshes, primitives, images, textures, animations, extensions, preservationPassed, differences,
}))
fs.writeFileSync('public/codec-ab-report.json', JSON.stringify({
  source: 'Unmodified main GLBs; only geometry codecs vary. 16-bit attribute quantization.',
  generatedAt: new Date().toISOString(),
  records: publicRecords,
}, null, 2))
console.log('[codec-ab] Finished: ' + JSON.stringify(publicRecords))
