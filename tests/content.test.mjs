import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { requireImage, requireWebUrl, validateContent, validateEditionFile, validateLessons, validatePhotographers } from '../scripts/validate-content.mjs';

function edition() {
  return {
    month: '2026-12', updatedAt: '2026-12-01T09:00:00+08:00', checkedAt: '2026-12-01',
    exhibitions: [{ id: 'example-show', title: '测试展览', artist: '测试作者', venue: '测试场馆', address: '上海市测试路1号', startDate: '2026-11-29', endDate: '2027-01-03', description: '仅供测试的数据。', url: 'https://example.com/exhibitions/example-show' }],
  };
}

function validate(value, filename = '2026-12.json') {
  return validateEditionFile(filename, JSON.stringify(value));
}

test('真实项目的月刊、摄影师链接、图片文件及完整教程可以通过检查', async () => {
  const result = await validateContent();
  assert.ok(result.months.includes('2026-11'));
  assert.ok(result.months.includes('2026-12'));
  assert.ok(result.photographers > 0);
  assert.ok(result.lessons > 0);
});

test('月刊文件名必须匹配 month，不允许错误月份或损坏 JSON', () => {
  assert.deepEqual(validate(edition()), edition());
  assert.throws(() => validate(edition(), '2026-11.json'), /不一致/);
  assert.throws(() => validate(edition(), '2026-13.json'), /文件名无效/);
  assert.throws(() => validateEditionFile('2026-12.json', '{broken'), /有效 JSON/);
});

test('拒绝不存在的日期、错误先后顺序和与月刊无交集的展期', () => {
  const changes = [
    value => { value.checkedAt = '2026-02-29'; },
    value => { value.updatedAt = '2026-02-30T00:00:00Z'; },
    value => { value.exhibitions[0].startDate = '2026-11-31'; },
    value => { value.exhibitions[0].endDate = '2026-11-28'; },
    value => { value.exhibitions[0].startDate = '2027-01-01'; },
    value => { value.exhibitions[0].endDate = '2026-11-30'; },
  ];
  for (const change of changes) { const value = edition(); change(value); assert.throws(() => validate(value)); }
  const leap = edition();
  leap.checkedAt = '2024-02-29';
  assert.doesNotThrow(() => validate(leap));
});

test('来源只接受不带账号密码的 http(s)，禁止脚本或伪链接', () => {
  for (const source of ['javascript:alert(1)', 'data:text/html,hello', '/relative-source', 'https://user:secret@example.com/show']) {
    const value = edition(); value.exhibitions[0].url = source;
    assert.throws(() => validate(value));
    assert.throws(() => requireWebUrl(source, '来源'));
  }
  assert.equal(requireWebUrl('https://example.com/show', '来源'), 'https://example.com/show');
});

test('重复展览 ID、未知字段、过大月刊及超过数量上限均阻止发布', () => {
  const duplicate = edition(); duplicate.exhibitions.push({ ...duplicate.exhibitions[0] });
  assert.throws(() => validate(duplicate), /唯一/);
  const unknown = edition(); unknown.exhibitions[0].secret = 'should-not-be-published';
  assert.throws(() => validate(unknown), /不支持的字段/);
  const large = edition(); large.note = '字'.repeat(90_000);
  assert.throws(() => validate(large), /大小限制/);
  const crowded = edition(); crowded.exhibitions = Array.from({ length: 65 }, (_, i) => ({ ...crowded.exhibitions[0], id: `show-${i}` }));
  assert.throws(() => validate(crowded), /最多/);
});

test('只允许存在的 public 图片，阻止目录穿越、协议相对路径与危险协议', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'light-atlas-images-'));
  try {
    await mkdir(path.join(root, 'images'));
    await writeFile(path.join(root, 'images', 'photo.jpg'), 'test-image');
    assert.equal(await requireImage('/images/photo.jpg', root, '图片'), '/images/photo.jpg');
    for (const source of ['/images/missing.jpg', '../outside.jpg', '/%2e%2e/outside.jpg', '//example.com/image.jpg', 'javascript:alert(1)', '/images']) {
      await assert.rejects(() => requireImage(source, root, '图片'));
    }
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('教程缺正文和摄影师缺署名或重复 ID 时不能发布', async () => {
  assert.throws(() => validateLessons([{ id: 'bad', title: '标题' }]));
  assert.throws(() => validateLessons([{ id: 'same' }, { id: 'same' }]), /重复/);
  await assert.rejects(() => validatePhotographers([{ id: 'bad', name: '示例' }], '/tmp'));
});
