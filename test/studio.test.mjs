import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ingestFile } from '../lib/ingest.mjs';
import { loadProject, chapterBody, commitProject } from '../lib/canon-store.mjs';
import { studioAction } from '../lib/studio.mjs';
import { loadProjectCanon } from '../lib/canon-adapter.mjs';
import { compileContract } from '../lib/compiler.mjs';
import { runCheck } from '../lib/checker.mjs';
import { saveMission } from '../lib/mission.mjs';

const book = '# 雾港\n第一章 夜渡\n江临说：“阿遥呢？”\n林遥问：“信在哪里？”\n第二章 回潮\n江临伸手拿信。江临低下头。\n第三章 潮痕\n江临说：“原来是枚铜哨。”\n第四章 归信\n林遥收起旧信。';
async function fresh() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'fanfic-studio-'));
  const project = 'demo';
  const file = path.join(root, '两处  空格.txt');
  await writeFile(file, book);
  await ingestFile({ root, project, file });
  const load = () => loadProject(root, project);
  const binding = async () => {
    const { sourceId, revision, activeBranch } = (await load()).project;
    return { project, sourceId, revision, activeBranch };
  };
  const call = async (action, input = {}) => studioAction({ root, project },
    { ...await binding(), action, chapter: 'ch001', ...input }, () => commitProject(root, project));
  const confirm = async rows => call('people', { rows, confirm: true, digest: (await call('candidates')).digest });
  return { load, binding, call, confirm, root, project, file };
}

async function prepared() {
  const f = await fresh();
  await f.confirm([{ name: '江临' }, { name: '林遥', aliases: '阿遥' }]);
  const chapter = 'ch003';
  const who = (await f.load()).canon.characters[0].id;
  const digest = (await f.call('candidates', { chapter })).digest;
  await f.call('secret', { who, chapter, what: '铜哨', confirm: true, digest });
  const secret = (await f.load()).canon.secrets[0].id;
  const change = { kind: 'knowledge', title: '江临提前知情', statement: '江临提前发现铜哨。',
    knowledge: { who, secret }, fromChapter: 'ch002' };
  return { ...f, change, who, secret };
}

test('新书整理先核对姓名和证据，取消、无效别名和重复人名都不写盘', async () => {
  const { load, call, confirm, file } = await fresh();
  const { rows, digest } = await call('candidates');
  assert.ok(rows.some(x => x.name === '江临' && x.evidence.quote.includes(x.name)));
  assert.ok(rows.some(x => x.name === '林遥'));
  await assert.rejects(call('people', { rows, digest }), /确认/);
  await assert.rejects(call('people', { rows, digest: 'stale', confirm: true }), /核对/);
  await assert.rejects(confirm([{ name: '江临' }, { name: '林遥', aliases: '不存在' }]), /别名/);
  await assert.rejects(confirm([{ name: '林遥' }, { name: '林遥' }]), /重复/);
  assert.deepEqual((await load()).canon.characters, []);
  await confirm([{ name: '林遥' }]);
  const actor = (await load()).canon.characters[0];
  await confirm([{ name: '阿遥', merge: actor.id }]);
  const [person] = (await load()).canon.characters;
  assert.deepEqual(person.aliases, ['阿遥']);
  assert.equal(person.evidence[1].chapter, 'ch001');
  assert.equal(await readFile(file, 'utf8'), book);
});

test('知情时间线区分资料不足和未揭晓，未来证据仅主动展开后返回', async () => {
  const { call, root, project } = await prepared();
  const early = await call('timeline', { chapter: 'ch002' });
  assert.deepEqual(early.rows.map(r => r.state), ['later', 'unknown']);
  assert.doesNotMatch(JSON.stringify(early), /铜哨|ch003/);
  const future = await call('timeline', { future: true });
  assert.match(future.rows[0].evidence[0].quote, /铜哨/);
  assert.equal((await call('timeline', { chapter: 'ch003' })).rows[0].state, 'known');
  const { canon } = await loadProjectCanon(root, project);
  assert.doesNotMatch(compileContract(canon.scenes[1], canon).markdown, /铜哨|ch003/);
});

test('预览不落盘，确认按角色、章节生效，撤销后重新报警，原句不变', async () => {
  const { root, project, call, change, load } = await prepared();
  const original = await chapterBody(root, project, 'ch003');
  await saveMission(root, project, 'ch002', { goal: '江临找信' });
  const check = async () => {
    const { canon } = await loadProjectCanon(root, project);
    const scene = canon.scenes.find(s => s.chapter === 'ch002');
    return runCheck('【标签】原著向\n【正文】江临知道铜哨就藏在信里。', scene, canon, { arm: 'A' })
      .findings.filter(f => f.code === 'knowledge_early_narration');
  };
  const preview = await call('preview', { change });
  assert.ok(preview.impact.rows[0].reasons.includes('已保存的章节任务卡'));
  assert.ok(preview.impact.rows.find(r => r.chapter === 'ch003').reasons.includes('原著知情时点'));
  assert.equal((await check()).length, 1);
  await assert.rejects(call('apply', { change, digest: preview.digest }), /预览/);
  await call('apply', { change, digest: preview.digest, confirm: true });
  assert.equal((await check()).length, 0);
  const review = await call('review', { id: preview.change.id });
  assert.ok(review.change.reviewChapters.includes('ch003'));
  assert.equal(review.impact.count, preview.impact.count);
  const items = (await call('timeline', { chapter: 'ch002' })).rows;
  assert.deepEqual(items.map(r => r.state), ['known', 'unknown']);
  assert.equal(items[0].original, null);
  assert.deepEqual(items[0].evidence, []);
  assert.equal((await call('timeline')).rows[0].state, 'later');
  const { canon } = await loadProjectCanon(root, project);
  assert.match(compileContract(canon.scenes[1], canon).markdown, /江临本章才知道/);
  assert.doesNotMatch(compileContract(canon.scenes[0], canon).markdown, /铜哨/);
  assert.equal((await load()).canon.secrets[0].knownBy[0].fromChapter, 'ch003');
  await call('undo', { id: items[0].override, confirm: true });
  assert.equal((await check()).length, 1);
  assert.equal(await chapterBody(root, project, 'ch003'), original);
  await assert.rejects(call('review', { id: preview.change.id }), /不存在/);
});

test('跨书、跨分线、原著版本不符、预览过期和双击确认均拒绝追加写入', async () => {
  const { call, binding, change } = await prepared();
  await assert.rejects(call('candidates', { chapter: 'ch900' }), /已有/);
  for (const input of [{ project: 'other' }, { activeBranch: 'other' }, { sourceId: 'other' }, { revision: -1 }]) {
    await assert.rejects(call('preview', { change, ...input }), /项目|分线/);
  }
  const preview = await call('preview', { change });
  const payload = { ...await binding(), confirm: true, change, digest: preview.digest };
  await assert.rejects(call('apply', { ...payload, change: { ...change, title: '已变' } }), /预览/);
  const result = await Promise.allSettled([call('apply', payload), call('apply', payload)]);
  assert.equal(result.filter(r => r.status === 'fulfilled').length, 1);
  assert.match(result.find(r => r.status === 'rejected').reason.message, /版本/);
  await assert.rejects(call('undo', { id: preview.change.id, confirm: false }), /确认/);
});
