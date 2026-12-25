// 同人工作室的离线整理和影响预览。读章节只接受已导入的索引 ID。
import { readFile } from 'node:fs/promises';
import { loadProject, audit, readJson, writeJsonAtomic, nextId } from './canon-store.mjs';
import { extractCharacterCandidates, extractAliasCandidates } from './indexer.mjs';
import { normalizeDeltas, saveDeltas, deltaFile, addDelta, removeDelta } from './deltas.mjs';
import { loadMissions } from './mission.mjs';
import { sha256 } from './hash.mjs';
import { chapterNum } from './text.mjs';

const clean = v => String(v ?? '').trim();
const split = value => [...new Set((Array.isArray(value) ? value : clean(value).split(/[,，、；;\s]+/)).map(clean).filter(Boolean))];
const valid = (condition, message) => { if (!condition) throw new Error(message); };
const people = canon => canon.characters.filter(p => p.status === 'confirmed');
const evidence = (body, chapter, term) => {
  const i = body.indexOf(term);
  valid(term && i >= 0, '在所选章节中找不到这段原文，请核对版本。');
  const start = Math.max(0, i - 14);
  return { chapter, offset: start, quote: body.slice(start, i + term.length + 18) };
};
function pickChapter(loaded, id) {
  const entry = loaded.index?.chapters?.find(c => c.id === id);
  valid(entry && /^ch\d+$/.test(id), '请选择本书已有的章节。');
  return entry;
}
function read(loaded, id) {
  pickChapter(loaded, id);
  return readFile(loaded.paths.source(loaded.project.sourceId).chapter(id), 'utf8');
}

export function suggestCharacters(body, chapter, known = []) {
  const source = [{ id: chapter, body }];
  const names = new Set(extractCharacterCandidates(source, { minMentions: 1 }).map(c => c.name));
  // 补充叙述句首的人名，始终作为候选，作者可修正误判。
  for (const m of body.matchAll(/(?:^|[。！？\n“”「」])\s*([\u4e00-\u9fa5]{2,3}?)(?=把|拿|盯|转身|走|站|推|望|看|问|放下|抬|伸手|低头|听见|打开|收起|停下|握|接过|说)/gu)) {
    if (!/[他她我你这那的了也]/u.test(m[1])) names.add(m[1]);
  }
  const existing = new Set(known.flatMap(c => [c.name, ...(c.aliases || [])]));
  const chosen = [...names].filter(n => !existing.has(n)).slice(0, 32);
  const aliases = extractAliasCandidates(source, chosen);
  return chosen.map(name => ({
    name, evidence: evidence(body, chapter, name),
    aliases: [...new Set(aliases.filter(x => x.name === name && !existing.has(x.form)).map(x => x.form))],
  }));
}

// 只有明确关联了已确认秘密和人物的本作改写会改变知情时点。
export function knowledgeAt(secret, who, chapter, deltas) {
  const limit = chapterNum(chapter);
  const original = (secret.knownBy || []).find(k => k.who === who);
  const override = (deltas || []).filter(d => d.knowledge?.secret === secret.id && d.knowledge?.who === who
    && d.fromChapter && chapterNum(d.fromChapter) <= limit)
    .sort((a, b) => chapterNum(b.fromChapter) - chapterNum(a.fromChapter))[0];
  const from = override?.fromChapter || original?.fromChapter || null;
  return { state: !from ? 'unknown' : chapterNum(from) <= limit ? 'known' : 'later',
    from, original: original?.fromChapter || null, override: override?.id || null };
}

export function knowledgeTimeline(canon, deltas, chapter, future = false) {
  const cast = people(canon);
  const rows = [];
  for (const item of canon.secrets.filter(x => x.status === 'confirmed')) {
    for (const p of cast) {
      const record = knowledgeAt(item, p.id, chapter, deltas);
      const show = future || record.state === 'known';
      const k = item.knownBy?.find(x => x.who === p.id);
      const ev = (k?.evidence || item.evidence || []);
      rows.push({ person: p.name, who: p.id, secret: item.id, state: record.state,
        what: show ? item.what : '未揭晓的线索', from: show ? record.from : null,
        original: future || (record.original && chapterNum(record.original) <= chapterNum(chapter)) ? record.original : null,
        override: record.override, evidence: (Array.isArray(ev) ? ev : [ev]).filter(x => x && show && (future || chapterNum(x.chapter) <= chapterNum(chapter))) });
    }
  }
  return rows;
}

function validateEntry(raw, loaded) {
  const input = { ...raw, subjects: split(raw.subjects), title: clean(raw.title), statement: clean(raw.statement) };
  valid(input.title && input.statement && input.title.length <= 60 && input.statement.length <= 240, '请填写标题（最多 60 字）和改写说明（最多 240 字）。');
  valid(input.subjects.length <= 8 && input.subjects.every(s => s.length <= 30), '关联人物最多 8 人，每项最多 30 字。');
  if (input.fromChapter) pickChapter(loaded, input.fromChapter);
  if (input.knowledge) {
    const secret = loaded.canon.secrets.find(s => s.id === input.knowledge.secret && s.status === 'confirmed');
    const p = people(loaded.canon).find(c => c.id === input.knowledge.who);
    valid(input.kind === 'knowledge' && secret && p && input.fromChapter, '请重新核对人物、秘密和生效章。');
    input.knowledge = { who: p.id, secret: secret.id };
    input.subjects = [p.name];
  }
  if (input.suppress?.length) {
    valid(input.source === 'finding' && input.suppress.length === 1 && input.suppress[0].chapter === input.fromChapter
      && clean(input.suppress[0].quote), '只能放过当前章中的具体原句。');
  }
  return input;
}

async function impactOf(loaded, change, root, project) {
  const { canon } = loaded;
  const first = chapterNum(change.fromChapter);
  const selected = people(canon).filter(p => [p.name, p.id, ...(p.aliases || [])].some(n => change.subjects.includes(n)));
  const names = new Set([...change.subjects, ...selected.flatMap(p => [p.name, ...(p.aliases || [])])]);
  const matches = text => [...names].some(n => text.includes(n));
  const linked = canon.secrets.filter(s => s.status === 'confirmed' && (s.id === change.knowledge?.secret ||
    s.knownBy?.some(k => selected.some(p => p.id === k.who))));
  const missions = await loadMissions(root, project);
  const rows = [];
  const terms = [...names, ...linked.map(s => s.what)].filter(Boolean);
  for (const ch of loaded.index.chapters) {
    if (chapterNum(ch.id) < first || ch.id === 'ch000') continue;
    const reasons = [];
    for (const s of linked) {
      if ((s.knownBy || []).some(k => k.fromChapter === ch.id && selected.some(p => p.id === k.who))) reasons.push('原著知情时点');
      if (s.publicAtChapter === ch.id) reasons.push('原著公开时点');
    }
    if (missions[ch.id] && (!names.size || matches(JSON.stringify(missions[ch.id])))) reasons.push('已保存的章节任务卡');
    if (canon.facts.some(f => f.status === 'confirmed' && f.chapter === ch.id &&
      (names.has(f.subject) || selected.some(p => p.id === f.subject) || matches(String(f.object))))) reasons.push('关联事实');
    const body = terms.length ? await read(loaded, ch.id) : '';
    const term = terms.find(n => body.includes(n));
    if (term) reasons.push('原文提及');
    if (!names.size && !change.knowledge) reasons.push('未限定人物，需人工核对');
    if (reasons.length) rows.push({ chapter: ch.id, title: ch.title, reasons: [...new Set(reasons)],
      evidence: term ? evidence(body, ch.id, term) : null });
  }
  return { rows: rows.slice(0, 60), count: rows.length, characters: [...names], secrets: linked.map(s => s.what).slice(0, 12) };
}

const locks = new Map();
export async function studioAction(ctx, req, commit) {
  const { root, project } = ctx;
  valid(project && req.project === project, '请重新选择项目。');
  const key = JSON.stringify([root, project]);
  const previous = locks.get(key) || Promise.resolve();
  const job = previous.catch(() => {}).then(() => execute(root, project, req, commit));
  locks.set(key, job);
  try { return await job; } finally { if (locks.get(key) === job) locks.delete(key); }
}

async function execute(root, project, req, commit) {
  const loaded = await loadProject(root, project);
  const { canon, paths, project: meta } = loaded;
  valid(meta.sourceId && loaded.index, '请先导入原著。');
  valid(req.revision === meta.revision && req.sourceId === meta.sourceId, '项目或原著版本已变化，请刷新后重新核对。');
  const file = deltaFile(paths.dir);
  const changes = normalizeDeltas(await readJson(file, null));
  const { action, chapter } = req;
  valid((req.activeBranch || null) === (meta.activeBranch || null), '分线已变化，请刷新后重新核对。');
  const binding = [project, meta.sourceId, meta.revision, meta.activeBranch || null];
  if (action === 'review') {
    const change = changes.items.find(row => row.id === req.id);
    valid(change, '改动已不存在，请刷新。');
    return { change, impact: await impactOf(loaded, change, root, project) };
  }
  if (action === 'timeline') {
    pickChapter(loaded, chapter);
    return { rows: knowledgeTimeline(canon, changes.items, chapter, req.future === true) };
  }
  if (['candidates', 'people', 'secret'].includes(action)) {
    const body = await read(loaded, chapter);
    const digest = sha256(body);
    if (action === 'candidates') return { digest, rows: suggestCharacters(body, chapter, canon.characters) };
    valid(req.confirm === true && digest === req.digest, '请核对本章原文并明确确认。');
    const bucket = action === 'secret' ? 'secrets' : 'characters';
    if (action === 'people') {
      valid(Array.isArray(req.rows) && req.rows.length > 0 && req.rows.length <= 40, '请勾选要确认的人物。');
      for (const row of req.rows) {
        const name = clean(row.name);
        valid(name.length >= 1 && name.length <= 24 && !/[\r\n]/.test(name), '请核对人名。');
        const aliases = split(row.aliases).filter(a => a !== name);
        valid(aliases.length <= 12 && aliases.every(a => a.length <= 24 && body.includes(a)), '别名需要在本章原文中出现。');
        const target = row.merge ? people(canon).find(p => p.id === row.merge) : null;
        valid(!row.merge || target, '要合并的角色已变化。');
        const ev = evidence(body, chapter, name);
        const names = [name, ...aliases];
        valid(!canon.characters.some(p => p !== target && [p.name, ...(p.aliases || [])].some(n => names.includes(n))), '人名或别名重复，请合并到已有角色或取消重复勾选。');
        const refs = [ev, ...aliases.map(a => evidence(body, chapter, a))];
        if (target) {
          target.aliases = [...new Set([...(target.aliases || []), ...names])].filter(n => n !== target.name);
          target.evidence = [...(target.evidence || []), ...refs];
        } else {
          canon.characters.push({ id: nextId('char', canon.characters), name, aliases, status: 'confirmed',
            firstChapter: chapter, lastChapter: chapter, evidence: refs, voiceSamples: [], role: null, summary: '', mentions: 0 });
        }
      }
    } else {
      const what = clean(req.what);
      const person = people(canon).find(p => p.id === req.who);
      valid(person && what.length >= 2 && what.length <= 40, '请选择已确认人物，并填写原著中的 2 至 40 字线索。');
      const ev = evidence(body, chapter, what);
      const same = canon.secrets.find(s => s.what === what);
      valid(!same || (same.status === 'confirmed' && !same.knownBy?.some(k => k.who === person.id)), '该线索已存在待审或重复知情记录。');
      const entry = { who: person.id, fromChapter: chapter, evidence: [ev] };
      if (same) {
        same.knownBy = [...(same.knownBy || []), entry];
        same.evidence = [...(same.evidence || []), ev];
      } else canon.secrets.push({ id: nextId('secret', canon.secrets), studio: true, what, publicAtChapter: null,
        knownBy: [entry], evidence: [ev], status: 'confirmed' });
    }
    await writeJsonAtomic(paths.file(bucket), canon[bucket]);
  } else if (action === 'preview' || action === 'apply') {
    const input = validateEntry(req.change, loaded);
    const next = addDelta(changes, input);
    valid(next.items.length > changes.items.length, '已有相同的本作设定，请先查看已有改动。');
    const change = next.items.at(-1);
    valid(!change.knowledge || !changes.items.some(x => x.knowledge?.secret === change.knowledge.secret &&
      x.knowledge.who === change.knowledge.who && x.fromChapter === change.fromChapter), '同一章已有该人物的知情改写。');
    const impact = await impactOf(loaded, change, root, project);
    const digest = sha256(JSON.stringify([binding, input, impact, changes], (key, value) =>
      key === 'createdAt' ? undefined : value));
    if (action === 'preview') return { digest, impact, change };
    valid(req.confirm === true && req.digest === digest, '预览已变化，请重新查看影响范围。');
    const latest = await loadProject(root, project);
    valid(latest.project.revision === req.revision && latest.project.sourceId === req.sourceId &&
      (latest.project.activeBranch || null) === (req.activeBranch || null), '项目在核对期间发生变化，请重新预览。');
    change.reviewChapters = impact.rows.map(row => row.chapter);
    await saveDeltas(file, next);
  } else if (action === 'undo') {
    valid(req.confirm === true && changes.items.some(row => row.id === req.id), '请确认要撤销的本作设定。');
    await saveDeltas(file, removeDelta(changes, req.id));
  } else throw new Error('未知的工作室操作。');
  await audit(root, project, { action: 'studio.' + action, chapter: chapter || null });
  await commit({ root, project }, { kind: ['people', 'secret'].includes(action) ? 'canon' : 'deltas', canon });
  return { ok: true };
}
