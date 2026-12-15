import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const source = await readFile(new URL('../src/exhibition-schema.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText;
const schema = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

export function requireWebUrl(value, label) {
  let parsed;
  try { parsed = new URL(value); } catch { throw new Error(`${label} 必须是完整的网址。`); }
  if (!['https:', 'http:'].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password) {
    throw new Error(`${label} 必须是不含账号密码的 http(s) 网址。`);
  }
  return value;
}

function requireText(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${label} 不能为空。`);
}

function uniqueIds(items, label) {
  if (!Array.isArray(items) || items.length === 0) throw new Error(`${label} 必须是非空数组。`);
  const seen = new Set();
  for (const item of items) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error(`${label} 的条目必须是对象。`);
    requireText(item.id, `${label} id`);
    if (seen.has(item.id)) throw new Error(`${label} id 重复：${item.id}`);
    seen.add(item.id);
  }
}

export function validateEditionFile(filename, raw) {
  if (!/^\d{4}-(0[1-9]|1[0-2])\.json$/.test(filename)) throw new Error(`月刊文件名无效：${filename}`);
  if (Buffer.byteLength(raw, 'utf8') > schema.MAX_EDITION_BYTES) throw new Error(`${filename} 超过月刊大小限制。`);
  let input;
  try { input = JSON.parse(raw); } catch { throw new Error(`${filename} 不是有效 JSON。`); }
  const edition = schema.validateEdition(input);
  if (`${edition.month}.json` !== filename) throw new Error(`${filename} 与 month 字段不一致。`);
  return edition;
}

export async function requireImage(value, publicRoot, label) {
  requireText(value, label);
  if (/^https?:\/\//i.test(value)) return requireWebUrl(value, label);
  // Local image paths are resolved against public/; deployment base is added by the app.
  if (value.startsWith('//') || /^[a-z][a-z0-9+.-]*:/i.test(value) || value.includes('\\')) {
    throw new Error(`${label} 不是可用的图片路径。`);
  }
  let relative;
  try { relative = decodeURIComponent(value.split(/[?#]/, 1)[0]).replace(/^\/+/, ''); }
  catch { throw new Error(`${label} 的路径编码无效。`); }
  const root = path.resolve(publicRoot);
  const target = path.resolve(root, relative);
  if (!relative || target === root || !target.startsWith(`${root}${path.sep}`)) throw new Error(`${label} 不得离开 public 目录。`);
  let info;
  try { info = await stat(target); } catch { throw new Error(`${label} 指向不存在的图片：${value}`); }
  if (!info.isFile()) throw new Error(`${label} 必须指向文件。`);
  return value;
}

export async function validatePhotographers(items, publicRoot) {
  uniqueIds(items, '摄影师');
  for (const item of items) {
    for (const key of ['name', 'englishName', 'country', 'description', 'imageLabel', 'credit']) requireText(item[key], `${item.id}.${key}`);
    if (!['国内', '国际'].includes(item.region)) throw new Error(`${item.id}.region 无效。`);
    if (!Array.isArray(item.tags) || item.tags.length === 0) throw new Error(`${item.id}.tags 必须是非空数组。`);
    item.tags.forEach(tag => requireText(tag, `${item.id}.tags`));
    requireWebUrl(item.url, `${item.id}.url`);
    await requireImage(item.image, publicRoot, `${item.id}.image`);
    for (const key of ['imageSource', 'imageLicenseUrl']) if (item[key] !== undefined) requireWebUrl(item[key], `${item.id}.${key}`);
    if (item.sources !== undefined) {
      if (!Array.isArray(item.sources)) throw new Error(`${item.id}.sources 必须是数组。`);
      item.sources.forEach(url => requireWebUrl(url, `${item.id}.sources`));
    }
  }
}

export function validateLessons(items) {
  uniqueIds(items, '教程');
  for (const item of items) {
    for (const key of ['title', 'subtitle', 'category', 'intro', 'exercise']) requireText(item[key], `${item.id}.${key}`);
    if (!Number.isInteger(item.minutes) || item.minutes < 1 || item.minutes > 180) throw new Error(`${item.id}.minutes 必须是合理的正整数。`);
    if (!Array.isArray(item.sections) || item.sections.length === 0) throw new Error(`${item.id}.sections 不能为空。`);
    for (const section of item.sections) {
      requireText(section?.heading, `${item.id}.sections.heading`);
      requireText(section?.text, `${item.id}.sections.text`);
    }
  }
}

export async function validateContent(root = projectRoot) {
  const dataRoot = path.join(root, 'public/data/exhibitions');
  const filenames = (await readdir(dataRoot)).filter(filename => filename.endsWith('.json')).sort();
  if (filenames.length === 0) throw new Error('至少需要一份已核实的展览月刊。');
  const editions = [];
  for (const filename of filenames) {
    editions.push(validateEditionFile(filename, await readFile(path.join(dataRoot, filename), 'utf8')));
  }
  const photographers = JSON.parse(await readFile(path.join(root, 'src/data/photographers.json'), 'utf8'));
  const lessons = JSON.parse(await readFile(path.join(root, 'src/data/lessons.json'), 'utf8'));
  await validatePhotographers(photographers, path.join(root, 'public'));
  validateLessons(lessons);
  await requireImage('/images/hero-camera.jpg', path.join(root, 'public'), '首页图片');
  await requireImage('/favicon.svg', path.join(root, 'public'), '网站图标');
  return {
    months: editions.map(edition => edition.month),
    exhibitions: editions.reduce((total, edition) => total + edition.exhibitions.length, 0),
    photographers: photographers.length,
    lessons: lessons.length,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await validateContent();
    console.log(`内容检查通过：${result.months.length} 份月刊、${result.exhibitions} 条展览记录、${result.photographers} 位摄影师、${result.lessons} 篇教程。`);
  } catch (error) {
    console.error(`内容检查失败：${error.message}`);
    process.exitCode = 1;
  }
}
