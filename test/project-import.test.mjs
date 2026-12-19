import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { apply } from '../index.js';
import { ingestFile } from '../lib/ingest.mjs';

async function setup(t) {
  const root = await mkdtemp(path.join(tmpdir(), 'fanfic-switch-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const library = path.join(root, '.dsh-novel-fanfic');
  const file = path.join(root, '同名 作品.txt');
  const change = text => writeFile(file, '# 同名\n第一章 出发\n' + text);
  await change('甲');
  function boot(config = {}) {
    let command;
    let source;
    apply({
      commands: { register(def) { command = def; } },
      tools: { register(def) { if (def.name === 'fic_source') source = def; } },
    }, { root, stateDir: root, ...config });
    const run = rawInput => command.handler({ rawInput, agent: { session: { id: 'test' } } });
    const read = async line => {
      const res = await run(line + ' --json');
      assert.equal(res.kind, 'success', res.text);
      return JSON.parse(res.text);
    };
    return { run, read, source };
  }
  return { root, library, file, change, boot, ...boot() };
}

test('默认预览只读，确认按预览摘要校验，文件改变时不建项目', async t => {
  const { file, library, change, read, run } = await setup(t);
  const p = await read('preview ' + file);
  assert.match(p.project, /^book-/);
  assert.match(p.digest, /^[a-f0-9]{64}$/);
  assert.equal(p.duplicate, false);
  await change('另一份内容');
  const result = await run('import ' + file + ' --project ' + p.project + ' --digest ' + p.digest);
  assert.equal(result.kind, 'error');
  assert.match(result.text, /重新预览/);
  await assert.rejects(readdir(library), { code: 'ENOENT' });
});

test('同名不同内容独立，重复导入打开原项目，不覆盖已有设定', async t => {
  const { file, library, change, read, run } = await setup(t);
  const a = await read('import ' + file);
  const first = path.join(library, a.project);
  const original = await readFile(path.join(first, 'project.json'), 'utf8');
  const canon = path.join(first, 'canon', 'characters.json');
  await writeFile(canon, '[{"name":"甲"}]');
  await change('乙');
  for (const action of ['import', 'preview']) {
    const res = await run(action + ' ' + file + ' --project ' + a.project);
    assert.equal(res.kind, 'error');
    assert.match(res.text, /不能覆盖/);
  }
  const b = await read('import ' + file);
  assert.notEqual(a.project, b.project);
  assert.equal((await read('panel')).project, b.project);
  assert.equal(await readFile(path.join(first, 'project.json'), 'utf8'), original);
  assert.equal(await readFile(canon, 'utf8'), '[{"name":"甲"}]');
  await change('甲');
  assert.equal((await read('preview ' + file)).duplicate, true);
  assert.equal((await read('import ' + file)).duplicate, true);
  assert.equal((await read('projects')).current, a.project);
  assert.equal((await read('projects')).projects.length, 2);
});

test('退出和重启不回到旧配置项目，其他根不继承选择，仍可重选旧项目', async t => {
  const { file, boot, read, root } = await setup(t);
  await read('import ' + file + ' --project demo');
  assert.equal((await boot().read('panel')).project, 'demo');
  assert.equal((await boot({ root: path.join(root, 'other') }).read('panel')).project, '');
  const { run } = boot({ project: 'demo' });
  assert.equal((await run('leave')).kind, 'success');
  const next = boot({ project: 'demo' });
  assert.equal((await next.read('panel')).book, null);
  assert.equal((await next.read('projects')).current, '');
  assert.equal((await next.read('projects')).projects.length, 1);
  await next.read('use demo');
  assert.equal((await next.read('panel')).project, 'demo');
});

test('工具导入也隔离新书，显式冲突时返回可读错误', async t => {
  const { file, change, source, read } = await setup(t);
  await read('import ' + file + ' --project old');
  await change('工具的新书');
  assert.equal((await source.execute({ action: 'import', file, project: 'old' })).ok, false);
  assert.equal((await source.execute({ action: 'import', file })).ok, true);
  const list = await read('projects');
  assert.equal(list.projects.length, 2);
  assert.notEqual(list.current, 'old');
});

test('并发向同名项目导入不同书，只能有一个完整项目，保留未知目录', async t => {
  const { file, root, library } = await setup(t);
  const other = path.join(root, 'other.md');
  await writeFile(other, '# 另一部\n第一章\n乙');
  const results = await Promise.allSettled([file, other].map(file => ingestFile({ root, project: 'single', file })));
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  const winner = results.find(r => r.status === 'fulfilled').value;
  assert.deepEqual(await readdir(library), ['single']);
  const target = path.join(library, 'single');
  assert.equal(JSON.parse(await readFile(path.join(target, 'project.json'))).sourceId, winner.sourceId);
  assert.deepEqual(await readdir(path.join(target, 'source')), [winner.sourceId]);
  await mkdir(path.join(library, 'unknown'));
  await assert.rejects(ingestFile({ root, project: 'unknown', file }), /不能覆盖/);
});

test('手工命名的旧项目按内容去重，导入其他书自动新建', async t => {
  const { file, read, change } = await setup(t);
  await read('import ' + file + ' --project legacy');
  assert.equal((await read('preview ' + file)).duplicate, true);
  assert.equal((await read('import ' + file)).project, 'legacy');
  await change('下一本');
  const p = await read('preview ' + file);
  assert.notEqual(p.project, 'legacy');
  assert.equal((await read('import ' + file)).project, p.project);
});

test('#1 目录、预览和确认导入完整保留连续空格、百分号及 -- 参数片段', async t => {
  const { root, read } = await setup(t);
  const dir = path.join(root, '--old  测试');
  await mkdir(dir);
  const file = path.join(dir, '原著  --project  100%.txt');
  await writeFile(file, '# 星河列车\n第一章 夜行\n出发');
  const list = await read('files --path-uri ' + encodeURIComponent(dir));
  assert.equal(list.files[0].path, file);
  const encoded = ' --path-uri ' + encodeURIComponent(file);
  const preview = await read('preview' + encoded);
  assert.equal(preview.file, file);
  const result = await read('import' + encoded + ' --project ' + preview.project + ' --digest ' + preview.digest);
  assert.equal(result.project, preview.project);
  assert.equal((await read('panel')).title, '星河列车');
});
