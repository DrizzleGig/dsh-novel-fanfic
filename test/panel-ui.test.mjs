// 回归 #1。渲染发布用的 Panel，模拟 DSH 的注入点与数据通道。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { buildBook } from '../lib/views.mjs';

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
const book = buildBook({ chapters: [{ id: 'ch001', title: '开篇', ordinal: 1, chars: 9 }] });
const sample = { project: 'first', revision: 1, book, status: {}, pending: [], contradictions: [] };

async function mount(t, initial, overrides = {}) {
  const dom = new JSDOM('<main></main>', { url: 'http://localhost/' });
  const { window } = dom;
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const { createRoot } = await import('react-dom/client');
  const el = document.querySelector('main');
  const root = createRoot(el);
  t.after(async () => {
    await act(async () => root.unmount());
    window.close();
    delete globalThis.window;
    delete globalThis.document;
    delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  });
  let plugin, Panel;
  window.__ModuleLoader__ = { load(def) { plugin = def.factory(() => React); } };
  new Function('window', source)(window);
  await plugin.apply({
    slots: {
      inject: (_, cb) => cb(),
      register(opt, component) { if (opt.name === 'sidebar.right.pane.tab') Panel = component; },
    },
    remote: { async $mount() {} }, get: () => ({}), effect: fn => fn(),
    sidebarRightTabs: { register() {} },
  });
  const calls = [];
  const face = {
    async load() { calls.push('panel'); return initial; },
    async projects() { calls.push('projects'); return { projects: [{ id: 'first' }] }; },
    async media() { calls.push('media'); return { sources: [] }; },
    async preview(file) {
      calls.push(file);
      return { project: 'second', file, digest: 'abc', chapters: [] };
    },
  };
  await act(async () => root.render(React.createElement(Panel, { ...face, ...overrides })));
  const click = async label => {
    const btn = [...el.querySelectorAll('button')].find(b => b.title === label || b.textContent === label);
    assert.ok(btn && !btn.disabled, '可点击 ' + label);
    await act(async () => btn.click());
  };
  const input = () => el.querySelector('input[placeholder*="books"]');
  return { el, input, click, calls };
}

test('#1 空书库重复点击和刷新均保留导入表单，预览使用完整文件路径', async t => {
  const { el, click, input, calls } = await mount(t, { project: '', book: null });
  assert.equal(input(), null);
  await click('导入原著');
  const field = input();
  const file = 'D:/books/--old  书库/原著  --old  1.txt';
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(field, file);
    field.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  await click('导入原著');
  await click('刷新');
  assert.equal(input(), field);
  assert.equal(input().value, file);
  assert.match(el.textContent, /已刷新/);
  assert.deepEqual(calls, ['panel', 'projects', 'panel', 'projects']);
  await click('预览');
  assert.equal(calls.at(-1), file);
  assert.match(el.textContent, /确认导入/);
  await click('取消导入');
  assert.equal(input(), null);
  await click('导入原著');
  assert.equal(input().value, '');
});

test('#1 已有书籍时可导入第二本，切换标签和刷新后仍可用', async t => {
  const { el, click, input, calls } = await mount(t, sample);
  await click('导入原著');
  assert.ok(input());
  await click('原著');
  await click('漫画');
  assert.equal(input(), null);
  await click('刷新');
  assert.equal(calls.filter(c => c === 'media').length, 2);
  await click('导入原著');
  assert.ok(input());
  await click('刷新');
  assert.ok(input());
  await click('书库');
  assert.match(el.textContent, /退出项目/);
});

test('#1 初次加载慢时，旧书加载完成不能挤掉已打开的导入表单', async t => {
  let resolve;
  const { click, input } = await mount(t, new Promise(done => { resolve = done; }));
  await click('导入原著');
  const field = input();
  assert.ok(field);
  await act(async () => resolve(sample));
  assert.equal(input(), field);
});

test('冷启动先恢复右栏时自动重连会话，只重试读操作', async t => {
  let count = 0;
  const { el, calls } = await mount(t, sample, { async load() {
    if (++count === 1) throw new Error('会话尚未加载或已关闭，请重新打开会话后重试。');
    return sample;
  } });
  await act(async () => new Promise(resolve => setTimeout(resolve, 500)));
  assert.equal(count, 2);
  assert.equal(calls.filter(item => item === 'projects').length, 2);
  assert.ok(el.querySelector('[aria-label="切换项目"]'));
  assert.doesNotMatch(el.textContent, /读不到项目状态|会话尚未加载/);
});

test('多条节拍与开放问题使用真实换行，再编辑目标不会合成单条', async t => {
  const old = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = fn => setTimeout(fn, 0);
  t.after(() => { if (old) globalThis.requestAnimationFrame = old; else delete globalThis.requestAnimationFrame; });
  const mission = { goal: '怀疑', beats: ['敲门', '藏信'], openQuestions: ['何时揭晓', '谁会看到'] };
  const initial = { ...sample, chapters: [{ id: 'ch001', title: '开篇' }], missions: { ch001: mission } };
  let saved;
  const { el, click } = await mount(t, initial, { async planSet(id, payload) { saved = payload; } });
  await click('编辑');
  const text = el.querySelector('textarea[placeholder*="一行一个"]');
  assert.equal(text.value, '敲门\n藏信');
  const goal = el.querySelector('textarea[placeholder*="一句话"]');
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set.call(goal, '推迟揭晓');
    goal.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
  await click('保存');
  assert.deepEqual(saved.beats, mission.beats);
  assert.deepEqual(saved.openQuestions, mission.openQuestions);
  assert.equal(saved.goal, '推迟揭晓');
});
