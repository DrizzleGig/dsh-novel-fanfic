// 同人工作室 · 本章 / 原著（含漫画与红果） / 本作 / 剧情。
// 数据来自宿主的面板 read remote（0.2.3 起）：客户端不读文件、不复制 canon 逻辑；
// 写入与编译都在宿主（index.js）完成，这里只做展示与触发。
// 注意：读数据不许再借 `/fic ... --json` 命令——commands.execute() 会往会话日志写行。
// 样式只用 --dsw-alias-* 主题 token（深浅色跟随 DSH），不引外部图标库，图标是内联 SVG。

window.__ModuleLoader__.load({
  id: 'dsh-novel-fanfic',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const TAB_ID = 'dsh-novel-fanfic';
    const KIND = 'fanfic';
    const LABEL = '同人';
    const TITLE = '同人工作室';

    // ── panel remote 契约（与 lib/remote-contract.js 对齐）──────────────────────
    // 客户端不能 require 宿主的 lib/，所以协议在这里内嵌一份；test 里核对两侧一致。
    const panelScalar = (validate) => ({
      parse(value) {
        validate(value);
        return value;
      },
      safeParse(value) {
        try {
          validate(value);
          return { success: true, data: value };
        } catch (error) {
          return { success: false, error };
        }
      },
    });
    const panelCodec = (typeSymbol, schema) => ({ mode: 'strict', typeSymbol, create: () => schema });
    const panelParam = (name, schema) => ({ name, wire: name, source: 'json', codec: panelCodec(name, schema) });
    const PANEL_METHODS = [
      'identity', 'getPanel', 'listProjects', 'getChapter', 'getContract', 'getPlan',
      'search', 'previewImport', 'listImportFiles', 'checkDraft', 'pickDirectory', 'getDeltas',
      'getAvatar', 'avatar', 'media', 'analysis', 'studio', 'updatePanel',
    ];
    const TYPERT_REMOTE = {
      package: 'dsh-novel-fanfic',
      descriptors: PANEL_METHODS.map((method) => ({
        id: 'dsh-novel-fanfic#novelFanficPanel/' + method,
        namespace: 'novelFanficPanel',
        service: 'novelFanficPanel',
        method,
        invocation: { kind: 'direct' },
        parameters: method === 'identity'
          ? [panelParam('sessionId', panelScalar((v) => { if (typeof v !== 'string' || !v) throw new Error('sessionId must be a non-empty string'); }))]
          : [
            panelParam('sessionId', panelScalar((v) => { if (typeof v !== 'string' || !v) throw new Error('sessionId must be a non-empty string'); })),
            panelParam('request', panelScalar((v) => { if (v !== undefined && v !== null && (typeof v !== 'object' || Array.isArray(v))) throw new Error('request must be a plain object'); })),
          ],
        result: panelCodec('FanficPanelPayload', panelScalar(() => {})),
      })),
    };

    // ── 主题 token ────────────────────────────────────────────────────────────
    const c = {
      text: 'var(--dsw-alias-label-primary)',
      sub: 'var(--dsw-alias-label-secondary)',
      faint: 'var(--dsw-alias-label-tertiary)',
      caption: 'var(--dsw-alias-label-caption)',
      border: 'var(--dsw-alias-border-l1)',
      border2: 'var(--dsw-alias-border-l2)',
      base: 'var(--dsw-alias-bg-base)',
      layer: 'var(--dsw-alias-bg-layer-1)',
      layer2: 'var(--dsw-alias-bg-layer-2)',
      layer3: 'var(--dsw-alias-bg-layer-3)',
      brand: 'var(--dsw-alias-brand-primary)',
      onBrand: 'var(--dsw-alias-label-on-color)',
      hover: 'var(--dsw-alias-interactive-bg-hover)',
      card: 'var(--dsw-alias-card-fill)',
      success: 'var(--dsw-alias-state-success-primary)',
      warn: 'var(--dsw-alias-state-warn-primary)',
      error: 'var(--dsw-alias-state-error-primary)',
      business: 'var(--dsw-alias-state-business-primary)',
      mask: 'var(--dsw-alias-bg-mask-1)',
    };

    const STATUS = {
      confirmed: { label: '已确认', tone: c.success },
      pending: { label: '待审', tone: c.warn },
      conflict: { label: '有矛盾', tone: c.error },
      rejected: { label: '已拒绝', tone: c.faint },
      derived: { label: '归纳', tone: c.business },
      open: { label: '未裁决', tone: c.warn },
      resolved: { label: '已裁决', tone: c.success },
    };

    // ── 样式层（v0.2.0 重设计）────────────────────────────────────────────────
    // 面板布局与控件样式。
    // 颜色全部映射到宿主 token（hex 只是 fallback），深色跟随宿主，不自建开关。
    const CORE_CSS = [
      '.fic-panel{--fic-ink:var(--dsw-alias-label-primary,#1b2027);',
      '--fic-ink2:var(--dsw-alias-label-secondary,#4a545f);',
      '--fic-ink3:var(--dsw-alias-label-tertiary,#6f7a87);',
      '--fic-line:var(--dsw-alias-border-l1,#e3e7ec);',
      '--fic-line2:var(--dsw-alias-border-l2,#d3d9e1);',
      '--fic-surface:var(--dsw-alias-bg-layer-1,#fff);',
      '--fic-surface2:var(--dsw-alias-bg-layer-2,#f2f4f7);',
      '--fic-surface3:var(--dsw-alias-bg-layer-3,#e9edf2);',
      '--fic-brand:var(--dsw-alias-brand-primary,#3d5e8c);',
      '--fic-onbrand:var(--dsw-alias-label-on-color,#fff);',
      '--fic-ok:var(--dsw-alias-state-success-primary,#16805a);',
      '--fic-warn:var(--dsw-alias-state-warn-primary,#9a6410);',
      '--fic-bad:var(--dsw-alias-state-error-primary,#b23c40);}',
      '.fic-panel *{box-sizing:border-box;}',
      '.fic-head{padding:11px 14px 9px;background:var(--fic-surface);border-bottom:1px solid var(--fic-line);flex:none;}',
      '@keyframes fic-spin{to{transform:rotate(360deg)}}',
      '.fic-panel [aria-busy=true] svg{animation:fic-spin 1s linear infinite;}',
      '@media(prefers-reduced-motion:reduce){.fic-panel [aria-busy=true] svg{animation:none;}}',
      '.fic-head-row{display:flex;align-items:center;gap:8px;}',
      '.fic-mark{width:26px;height:26px;border-radius:8px;display:grid;place-items:center;flex:none;',
      'background:color-mix(in srgb,var(--fic-brand) 12%,var(--fic-surface2));color:var(--fic-brand);}',
      '.fic-title{font-size:14.5px;font-weight:600;color:var(--fic-ink);letter-spacing:.01em;}',
      '.fic-ver{font-family:Cascadia Mono,Consolas,ui-monospace,monospace;font-size:10.5px;color:var(--fic-ink3);',
      'border:1px solid var(--fic-line2);border-radius:5px;padding:0 4px;line-height:16px;}',
      '.fic-next{margin:10px 14px 0;padding:9px 11px;border-radius:12px;display:flex;align-items:flex-start;gap:9px;flex:none;',
      'background:color-mix(in srgb,var(--fic-brand) 8%,var(--fic-surface));border:1px solid color-mix(in srgb,var(--fic-brand) 28%,var(--fic-line));}',
      '.fic-next-kicker{font-family:Cascadia Mono,Consolas,monospace;font-size:9.5px;letter-spacing:.12em;',
      'text-transform:uppercase;color:var(--fic-brand);margin-top:3px;flex:none;}',
      '.fic-next-body{flex:1;min-width:0;}',
      '.fic-next-title{font-size:12.5px;color:var(--fic-ink);line-height:1.5;}',
      '.fic-next-title b{font-weight:600;}',
      '.fic-next-why{display:block;font-size:11px;color:var(--fic-ink3);margin-top:1px;line-height:1.5;}',
      '.fic-next .fic-btn{flex:none;}',
      '.fic-btn{height:28px;padding:0 11px;border-radius:8px;border:1px solid var(--fic-line2);background:var(--fic-surface);',
      'color:var(--fic-ink);font-size:12px;font-family:inherit;cursor:pointer;display:inline-flex;align-items:center;gap:5px;white-space:nowrap;}',
      '.fic-btn:hover{background:var(--fic-surface2);}',
      '.fic-btn.primary{background:var(--fic-brand);border-color:var(--fic-brand);color:var(--fic-onbrand);font-weight:600;}',
      '.fic-btn.ghost{background:transparent;border-color:transparent;color:var(--fic-ink3);}',
      '.fic-btn.small{height:25px;padding:0 9px;font-size:11.5px;}',
      '.fic-btn:disabled{opacity:.5;cursor:default;}',
      '.fic-tabs{display:flex;gap:0;padding:8px 10px 0;flex:none;border-bottom:1px solid var(--fic-line);overflow:hidden;}',
      '.fic-tab{flex:1;min-width:0;height:34px;border:0;background:transparent;color:var(--fic-ink2);font-family:inherit;font-size:11.5px;',
      'cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:3px;border-bottom:2px solid transparent;padding:0;white-space:nowrap;}',
      '.fic-tab:hover{color:var(--fic-ink);}',
      '.fic-tab[aria-selected="true"]{color:var(--fic-brand);font-weight:600;border-bottom-color:var(--fic-brand);background:color-mix(in srgb,var(--fic-brand) 6%,transparent);}',
      '.fic-tab .n{font-family:Cascadia Mono,Consolas,monospace;font-size:9px;color:var(--fic-ink3);font-weight:400;opacity:.85;}',
      '.fic-chips{display:flex;gap:6px;overflow-x:auto;padding:10px 14px 2px;scrollbar-width:none;flex:none;}',
      '.fic-chips::-webkit-scrollbar{display:none;}',
      '.fic-chip{flex:none;height:26px;padding:0 10px;border-radius:99px;border:1px solid var(--fic-line2);background:var(--fic-surface);',
      'color:var(--fic-ink2);font-family:inherit;font-size:11.5px;cursor:pointer;display:inline-flex;align-items:center;gap:5px;}',
      '.fic-chip[aria-pressed="true"]{background:var(--fic-ink);border-color:var(--fic-ink);color:var(--fic-surface);font-weight:600;}',
      '.fic-chip .n{font-family:Cascadia Mono,Consolas,monospace;font-size:10px;color:var(--fic-ink3);}',
      '.fic-chip[aria-pressed="true"] .n{color:var(--fic-surface);opacity:.75;}',
      '.fic-chip .flag{width:5px;height:5px;border-radius:99px;background:var(--fic-warn);}',
      '.fic-pill{margin-left:auto;display:inline-flex;align-items:center;gap:5px;height:25px;padding:0 9px;border-radius:99px;',
      'border:1px solid var(--fic-line2);background:var(--fic-surface);color:var(--fic-ink2);font-family:inherit;font-size:11.5px;cursor:pointer;}',
      '.fic-pill.count{color:var(--fic-warn);font-weight:600;border-color:color-mix(in srgb,var(--fic-warn) 34%,var(--fic-line2));',
      'background:color-mix(in srgb,var(--fic-warn) 12%,var(--fic-surface));}',
      '.fic-sect{margin:16px 0 0;}',
      '.fic-sect:first-child{margin-top:0;}',
      '.fic-sect-head{display:flex;align-items:baseline;gap:6px;margin-bottom:8px;}',
      '.fic-sect-title{font-size:12.5px;font-weight:600;color:var(--fic-ink2);letter-spacing:.02em;}',
      '.fic-sect-meta{margin-left:auto;font-family:Cascadia Mono,Consolas,monospace;font-size:10px;color:var(--fic-ink3);}',
      '.fic-card{background:var(--fic-surface);border:1px solid var(--fic-line);border-radius:14px;padding:12px 13px;box-shadow:0 1px 2px rgba(20,24,35,.035);transition:border-color .15s ease,box-shadow .15s ease;}',
      '.fic-card:hover{border-color:var(--fic-line2);box-shadow:0 2px 8px rgba(20,24,35,.055);}',
      '.fic-card+.fic-card{margin-top:8px;}',
      '.fic-card.flat{background:var(--fic-surface2);border-color:transparent;box-shadow:none;}',
      '.fic-media-page{padding-bottom:96px;}',
      '.fic-media-page input:focus{border-color:var(--fic-brand)!important;box-shadow:0 0 0 2px color-mix(in srgb,var(--fic-brand) 14%,transparent);}',
      '.fic-media-card{background:var(--fic-surface);border:1px solid var(--fic-line);border-radius:12px;padding:9px 10px;margin-bottom:8px;box-shadow:0 1px 2px rgba(20,24,35,.03);}',
      '.fic-media-card:hover{border-color:var(--fic-line2);}',
      '.fic-mission{background:var(--fic-surface);border:1px solid color-mix(in srgb,var(--fic-brand) 30%,var(--fic-line));',
      'border-radius:12px;overflow:hidden;}',
      '.fic-mission-head{padding:9px 12px;display:flex;align-items:center;gap:7px;',
      'background:color-mix(in srgb,var(--fic-brand) 8%,var(--fic-surface));border-bottom:1px solid color-mix(in srgb,var(--fic-brand) 22%,var(--fic-line));}',
      '.fic-mission-head .t{font-size:12.5px;font-weight:600;color:var(--fic-ink);}',
      '.fic-mission-body{padding:2px 12px 10px;}',
      '.fic-field{display:flex;gap:10px;padding:6px 0;border-bottom:1px dashed var(--fic-line);}',
      '.fic-field:last-child{border-bottom:0;}',
      '.fic-field .k{flex:none;width:54px;font-size:11.5px;color:var(--fic-ink3);padding-top:1px;}',
      '.fic-field .v{flex:1;font-size:12px;color:var(--fic-ink);line-height:1.65;min-width:0;word-break:break-word;}',
      '.fic-field .v.muted{color:var(--fic-ink3);}',
      '.fic-field .add{color:var(--fic-brand);cursor:pointer;border-bottom:1px dashed color-mix(in srgb,var(--fic-brand) 40%,transparent);}',
      '.fic-beats{margin:0;padding-left:15px;}',
      '.fic-beats li{font-size:12px;line-height:1.7;}',
      '.fic-beats li::marker{color:var(--fic-ink3);font-family:Cascadia Mono,Consolas,monospace;font-size:10px;}',
      '.fic-tag{display:inline-flex;align-items:center;height:17px;padding:0 5px;border-radius:4px;font-size:10px;',
      'background:var(--fic-surface3);color:var(--fic-ink3);}',
      '.fic-tag.brand{background:color-mix(in srgb,var(--fic-brand) 14%,var(--fic-surface));color:var(--fic-brand);}',
      '.fic-tag.warn{background:color-mix(in srgb,var(--fic-warn) 14%,var(--fic-surface));color:var(--fic-warn);}',
      '.fic-tag.ok{background:color-mix(in srgb,var(--fic-ok) 14%,var(--fic-surface));color:var(--fic-ok);}',
      '.fic-tag.bad{background:color-mix(in srgb,var(--fic-bad) 14%,var(--fic-surface));color:var(--fic-bad);}',
      '.fic-quote{border-left:2px solid color-mix(in srgb,var(--fic-brand) 40%,var(--fic-line));padding:2px 0 2px 9px;margin:6px 0 0;',
      'font-family:var(--dsw-font-family,inherit);font-size:12px;color:var(--fic-ink2);}',
      '.fic-quote .src{display:block;margin-top:2px;font-family:Cascadia Mono,Consolas,monospace;font-size:10px;color:var(--fic-ink3);}',
      '.fic-acc{border:1px solid var(--fic-line);border-radius:12px;background:var(--fic-surface);overflow:hidden;}',
      '.fic-acc+.fic-acc{margin-top:8px;}',
      '.fic-acc-head{display:flex;align-items:center;gap:8px;padding:9px 12px;cursor:pointer;}',
      '.fic-acc-head:hover{background:var(--fic-surface2);}',
      '.fic-acc-head .t{font-size:12px;font-weight:600;color:var(--fic-ink);}',
      '.fic-acc-head .n{margin-left:auto;font-family:Cascadia Mono,Consolas,monospace;font-size:10px;color:var(--fic-ink3);}',
      '.fic-acc-body{padding:0 12px 10px;}',
      '.fic-acc-line{display:flex;gap:8px;font-size:11.5px;padding:5px 0;border-top:1px dashed var(--fic-line);}',
      '.fic-acc-line b{flex:none;width:52px;font-weight:600;color:var(--fic-ink3);font-size:11px;}',
      '.fic-acc-line span{flex:1;color:var(--fic-ink2);line-height:1.65;min-width:0;word-break:break-word;}',
      '.fic-foot{flex:none;padding:9px 14px 11px;background:var(--fic-surface);border-top:1px solid var(--fic-line);',
      'display:flex;align-items:center;gap:8px;}',
      '.fic-foot .hint{margin-left:auto;font-family:Cascadia Mono,Consolas,monospace;font-size:10px;color:var(--fic-ink3);}',
      '.fic-sheet-mask{position:absolute;inset:0;z-index:40;background:var(--dsw-alias-bg-mask-1,rgba(16,22,32,.34));',
      'display:flex;flex-direction:column;justify-content:flex-end;}',
      '.fic-sheet{background:var(--fic-surface);border-radius:16px 16px 0 0;max-height:84%;display:flex;flex-direction:column;overflow:hidden;',
      'box-shadow:0 -8px 28px -12px rgba(16,22,32,.35);}',
      '.fic-sheet-body{padding:4px 14px 14px;overflow-y:auto;overscroll-behavior:contain;}',
      '@media (prefers-reduced-motion:no-preference){.fic-sheet{animation:fic-up .18s ease-out both;}}',
      '@keyframes fic-up{from{transform:translateY(14px);opacity:.72;}to{transform:none;opacity:1;}}',
      '.fic-link{border:0;background:transparent;padding:0;cursor:pointer;color:var(--fic-brand);font-family:inherit;font-size:11.5px;}',
      '.fic-link.muted{color:var(--fic-ink3);}',
      '.fic-panel{container-type:inline-size;}.fic-canon{display:flex;flex-direction:column;flex:1;min-height:0;}',
      '.fic-panel :is(button,select,input,textarea):focus-visible{outline:2px solid var(--fic-brand)!important;outline-offset:-2px;}',
      '.fic-chips{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px;padding:9px 10px 3px;}',
      '.fic-chip{padding:0 2px;min-width:0;justify-content:center;gap:3px;border-radius:7px;height:30px;}',
      '.fic-chip .n{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.fic-tab{font-size:12.5px;font-weight:500;}',
      '.fic-next{align-items:center;margin:8px 10px 0;border-radius:9px;}',
      '.fic-head{padding:10px 12px;}',
      '.fic-acc-head:is(button){background:transparent;width:100%;border:0;font:inherit;text-align:left;}',
      '.fic-acc-head:is(button):hover{background:var(--fic-surface2);}',
      '.fic-prompt-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;}',
      '.fic-prompt-row select{flex-basis:100%!important;font-size:12.5px!important;min-height:30px;}',
      '@container (max-width:470px){.fic-chip .n,.fic-tab .n,.fic-next-kicker{display:none;}}',
      '@container (max-width:340px){.fic-head .fic-ver{display:none;}.fic-head-row{gap:5px;}.fic-chip{gap:1px;}}',
    ].join('');

    const STUDIO_CSS = `
      .fic-panel { --fic-accent:light-dark(#126658,#84dcc0); --fic-warn:light-dark(#874807,#ffcb83); --fic-wash:color-mix(in srgb,var(--fic-accent) 9%,var(--fic-surface)); }
      .fic-panel .fic-head{border:0;padding:12px 15px 4px}
      .fic-panel .fic-title{font-size:16px;white-space:nowrap}
      .fic-panel .fic-head-row{gap:6px}
      .fic-panel .fic-head-row button{min-height:28px}
      .fic-switch,.fic-books,.fic-between,.fic-studio-title,.fic-actions,.fic-checkrow,.fic-source-nav{display:flex;align-items:center;gap:7px}
      .fic-panel .fic-switch{border:0;border-radius:6px;cursor:pointer;font:inherit;font-size:12px;background:transparent;color:var(--fic-ink2);padding:3px 6px;white-space:nowrap}
      .fic-switch span{width:7px;height:7px;background:currentColor;border-radius:100%}
      .fic-panel .fic-switch.active{color:var(--fic-accent)}
      .fic-panel .fic-books{margin:8px 0;min-width:0}
      .fic-books select{height:30px;min-width:0;font-size:13px!important}
      .fic-panel .fic-current,.fic-studio select,.fic-formlabel input{appearance:auto;width:100%;font:inherit;padding:7px 8px;min-height:34px;border:1px solid var(--fic-line);border-radius:8px;background:var(--fic-surface2);color:var(--fic-ink)}
      .fic-feedback:not(:empty){margin:6px 0 2px;font-size:12px;overflow-wrap:anywhere;max-height:70px;overflow:auto}
      .fic-panel .fic-tabs{padding:0 10px;background:var(--fic-surface)}
      .fic-panel .fic-tab{font-size:13px;height:39px}
      .fic-panel .fic-chip[aria-pressed=true]{background:var(--fic-accent);color:light-dark(white,#132924);border-color:transparent}
      .fic-panel .fic-tab[aria-selected=true]{color:var(--fic-accent);border-color:var(--fic-accent);background:transparent}
      .fic-panel .fic-home{background:var(--fic-surface);padding:16px;overflow:auto;flex:1;min-height:0;font-size:13px;line-height:1.65}
      .fic-home p,.fic-studio p{margin:5px 0 9px;line-height:1.7;color:var(--fic-ink2)}
      .fic-home small,.fic-bottom small,.fic-studio small,.fic-route small{display:block;font-size:12px;color:var(--fic-ink3);line-height:1.6}
      .fic-panel .fic-goal{margin-bottom:18px;word-break:break-word}
      .fic-home details{margin-top:6px;color:var(--fic-ink2)}
      .fic-home summary{cursor:pointer}
      .fic-between{justify-content:space-between;margin-bottom:5px}
      .fic-between span{color:var(--fic-ink3)}
      .fic-goal>b{display:block;font-size:16px;line-height:1.65;margin:3px 0 5px}
      .fic-callout{padding:13px 14px;margin:12px 0 18px;border-radius:11px;background:var(--fic-wash);color:var(--fic-accent);border:1px solid color-mix(in srgb,currentColor 18%,transparent)}
      .fic-callout.warning{color:var(--fic-warn);background:color-mix(in srgb,var(--fic-warn) 10%,var(--fic-surface))}
      .fic-panel .fic-btn.primary{background:var(--fic-accent);color:light-dark(white,#132924);border-color:transparent}
      .fic-panel .fic-btn:not(:disabled):hover{filter:brightness(.96)}
      .fic-panel .fic-btn.primary:not(:disabled):hover{filter:brightness(1.1)}
      .fic-panel .fic-link{font-size:12px;color:var(--fic-accent);display:inline-flex;align-items:center;gap:4px;min-height:26px}
      .fic-panel .fic-route,.fic-panel .fic-proof{color:inherit;font:inherit;display:flex;gap:12px;align-items:center;width:100%;text-align:left;border:none;border-bottom:1px solid var(--fic-line);background:transparent;padding:13px 2px;cursor:pointer;line-height:1.7}
      .fic-route span{flex:1}
      .fic-route svg{color:var(--fic-ink3)}
      .fic-panel .fic-proof{background:var(--fic-wash);border-left:2px solid var(--fic-accent);padding:8px 10px;font-size:12px;overflow-wrap:anywhere}
      .fic-panel :is(.fic-route,.fic-switch,.fic-proof,.fic-source-nav button):hover{background:var(--fic-surface2)}
      .fic-panel .fic-bottom{padding:12px 16px 10px;flex:none;border-top:1px solid var(--fic-line);background:var(--fic-surface);text-align:center}
      .fic-panel .fic-bottom .fic-btn{height:auto;min-height:37px;font-size:13px;justify-content:center;align-items:center;gap:6px;display:inline-flex;cursor:pointer}
      .fic-panel .fic-bottom .fic-btn:disabled{cursor:default}
      .fic-bottom .primary{flex:1}
      .fic-bottom small{margin-top:6px}
      .fic-studio,.fic-review-person,.fic-formlabel{display:flex;flex-direction:column;gap:9px}
      .fic-studio{font-size:13px;overflow-wrap:anywhere}
      .fic-studio-title{font-size:15px}
      .fic-panel .fic-sheet{max-height:94%}
      .fic-panel .fic-sheet-body{min-height:0;scrollbar-width:thin}
      .fic-panel .fic-studio .fic-btn{height:auto;min-height:32px;justify-content:center}
      .fic-panel .fic-actions{flex-wrap:wrap}
      .fic-panel .fic-review-person{padding:10px 0;border-bottom:1px solid var(--fic-line)}
      .fic-panel .fic-checkrow{min-height:29px;cursor:pointer}
      .fic-checkrow input{width:16px;height:16px;accent-color:var(--fic-accent)}
      .fic-panel .fic-source-nav{padding:8px 10px 0;gap:3px}
      .fic-source-nav button:not(.fic-link){font:inherit;cursor:pointer;background:transparent;color:var(--fic-ink2);border:none;border-radius:6px;padding:5px 8px}
      .fic-source-nav button[aria-pressed=true]:not(.fic-link){background:var(--fic-wash);color:var(--fic-accent)}
      .fic-source-nav .fic-link{margin-left:auto}
      .fic-notice{box-shadow:0 3px 18px #0002;pointer-events:none}
      .fic-notice button{pointer-events:auto;min-width:24px}
      @container(max-width:310px){.fic-panel .fic-bottom,.fic-panel .fic-head{padding-inline:9px}.fic-panel .fic-bottom .fic-btn{padding:0 6px;font-size:12px}.fic-panel .fic-title{font-size:14px}}
    `;


    function Styles() {
      return h('style', { 'data-novel-fanfic': '' }, CORE_CSS + STUDIO_CSS);
    }


    // ── 图标（内联 SVG，颜色跟随 currentColor） ───────────────────────────────
    const ICONS = {
      overview: ['M3 4h7v7H3z', 'M14 4h7v4h-7z', 'M14 11h7v9h-7z', 'M3 14h7v6H3z'],
      settings: ['M9 3.6a2 2 0 0 1 3.8 0l.4 1.2 1.2-.3a2 2 0 0 1 2.3 2.3l-.3 1.2 1.2.4a2 2 0 0 1 0 3.8l-1.2.4.3 1.2a2 2 0 0 1-2.3 2.3l-1.2-.3-.4 1.2a2 2 0 0 1-3.8 0l-.4-1.2-1.2.3a2 2 0 0 1-2.3-2.3l.3-1.2-1.2-.4a2 2 0 0 1 0-3.8l1.2-.4-.3-1.2a2 2 0 0 1 2.3-2.3l1.2.3z', 'M12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2z'],
      book: ['M12 6C8 3 5 3 2 4v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-3-1-6-1-10 2v15M6 8l3 .8M6 12l3 .8'],
      pane: ['M3 4h18v16H3zM14 4v16'],
      plot: ['M3 5.5 10 3l7 2.5v12L10 20l-7-2.5z', 'M10 3v17'],
      source: ['M6 3h8l4 4v14H6z', 'M14 3v4h4', 'M8.5 12h7', 'M8.5 15.5h5'],
      user: ['M12 4.2a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2z', 'M4.8 20c.6-3.6 3.6-5.6 7.2-5.6s6.6 2 7.2 5.6'],
      faction: ['M12 3 4.5 6v6c0 4 3.1 6.9 7.5 9 4.4-2.1 7.5-5 7.5-9V6z'],
      link: ['M9.5 14.5 14.5 9.5', 'M7.2 16.8a3.5 3.5 0 0 1 0-5l2-2a3.5 3.5 0 0 1 5 0', 'M16.8 7.2a3.5 3.5 0 0 1 0 5l-2 2a3.5 3.5 0 0 1-5 0'],
      world: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M3 12h18', 'M12 3c2.6 2.6 4 5.6 4 9s-1.4 6.4-4 9c-2.6-2.6-4-5.6-4-9s1.4-6.4 4-9z'],
      conflict: ['M13 3 5 13h5l-1 8 8-10h-5z'],
      search: ['M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z', 'M16 16l4 4'],
      bell: ['M6.5 9.5a5.5 5.5 0 0 1 11 0c0 4 1.5 5.5 1.5 5.5H5s1.5-1.5 1.5-5.5z', 'M10 18.5a2 2 0 0 0 4 0'],
      refresh: ['M4.5 12a7.5 7.5 0 0 1 12.8-5.3L20 9', 'M20 4v5h-5', 'M19.5 12a7.5 7.5 0 0 1-12.8 5.3L4 15', 'M4 20v-5h5'],
      close: ['M6 6l12 12', 'M18 6 6 18'],
      chevron: ['M9 6l6 6-6 6'],
      pen: ['M4 20l4-1 10-10-3-3L5 16z', 'M14.5 6.5l3 3'],
      check: ['M5 12.5 9.5 17 19 7'],
      bookmark: ['M7 4h10v16l-5-3.5L7 20z'],
      clock: ['M12 4.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15z', 'M12 8v4.5l3 2'],
      flag: ['M6 3v18', 'M6 4.5h11l-2 4 2 4H6'],
      quote: ['M8 7H5v5h3c0 2-1 3-3 3.5', 'M17 7h-3v5h3c0 2-1 3-3 3.5'],
    };

    function Icon(props) {
      const paths = ICONS[props.name] || ICONS.overview;
      const size = props.size || 16;
      return h(
        'svg',
        {
          width: size,
          height: size,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: props.weight || 1.7,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
          style: Object.assign({ display: 'block', flexShrink: 0 }, props.style || {}),
        },
        paths.map((d, i) => h('path', { key: 'p' + i, d: d })),
      );
    }

    // ── 小部件 ────────────────────────────────────────────────────────────────
    function chip(text, tone, extra) {
      return h(
        'span',
        {
          style: Object.assign(
            {
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '1px 7px',
              borderRadius: 999,
              border: '1px solid ' + (tone || c.border2),
              color: tone || c.sub,
              fontSize: 10.5,
              lineHeight: '17px',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            },
            extra || {},
          ),
        },
        text,
      );
    }

    function statusChip(status) {
      const meta = STATUS[status] || STATUS.pending;
      return chip(meta.label, meta.tone);
    }

    function dot(tone, size) {
      return h('span', {
        style: { width: size || 6, height: size || 6, borderRadius: 99, background: tone || c.success, display: 'inline-block', flexShrink: 0 },
      });
    }

    function iconButton(props) {
      return h(
        'button',
        {
          type: 'button',
          title: props.title,
          'aria-label': props.title,
          'aria-busy': props.loading || undefined,
          onClick: props.onClick,
          disabled: props.disabled,
          style: {
            position: 'relative',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 30,
            height: 30,
            padding: 0,
            border: '1px solid transparent',
            borderRadius: 8,
            background: 'transparent',
            color: props.active ? c.brand : c.sub,
            cursor: 'pointer',
            fontFamily: 'inherit',
          },
        },
        h(Icon, { name: props.icon, size: props.size || 16 }),
        props.badge ? h(
          'span',
          {
            style: {
              position: 'absolute', top: 0, right: 0, minWidth: 13, height: 13, padding: '0 3px',
              borderRadius: 99, background: c.error, color: c.onBrand, fontSize: 9, lineHeight: '13px',
              textAlign: 'center', fontWeight: 600, boxSizing: 'border-box',
              boxShadow: '0 0 0 2px ' + c.base,
            },
          },
          props.badge > 99 ? '99+' : String(props.badge),
        ) : null,
      );
    }

    function button(props) {
      const variant = props.variant || 'ghost';
      const base = {
        appearance: 'none',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        border: '1px solid ' + (variant === 'primary' ? 'transparent' : c.border2),
        background: variant === 'primary' ? 'var(--fic-accent)' : variant === 'soft' ? c.layer2 : 'transparent',
        color: variant === 'primary' ? 'light-dark(white,#132924)' : props.tone || c.text,
        borderRadius: 8,
        padding: props.small ? '3px 9px' : '5px 11px',
        fontSize: props.small ? 11.5 : 12.5,
        lineHeight: '18px',
        fontWeight: variant === 'primary' ? 600 : 500,
        cursor: 'pointer',
        fontFamily: 'inherit',
        whiteSpace: 'nowrap',
      };
      return h(
        'button',
        { type: 'button', onClick: props.onClick, disabled: props.disabled, title: props.title, style: Object.assign(base, props.style || {}) },
        props.icon ? h(Icon, { name: props.icon, size: props.small ? 12 : 14 }) : null,
        props.children,
      );
    }

    // 档案卡片的色彩与图案：同一个名字永远得到同一套色相和纹理，不读图片、不联网。
    // 图案只用 CSS 渐变，浅色/深色主题都能落在当前卡片上。
    function artOf(text) {
      const value = String(text || '?');
      let a = 0;
      let b = 0;
      for (let i = 0; i < value.length; i += 1) {
        a = (a * 31 + value.charCodeAt(i)) % 997;
        b = (b * 17 + value.charCodeAt(i) * (i + 3)) % 991;
      }
      const hue = a % 360;
      return { hue, hue2: (hue + 28 + (b % 70)) % 360, pattern: b % 6 };
    }

    function patternLayers(pattern, alpha) {
      const line = 'rgba(255,255,255,' + alpha + ')';
      if (pattern === 0) return 'repeating-linear-gradient(135deg, ' + line + ' 0 2px, transparent 2px 8px)';
      if (pattern === 1) return 'radial-gradient(circle, ' + line + ' 1px, transparent 1.4px)';
      if (pattern === 2) return 'repeating-linear-gradient(0deg, ' + line + ' 0 1px, transparent 1px 7px), repeating-linear-gradient(90deg, ' + line + ' 0 1px, transparent 1px 7px)';
      if (pattern === 3) return 'repeating-radial-gradient(circle at 50% 115%, transparent 0 5px, ' + line + ' 5px 6px)';
      if (pattern === 4) return 'repeating-linear-gradient(45deg, ' + line + ' 0 1px, transparent 1px 9px), repeating-linear-gradient(-45deg, ' + line + ' 0 1px, transparent 1px 9px)';
      return 'radial-gradient(circle at 22% 18%, ' + line + ' 0 3px, transparent 3.5px), radial-gradient(circle at 78% 68%, ' + line + ' 0 2px, transparent 2.5px)';
    }

    function artStyle(text, size) {
      const { hue, hue2, pattern } = artOf(text);
      const layer = patternLayers(pattern, size >= 44 ? 0.20 : 0.24);
      const dot = pattern === 1 || pattern === 2;
      return {
        backgroundImage: layer + ', linear-gradient(135deg, hsl(' + hue + ' 56% 58%), hsl(' + hue2 + ' 58% 42%))',
        backgroundSize: dot ? '7px 7px, cover' : 'auto, auto',
        color: '#fff',
        textShadow: '0 1px 2px rgba(0,0,0,.45)',
      };
    }

    function artWash(text) {
      const { hue, hue2 } = artOf(text);
      return {
        backgroundImage: 'linear-gradient(135deg, hsla(' + hue + ', 62%, 56%, .16), hsla(' + hue2 + ', 60%, 46%, .05))',
        borderColor: 'hsla(' + hue + ', 55%, 50%, .26)',
      };
    }

    function artGradient(text) {
      const { hue, hue2 } = artOf(text);
      return 'linear-gradient(90deg, hsl(' + hue + ' 62% 56%), hsl(' + hue2 + ' 62% 44%))';
    }

    /**
     * 默认人物形象：本地内联 SVG 动漫头像，不联网、不落盘、不冒充官方图。
     * 同一个名字稳定得到同一张脸；用户换形象后由 confirmed 图覆盖。
     */
    function AnimeFace(props) {
      const { hue, hue2, pattern } = artOf(props.name);
      const skin = ['#f6d7c2', '#efc3a5', '#d9a27f'][pattern % 3];
      const hair = 'hsl(' + hue + ' 38% ' + (pattern % 2 ? 22 : 30) + '%)';
      const eye = 'hsl(' + hue2 + ' 68% 42%)';
      const style = pattern % 3;
      const back = style === 0
        ? 'M24 51 Q20 19 50 15 Q80 19 76 51 L72 40 Q66 27 50 27 Q34 27 28 40 Z'
        : style === 1
          ? 'M22 55 Q18 16 50 13 Q82 16 78 55 L78 80 Q71 72 69 47 Q64 27 50 27 Q36 27 31 47 Q29 72 22 80 Z'
          : 'M24 52 Q20 18 50 15 Q80 18 76 52 L74 65 Q68 43 63 35 Q57 29 50 29 Q43 29 37 35 Q32 43 26 65 Z';
      const fringe = style === 0
        ? 'M28 39 Q34 22 50 22 Q66 22 72 39 Q63 33 56 35 Q50 26 44 35 Q37 33 28 39 Z'
        : style === 1
          ? 'M27 40 Q32 21 50 21 Q68 21 73 40 Q64 32 57 36 Q53 27 46 34 Q38 31 27 40 Z'
          : 'M27 38 Q35 20 50 20 Q65 20 73 38 Q62 31 54 34 Q50 24 45 33 Q36 31 27 38 Z';
      return h('svg', {
        viewBox: '0 0 100 100', width: '100%', height: '100%', preserveAspectRatio: 'xMidYMid slice',
        style: { display: 'block', width: '100%', height: '100%' }, 'aria-hidden': 'true',
      },
        h('rect', { width: 100, height: 100, fill: 'hsl(' + hue + ' 38% 88%)' }),
        h('circle', { cx: 50, cy: 52, r: 45, fill: 'hsl(' + hue2 + ' 45% 78%)', opacity: 0.45 }),
        h('path', { d: 'M10 100 Q18 76 39 71 L61 71 Q82 76 90 100 Z', fill: 'hsl(' + hue2 + ' 32% 42%)' }),
        h('rect', { x: 44, y: 62, width: 12, height: 12, rx: 4, fill: skin }),
        h('path', { d: back, fill: hair }),
        h('circle', { cx: 27, cy: 48, r: 4, fill: skin }),
        h('circle', { cx: 73, cy: 48, r: 4, fill: skin }),
        h('ellipse', { cx: 50, cy: 47, rx: 22, ry: 25, fill: skin }),
        h('path', { d: fringe, fill: hair }),
        h('path', { d: 'M35 42 Q39 40 43 42', stroke: hair, strokeWidth: 1.4, fill: 'none', opacity: 0.7, strokeLinecap: 'round' }),
        h('path', { d: 'M57 42 Q61 40 65 42', stroke: hair, strokeWidth: 1.4, fill: 'none', opacity: 0.7, strokeLinecap: 'round' }),
        h('ellipse', { cx: 39, cy: 50, rx: 5.2, ry: 6.4, fill: '#fff' }),
        h('ellipse', { cx: 61, cy: 50, rx: 5.2, ry: 6.4, fill: '#fff' }),
        h('circle', { cx: 39, cy: 50.5, r: 3.1, fill: eye }),
        h('circle', { cx: 61, cy: 50.5, r: 3.1, fill: eye }),
        h('circle', { cx: 39, cy: 50.5, r: 1.5, fill: '#231f2b' }),
        h('circle', { cx: 61, cy: 50.5, r: 1.5, fill: '#231f2b' }),
        h('circle', { cx: 40.2, cy: 49.2, r: 1.1, fill: '#fff' }),
        h('circle', { cx: 62.2, cy: 49.2, r: 1.1, fill: '#fff' }),
        h('path', { d: 'M48.5 57 Q50 58.2 51.5 57', stroke: '#b77965', strokeWidth: 1.1, fill: 'none', strokeLinecap: 'round' }),
        h('path', { d: 'M46 63 Q50 65.5 54 63', stroke: '#a85757', strokeWidth: 1.3, fill: 'none', strokeLinecap: 'round' }),
        h('ellipse', { cx: 31, cy: 59, rx: 4, ry: 2, fill: '#e88f8f', opacity: 0.32 }),
        h('ellipse', { cx: 69, cy: 59, rx: 4, ry: 2, fill: '#e88f8f', opacity: 0.32 }),
        style === 1 ? h('path', { d: 'M75 26 l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z', fill: 'hsl(' + hue2 + ' 70% 66%)' }) : null,
      );
    }

    function avatar(name, size, role) {
      const text = String(name || '?');
      const art = artStyle(text, size);
      return h(
        'div',
        {
          style: {
            width: size,
            height: size,
            borderRadius: size > 44 ? 14 : size > 26 ? 10 : 7,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            overflow: 'hidden',
            color: art.color,
            textShadow: art.textShadow,
            fontSize: size > 44 ? 24 : size > 26 ? 15 : 10.5,
            fontWeight: 700,
            backgroundImage: art.backgroundImage,
            backgroundSize: art.backgroundSize,
            border: '1px solid rgba(255,255,255,.24)',
            boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.06)',
          },
          title: role ? role + ' · ' + text : text,
        },
        h(AnimeFace, { name: text }),
      );
    }

    /**
     * 人物形象头像（0.4.0）：已确认的图由 getAvatar 懒加载成 Blob URL；
     * 未确认/加载失败回退到现有字母色块。不在首屏请求全部 60 人：
     * 有 IntersectionObserver 时卡片进入视口才取。
     */
    function CharacterAvatar(props) {
      const name = String(props.name || '?');
      const size = Number(props.size) || 36;
      const role = props.role || '';
      const info = props.avatarInfo || null;
      const face = props.face;
      const project = props.project;
      const [src, setSrc] = React.useState(null);
      const [failed, setFailed] = React.useState(false);
      const nodeRef = React.useRef(null);
      const hash = info && info.status === 'confirmed' ? String(info.hash || '') : '';

      React.useEffect(function () {
        let alive = true;
        let url = null;
        let observer = null;
        setSrc(null);
        setFailed(false);
        if (!hash || !face || typeof face.getAvatar !== 'function' || !props.characterId) return function () {};
        const load = function () {
          Promise.resolve(face.getAvatar(props.characterId, project || undefined))
            .then(function (result) {
              if (!alive || !result || !result.ok || !result.base64) {
                if (alive) setFailed(true);
                return;
              }
              const binary = atob(result.base64);
              const bytes = new Uint8Array(binary.length);
              for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
              url = URL.createObjectURL(new Blob([bytes], { type: result.mime || 'image/webp' }));
              if (alive) setSrc(url);
            })
            .catch(function () { if (alive) setFailed(true); });
        };
        if (typeof IntersectionObserver === 'function' && nodeRef.current) {
          observer = new IntersectionObserver(function (entries) {
            if (entries.some(function (entry) { return entry.isIntersecting; })) {
              observer.disconnect();
              observer = null;
              load();
            }
          }, { rootMargin: '120px' });
          observer.observe(nodeRef.current);
        } else {
          load();
        }
        return function () {
          alive = false;
          if (observer) observer.disconnect();
          if (url) URL.revokeObjectURL(url);
        };
      }, [hash, face, project, props.characterId]);

      const art = artStyle(name, size);
      const showImage = src && !failed;
      const dot = info && info.status === 'confirmed' ? c.success : info && info.status === 'candidate' ? c.warn : c.faint;
      return h(
        'div',
        {
          ref: nodeRef,
          style: {
            width: size,
            height: size,
            borderRadius: size > 44 ? 14 : size > 26 ? 10 : 7,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            position: 'relative',
            overflow: 'hidden',
            color: art.color,
            textShadow: art.textShadow,
            fontSize: size > 44 ? 24 : size > 26 ? 15 : 10.5,
            fontWeight: 700,
            backgroundImage: showImage ? 'none' : art.backgroundImage,
            backgroundSize: art.backgroundSize,
            border: '1px solid rgba(255,255,255,.24)',
            boxShadow: 'inset 0 0 0 1px rgba(0,0,0,.06)',
          },
          title: role ? role + ' · ' + name : name,
        },
        showImage
          ? h('img', {
              src: src,
              alt: name + ' 的形象',
              onError: function () { setFailed(true); },
              style: { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
            })
          : h(AnimeFace, { name: name }),
        props.showDot
          ? h('span', {
              style: {
                position: 'absolute', right: 2, bottom: 2, width: 8, height: 8, borderRadius: '50%',
                background: dot, border: '1.5px solid ' + c.base,
              },
            })
          : null,
      );
    }

    function bar(value, total, tone) {
      const ratio = total > 0 ? Math.max(0, Math.min(1, value / total)) : 0;
      return h(
        'div',
        { style: { height: 5, borderRadius: 99, background: c.layer3, overflow: 'hidden', flex: 1, minWidth: 40 } },
        h('div', { style: { width: Math.round(ratio * 100) + '%', height: '100%', borderRadius: 99, background: tone || c.brand } }),
      );
    }

    function sectionLabel(text, extra) {
      return h(
        'div',
        { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, margin: '14px 0 6px' } },
        h('div', { style: { color: c.faint, fontSize: 11, letterSpacing: '0.06em' } }, text),
        extra || null,
      );
    }

    function card(props) {
      const interactive = typeof props.onClick === 'function';
      return h(
        interactive ? 'button' : 'div',
        {
          type: interactive ? 'button' : undefined,
          onClick: props.onClick,
          style: Object.assign(
            {
              display: 'block',
              width: '100%',
              textAlign: 'left',
              boxSizing: 'border-box',
              background: c.card,
              border: '1px solid ' + c.border,
              borderRadius: 12,
              padding: props.padding || '10px 11px',
              color: c.text,
              fontFamily: 'inherit',
              cursor: interactive ? 'pointer' : 'default',
              appearance: 'none',
            },
            props.style || {},
          ),
        },
        props.children,
      );
    }

    function emptyState(title, hint, action) {
      return h(
        'div',
        { style: { padding: '26px 14px', textAlign: 'center', color: c.faint } },
        h('div', { style: { fontSize: 12.5, color: c.sub, marginBottom: 4 } }, title),
        h('div', { style: { fontSize: 11.5, lineHeight: 1.7 } }, hint),
        action ? h('div', { style: { marginTop: 10, display: 'flex', justifyContent: 'center' } }, action) : null,
      );
    }

    function field(label, value) {
      if (value === null || value === undefined || value === '') return null;
      return h(
        'div',
        { style: { display: 'flex', gap: 8, alignItems: 'baseline', padding: '3px 0', fontSize: 12 } },
        h('span', { style: { color: c.faint, minWidth: 34, flexShrink: 0 } }, label),
        h('span', { style: { color: c.text, lineHeight: 1.6, wordBreak: 'break-word' } }, value),
      );
    }

    function evidenceRow(ev, onOpen) {
      return h(
        'button',
        {
          type: 'button',
          onClick: onOpen,
          style: {
            display: 'block', width: '100%', textAlign: 'left', appearance: 'none',
            background: 'transparent', border: 'none', borderLeft: '2px solid ' + c.border2,
            padding: '3px 0 3px 8px', margin: '3px 0', color: c.sub, fontSize: 11.5,
            lineHeight: 1.65, fontFamily: 'inherit', cursor: 'pointer',
          },
        },
        '「' + ev.quote + '」',
        h('div', { style: { color: c.faint, fontSize: 10.5, marginTop: 1 } }, (ev.chapter || '') + (ev.offset !== null && ev.offset !== undefined ? ' · @' + ev.offset : '')),
      );
    }

    // ── 抽屉（底部升起的详情层） ───────────────────────────────────────────────
    function Sheet(props) {
      const box = React.useRef(null);
      React.useLayoutEffect(function () {
        const opener = document.activeElement;
        const dialog = box.current;
        dialog.querySelector('button[title^="关闭"]')?.focus();
        return () => { if (opener?.isConnected) opener.focus?.({ preventScroll: true }); };
      }, []);
      const cycle = function (event) {
        if (event.key !== 'Tab') return;
        const items = Array.from(box.current.querySelectorAll('button,select,input,textarea,a[href],[tabindex]'))
          .filter(node => node.tabIndex >= 0 && !node.disabled && node.getClientRects().length);
        const first = items[0], last = items[items.length - 1];
        if (!first) return;
        if ((event.shiftKey && document.activeElement === first) || (!event.shiftKey && document.activeElement === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      };
      return h(
        'div',
        {
          className: 'fic-sheet-mask',
          onClick: props.onClose,
        },
        h(
          'div',
          {
            className: 'fic-sheet', ref: box, onKeyDown: cycle,
            role: 'dialog', 'aria-label': typeof props.title === 'string' ? props.title : props.label || '同人工作室详情',
            'aria-modal': 'true',
            onClick: function (event) { event.stopPropagation(); },
          },
          h(
            'div',
            { style: { padding: '10px 14px 8px', borderBottom: '1px solid ' + c.border, display: 'flex', alignItems: 'center', gap: 8, flex: 'none' } },
            h('div', { style: { flex: 1, minWidth: 0 } }, props.title),
            props.actions || null,
            h('button', {
              type: 'button', onClick: props.onClose, title: '关闭（Esc）',
              style: {
                appearance: 'none', border: 'none', background: 'transparent', color: c.faint,
                width: 28, height: 28, borderRadius: 7, cursor: 'pointer', display: 'flex',
                alignItems: 'center', justifyContent: 'center', padding: 0,
              },
            }, h(Icon, { name: 'close', size: 15 })),
          ),
          h(
            'div',
            { className: 'fic-sheet-body', style: { fontSize: 12.5, lineHeight: 1.7, padding: '10px 14px 14px' } },
            props.children,
          ),
        ),
      );
    }

    function tabs(items, active, onChange, compact) {
      return h(
        'div',
        { style: { display: 'flex', gap: 2, padding: compact ? '0' : '0 2px' } },
        items.map((item) =>
          h(
            'button',
            {
              key: item.key,
              type: 'button',
              onClick: function () { onChange(item.key); },
              style: {
                appearance: 'none', border: 'none', background: 'transparent', fontFamily: 'inherit',
                padding: compact ? '4px 8px' : '4px 10px', borderRadius: 7, cursor: 'pointer',
                fontSize: 11.5, lineHeight: '18px',
                color: active === item.key ? c.brand : c.sub,
                fontWeight: active === item.key ? 600 : 400,
                background: active === item.key ? c.layer2 : 'transparent',
              },
            },
            item.label + (item.count !== undefined ? ' ' + item.count : ''),
          ),
        ),
      );
    }

    function readFileAsDataUrl(file) {
      return new Promise(function (resolve, reject) {
        const reader = new FileReader();
        reader.onload = function () { resolve(String(reader.result || '')); };
        reader.onerror = function () { reject(new Error('读取文件失败')); };
        reader.readAsDataURL(file);
      });
    }

    function squareImageDataUrl(dataUrl) {
      return new Promise(function (resolve, reject) {
        const image = new Image();
        image.onload = function () {
          try {
            const side = Math.min(image.width, image.height);
            const canvas = document.createElement('canvas');
            canvas.width = 256;
            canvas.height = 256;
            canvas.getContext('2d').drawImage(
              image,
              (image.width - side) / 2,
              (image.height - side) / 2,
              side,
              side,
              0,
              0,
              256,
              256,
            );
            resolve(canvas.toDataURL('image/webp', 0.86));
          } catch (error) {
            reject(error);
          }
        };
        image.onerror = function () { reject(new Error('图片无法解码')); };
        image.src = dataUrl;
      });
    }

    /**
     * 人物形象 sheet（0.4.0 首版）：网页搜图（内嵌 Bing/百度）+ 上传 + 删除。
     * 官方匹配先通过 fic_avatar 工具/remote；UI 后续补作品/角色选择器。
     */
    function AvatarSheet(props) {
      const ch = props.character;
      const face = props.face;
      const project = props.project;
      const [tab, setTab] = React.useState('web');
      const [query, setQuery] = React.useState((ch.name || '') + ' 动画 形象');
      const [engine, setEngine] = React.useState('baidu');
      const [results, setResults] = React.useState([]);
      const [selected, setSelected] = React.useState(null);
      const [officialQuery, setOfficialQuery] = React.useState((props.projectTitle || ch.name || '') + ' ' + ch.name);
      const [works, setWorks] = React.useState([]);
      const [chosenWork, setChosenWork] = React.useState(null);
      const [officialCharacters, setOfficialCharacters] = React.useState([]);
      const [officialMatches, setOfficialMatches] = React.useState([]);
      const [selectedOfficial, setSelectedOfficial] = React.useState(null);
      const [busy, setBusy] = React.useState('');
      const [message, setMessage] = React.useState('');
      const [error, setError] = React.useState('');
      const fileRef = React.useRef(null);

      const run = async function (label, fn) {
        setBusy(label);
        setError('');
        try {
          const value = await fn();
          return value;
        } catch (err) {
          setError(String((err && err.message) || err));
          return null;
        } finally {
          setBusy('');
        }
      };

      const search = function () {
        return run('搜索', async function () {
          const result = await face.avatar({ action: 'web_search', query: query, engine: engine }, project);
          setResults(Array.isArray(result.images) ? result.images : []);
          setSelected(null);
          if (!result.ok) setError(result.error || '没有找到结果');
          return result;
        });
      };

      const searchOfficial = function () {
        return run('官方搜索', async function () {
          const result = await face.avatar({ action: 'search_works', query: officialQuery }, project);
          setWorks(Array.isArray(result.works) ? result.works : []);
          setChosenWork(null);
          setOfficialCharacters([]);
          setOfficialMatches([]);
          setSelectedOfficial(null);
          if (!result.ok) setError('官方来源没有找到作品；可换关键词或切网页搜图。');
          return result;
        });
      };

      const pickWork = function (work) {
        return run('读角色', async function () {
          const listed = await face.avatar({
            action: 'list_characters', source: work.source, sourceId: work.sourceId,
          }, project);
          const characters = Array.isArray(listed.characters) ? listed.characters : [];
          const matched = await face.avatar({
            action: 'match', source: work.source, sourceId: work.sourceId, characters: characters,
          }, project);
          const mine = (matched.matches || []).find(function (row) { return row.characterId === ch.id; });
          setChosenWork(work);
          setOfficialCharacters(characters);
          setOfficialMatches(mine && mine.candidates ? mine.candidates : []);
          setSelectedOfficial(null);
          return true;
        });
      };

      const useOfficial = function () {
        if (!selectedOfficial) return;
        return run('保存', async function () {
          const fetched = await face.avatar({
            action: 'fetch_image',
            url: selectedOfficial.imageUrl || selectedOfficial.thumbUrl,
          }, project);
          if (!fetched || !fetched.ok) throw new Error(fetched?.error || '图片下载失败');
          const square = await squareImageDataUrl('data:' + (fetched.mime || 'image/webp') + ';base64,' + fetched.base64);
          await face.avatar({
            action: 'set',
            characterId: ch.id,
            name: ch.name,
            dataBase64: square,
            source: {
              kind: selectedOfficial.source || 'bangumi',
              workSourceId: chosenWork ? chosenWork.sourceId : '',
              characterSourceId: selectedOfficial.sourceId || '',
              pageUrl: selectedOfficial.pageUrl || '',
              imageUrl: selectedOfficial.imageUrl || '',
              credit: (chosenWork ? chosenWork.title : '') + ' · ' + (selectedOfficial.name || ''),
            },
            confirm: true,
          }, project);
          setMessage('已保存到本地；只作创作参考。');
          if (props.onChanged) await props.onChanged();
          return true;
        });
      };

      const useSelected = function () {
        if (!selected) return;
        return run('保存', async function () {
          const fetched = await face.avatar({
            action: 'fetch_image',
            url: selected.thumbUrl || selected.imageUrl,
          }, project);
          if (!fetched || !fetched.ok) throw new Error(fetched?.error || '图片下载失败');
          const square = await squareImageDataUrl('data:' + (fetched.mime || 'image/webp') + ';base64,' + fetched.base64);
          await face.avatar({
            action: 'set',
            characterId: ch.id,
            name: ch.name,
            dataBase64: square,
            source: {
              kind: selected.source || 'web-image',
              pageUrl: selected.pageUrl || '',
              imageUrl: selected.imageUrl || '',
              query: query,
              credit: selected.title || selected.source || '网页搜图',
            },
            confirm: true,
          }, project);
          setMessage('已保存到本地；只作创作参考。');
          if (props.onChanged) await props.onChanged();
          return true;
        });
      };

      const upload = function (file) {
        if (!file) return;
        return run('上传', async function () {
          const raw = await readFileAsDataUrl(file);
          const square = await squareImageDataUrl(raw);
          await face.avatar({
            action: 'set',
            characterId: ch.id,
            name: ch.name,
            dataBase64: square,
            source: { kind: 'upload', credit: '作者上传' },
            confirm: true,
          }, project);
          setMessage('已保存到本地；只作创作参考。');
          if (props.onChanged) await props.onChanged();
          return true;
        });
      };

      const remove = function () {
        if (!window.confirm('删除本地形象？不会删除人物资料。')) return;
        return run('删除', async function () {
          await face.avatar({ action: 'remove', characterId: ch.id, confirm: true }, project);
          setMessage('已删除本地形象。');
          if (props.onChanged) await props.onChanged();
          return true;
        });
      };

      const tabButton = function (key, label) {
        return h('button', {
          type: 'button',
          onClick: function () { setTab(key); },
          style: {
            flex: 1, appearance: 'none', border: 'none', borderRadius: 7, padding: '5px 0',
            background: tab === key ? c.layer : 'transparent', color: tab === key ? c.text : c.sub,
            fontFamily: 'inherit', fontSize: 11.5, fontWeight: tab === key ? 600 : 400, cursor: 'pointer',
          },
        }, label);
      };

      return h(
        Sheet,
        { title: h('div', null,
          h('div', { style: { color: c.text, fontSize: 14, fontWeight: 600 } }, '形象 · ' + ch.name),
          h('div', { style: { color: c.faint, fontSize: 10, marginTop: 2 } }, '只作本地创作参考；确认后显示在人物卡')),
          onClose: props.onClose },
        h('div', { style: { display: 'flex', gap: 10, alignItems: 'center' } },
          h(CharacterAvatar, {
            name: ch.name, size: 64, role: ch.role, characterId: ch.id,
            avatarInfo: ch.avatar, face: face, project: project, showDot: true,
          }),
          h('div', { style: { minWidth: 0, flex: 1 } },
            h('div', { style: { fontSize: 12.5, fontWeight: 600 } }, ch.name),
            h('div', { style: { color: c.faint, fontSize: 10, marginTop: 3, lineHeight: 1.5 } },
              ch.avatar && ch.avatar.status === 'confirmed'
                ? '已确认 · ' + (ch.avatar.sourceKind || 'upload')
                : '还没有确认形象；字母回退可用。'),
            h('div', { style: { display: 'flex', gap: 6, marginTop: 6 } },
              h('button', { type: 'button', className: 'fic-link', onClick: function () { if (fileRef.current) fileRef.current.click(); } }, '上传图片'),
              ch.avatar && ch.avatar.status === 'confirmed'
                ? h('button', { type: 'button', className: 'fic-link', onClick: remove, style: { color: c.error } }, '删除本地形象')
                : null,
            ),
          ),
        ),
        h('input', {
          ref: fileRef, type: 'file', accept: 'image/png,image/jpeg,image/webp',
          style: { display: 'none' },
          onChange: function (event) { upload(event.target.files && event.target.files[0]); event.target.value = ''; },
        }),
        h('div', { style: { display: 'flex', gap: 2, background: c.layer2, borderRadius: 9, padding: 3, marginTop: 12 } },
          tabButton('web', '网页搜图'),
          tabButton('official', '官方匹配'),
          tabButton('upload', '上传'),
        ),
        tab === 'web' ? h('div', null,
          h('div', { style: { display: 'flex', gap: 6, marginTop: 10 } },
            h('input', {
              type: 'text', value: query,
              onChange: function (event) { setQuery(event.target.value); },
              style: {
                flex: 1, minWidth: 0, border: '1px solid ' + c.border, background: c.layer2, color: c.text,
                borderRadius: 7, padding: '6px 8px', fontSize: 11.5, fontFamily: 'inherit', outline: 'none',
              },
            }),
            h('select', {
              value: engine, onChange: function (event) { setEngine(event.target.value); },
              style: { border: '1px solid ' + c.border, background: c.layer2, color: c.sub, borderRadius: 7, padding: '0 5px', fontSize: 11, fontFamily: 'inherit' },
            }, h('option', { value: 'baidu' }, '百度'), h('option', { value: 'bing' }, 'Bing')),
            h('button', {
              type: 'button', disabled: !!busy, onClick: search,
              style: { border: 'none', background: c.brand, color: c.onBrand, borderRadius: 7, padding: '0 10px', fontSize: 11.5, fontWeight: 600, cursor: 'pointer' },
            }, busy === '搜索' ? '搜索…' : '搜'),
          ),
          results.length
            ? h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 7, marginTop: 9 } },
                results.map(function (row, index) {
                  const on = selected && selected.imageUrl === row.imageUrl;
                  return h('button', {
                    key: 'img' + index, type: 'button',
                    onClick: function () { setSelected(row); },
                    style: {
                      appearance: 'none', border: '1px solid ' + (on ? c.brand : c.border),
                      boxShadow: on ? '0 0 0 2px ' + c.layer2 : 'none', background: c.layer2, borderRadius: 8,
                      padding: 3, cursor: 'pointer', overflow: 'hidden', textAlign: 'left', fontFamily: 'inherit',
                    },
                  },
                    h('img', {
                      src: row.thumbUrl || row.imageUrl, alt: row.title || ch.name,
                      style: { width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', borderRadius: 5, display: 'block' },
                    }),
                    h('div', { style: { color: c.faint, fontSize: 8.5, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
                      (row.source || 'web') + (row.title ? ' · ' + row.title : '')),
                  );
                }))
            : h('div', { style: { color: c.faint, fontSize: 11, lineHeight: 1.6, marginTop: 10 } },
                '内嵌解析百度 / Bing 结果，不装插件；点「搜」才开始请求。Bing 缩略图不可达时切百度或上传。'),
          h('div', { style: { display: 'flex', gap: 6, marginTop: 10 } },
            h('button', {
              type: 'button', disabled: !selected || !!busy, onClick: useSelected,
              style: { flex: 1, border: 'none', background: selected ? c.brand : c.layer2, color: selected ? c.onBrand : c.faint, borderRadius: 7, padding: '7px 0', fontSize: 11.5, fontWeight: 600 },
            }, busy === '保存' ? '保存…' : '使用这张'),
            h('button', {
              type: 'button', onClick: function () { window.open('https://www.bing.com/images/search?q=' + encodeURIComponent(query), '_blank', 'noopener'); },
              style: { border: '1px solid ' + c.border, background: c.transparent || 'transparent', color: c.sub, borderRadius: 7, padding: '0 9px', fontSize: 10.5 },
            }, '浏览器打开'),
          ),
        ) : tab === 'official' ? h('div', null,
          h('div', { style: { display: 'flex', gap: 6, marginTop: 10 } },
            h('input', {
              type: 'text', value: officialQuery,
              onChange: function (event) { setOfficialQuery(event.target.value); },
              style: {
                flex: 1, minWidth: 0, border: '1px solid ' + c.border, background: c.layer2, color: c.text,
                borderRadius: 7, padding: '6px 8px', fontSize: 11.5, fontFamily: 'inherit', outline: 'none',
              },
            }),
            h('button', {
              type: 'button', disabled: !!busy, onClick: searchOfficial,
              style: { border: 'none', background: c.brand, color: c.onBrand, borderRadius: 7, padding: '0 10px', fontSize: 11.5, fontWeight: 600, cursor: 'pointer' },
            }, busy === '官方搜索' ? '查…' : '查'),
          ),
          !works.length && !chosenWork
            ? h('div', { style: { color: c.faint, fontSize: 11, lineHeight: 1.6, marginTop: 10 } },
                'Bangumi / AniList / Kitsu 三源查作品；选作品后按角色名/别名匹配。')
            : null,
          works.length && !chosenWork
            ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 5, marginTop: 8 } },
                works.slice(0, 6).map(function (work, index) {
                  return h('button', {
                    key: 'work' + index, type: 'button', onClick: function () { pickWork(work); },
                    style: {
                      display: 'flex', gap: 7, alignItems: 'center', width: '100%', textAlign: 'left',
                      border: '1px solid ' + c.border, background: c.layer2, color: c.text,
                      borderRadius: 8, padding: '6px 7px', cursor: 'pointer', fontFamily: 'inherit',
                    },
                  },
                    work.coverUrl
                      ? h('img', { src: work.coverUrl, alt: '', style: { width: 24, height: 32, objectFit: 'cover', borderRadius: 4, flexShrink: 0 } })
                      : h('span', { style: { width: 24, height: 32, borderRadius: 4, background: c.layer3, flexShrink: 0 } }),
                    h('span', { style: { minWidth: 0, flex: 1 } },
                      h('span', { style: { display: 'block', fontSize: 11.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, work.title),
                      h('span', { style: { display: 'block', color: c.faint, fontSize: 9, marginTop: 1 } },
                        work.source + ' · ' + (work.type || '') + (work.year ? ' · ' + work.year : '')),
                    ),
                    h('span', { style: { color: c.faint, fontSize: 11 } }, '›'),
                  );
                }))
            : null,
          chosenWork
            ? h('div', { style: { marginTop: 9 } },
                h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, color: c.faint, fontSize: 10 } },
                  h('span', { style: { minWidth: 0, flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
                    '已选：' + chosenWork.title + ' · ' + chosenWork.source),
                  h('button', {
                    type: 'button', className: 'fic-link',
                    onClick: function () { setChosenWork(null); setOfficialMatches([]); setOfficialCharacters([]); setSelectedOfficial(null); },
                  }, '换作品'),
                ),
                (officialMatches.length ? officialMatches : officialCharacters).length
                  ? h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 7, marginTop: 8 } },
                      (officialMatches.length ? officialMatches : officialCharacters).slice(0, 9).map(function (candidate, index) {
                        const on = selectedOfficial && selectedOfficial.sourceId === candidate.sourceId && selectedOfficial.imageUrl === candidate.imageUrl;
                        return h('button', {
                          key: 'official' + index, type: 'button', onClick: function () { setSelectedOfficial(candidate); },
                          style: {
                            appearance: 'none', border: '1px solid ' + (on ? c.brand : c.border),
                            boxShadow: on ? '0 0 0 2px ' + c.layer2 : 'none', background: c.layer2,
                            borderRadius: 8, padding: 3, cursor: 'pointer', textAlign: 'left', fontFamily: 'inherit',
                          },
                        },
                          h('img', {
                            src: candidate.thumbUrl || candidate.imageUrl, alt: candidate.name || ch.name,
                            style: { width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', borderRadius: 5, display: 'block' },
                          }),
                          h('div', { style: { fontSize: 9.5, fontWeight: 600, marginTop: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, candidate.name),
                          h('div', { style: { color: c.faint, fontSize: 8.5, marginTop: 1 } },
                            candidate.confidence ? candidate.confidence + ' · ' + candidate.source : (candidate.source || chosenWork.source)),
                        );
                      }))
                  : h('div', { style: { color: c.faint, fontSize: 10.5, lineHeight: 1.6, marginTop: 8 } },
                      '没有匹配到同名角色；可换作品，或切网页搜图/上传。'),
                h('button', {
                  type: 'button', disabled: !selectedOfficial || !!busy, onClick: useOfficial,
                  style: { width: '100%', marginTop: 8, border: 'none', background: selectedOfficial ? c.brand : c.layer2, color: selectedOfficial ? c.onBrand : c.faint, borderRadius: 7, padding: '7px 0', fontSize: 11.5, fontWeight: 600 },
                }, busy === '保存' ? '保存…' : '使用这张'),
              )
            : null,
        ) : h('div', { style: { marginTop: 10 } },
          h('div', { style: { color: c.faint, fontSize: 10.5, lineHeight: 1.6 } },
            '选一张你有权使用的图；居中裁成 256×256 WebP。只存本地，不改 canon。'),
          h('button', {
            type: 'button', onClick: function () { if (fileRef.current) fileRef.current.click(); },
            style: { width: '100%', border: '1px dashed ' + c.border2, background: c.layer2, color: c.text, borderRadius: 8, padding: '18px 0', fontSize: 11.5, cursor: 'pointer', marginTop: 8 },
          }, '选择本地图片'),
        ),
        message ? h('div', { style: { color: c.success, fontSize: 10.5, marginTop: 8 } }, message) : null,
        error ? h('div', { style: { color: c.error, fontSize: 10.5, marginTop: 8, lineHeight: 1.5 } }, error) : null,
        h('div', { style: { color: c.faint, fontSize: 9, lineHeight: 1.5, marginTop: 8 } },
          '来源图版权归各站/原作者；仅本地参考，公开使用请自行取得授权。'),
      );
    }

    // 批量配图：一次作品搜索 → 全角色匹配 → 逐项确认。默认不勾选，避免静默全用。
    function BatchAvatarSheet(props) {
      const face = props.face;
      const project = props.project;
      const characters = Array.isArray(props.characters) ? props.characters : [];
      const [query, setQuery] = React.useState(props.projectTitle || '');
      const [works, setWorks] = React.useState([]);
      const [chosenWork, setChosenWork] = React.useState(null);
      const [suggestions, setSuggestions] = React.useState([]);
      const [checked, setChecked] = React.useState({});
      const [busy, setBusy] = React.useState('');
      const [message, setMessage] = React.useState('');
      const [error, setError] = React.useState('');

      const run = async function (label, fn) {
        setBusy(label);
        setError('');
        try { return await fn(); }
        catch (err) { setError(String((err && err.message) || err)); return null; }
        finally { setBusy(''); }
      };

      const search = function () {
        return run('查作品', async function () {
          const result = await face.avatar({ action: 'search_works', query: query }, project);
          setWorks(Array.isArray(result.works) ? result.works : []);
          setChosenWork(null);
          setSuggestions([]);
          setChecked({});
          if (!result.ok) setError('没有找到作品；换关键词再试。');
          return result;
        });
      };

      const pickWork = function (work) {
        return run('匹配', async function () {
          const listed = await face.avatar({ action: 'list_characters', source: work.source, sourceId: work.sourceId }, project);
          const sourceCharacters = Array.isArray(listed.characters) ? listed.characters : [];
          const matched = await face.avatar({
            action: 'match', source: work.source, sourceId: work.sourceId, characters: sourceCharacters,
          }, project);
          const byId = new Map(characters.map(function (ch) { return [ch.id, ch]; }));
          const rows = [];
          for (const row of matched.matches || []) {
            const character = byId.get(row.characterId);
            const candidate = (row.candidates || []).find(function (c) { return c.confidence === 'high'; })
              || (row.candidates || []).find(function (c) { return c.confidence === 'medium'; })
              || (row.candidates || [])[0];
            if (character && candidate) rows.push({ character: character, candidate: candidate });
          }
          setChosenWork(work);
          setSuggestions(rows);
          setChecked({});
          if (!rows.length) setError('没有匹配到可用的 high/medium 候选；可到单人物页手动选。');
          return true;
        });
      };

      const selectHigh = function () {
        const next = {};
        suggestions.forEach(function (row) {
          if (row.candidate.confidence === 'high') next[row.character.id] = true;
        });
        setChecked(next);
      };

      const confirmSelected = function () {
        const selected = suggestions.filter(function (row) { return checked[row.character.id]; });
        if (!selected.length) { setError('先勾选要确认的人物。'); return; }
        return run('批量保存', async function () {
          let done = 0;
          const failures = [];
          for (let i = 0; i < selected.length; i++) {
            const row = selected[i];
            setBusy('保存 ' + (i + 1) + '/' + selected.length);
            try {
              const fetched = await face.avatar({ action: 'fetch_image', url: row.candidate.imageUrl || row.candidate.thumbUrl }, project);
              if (!fetched || !fetched.ok) throw new Error(fetched?.error || '取图失败');
              const square = await squareImageDataUrl('data:' + (fetched.mime || 'image/webp') + ';base64,' + fetched.base64);
              await face.avatar({
                action: 'set',
                characterId: row.character.id,
                name: row.character.name,
                dataBase64: square,
                source: {
                  kind: row.candidate.source || chosenWork.source,
                  workSourceId: chosenWork.sourceId,
                  characterSourceId: row.candidate.sourceId,
                  pageUrl: row.candidate.pageUrl || '',
                  imageUrl: row.candidate.imageUrl || '',
                  credit: chosenWork.title + ' · ' + row.candidate.name,
                },
                confirm: true,
              }, project);
              done += 1;
            } catch (err) {
              failures.push(row.character.name + '：' + String((err && err.message) || err));
            }
          }
          setMessage('批量完成：成功 ' + done + '，失败 ' + failures.length + (failures.length ? '；' + failures.slice(0, 3).join('；') : ''));
          if (props.onChanged) await props.onChanged();
          return true;
        });
      };

      return h(Sheet, { title: '批量配图', onClose: props.onClose },
        h('div', { style: { color: c.faint, fontSize: 10.5, lineHeight: 1.6 } },
          '一次搜作品，按姓名/别名匹配全部人物；默认不勾选，只保存你勾选的 high/medium 候选。'),
        h('div', { style: { display: 'flex', gap: 6, marginTop: 10 } },
          h('input', {
            type: 'text', value: query, onChange: function (event) { setQuery(event.target.value); },
            placeholder: '作品名，如 斗罗大陆',
            style: { flex: 1, minWidth: 0, border: '1px solid ' + c.border, background: c.layer2, color: c.text, borderRadius: 7, padding: '6px 8px', fontSize: 11.5, fontFamily: 'inherit', outline: 'none' },
          }),
          h('button', {
            type: 'button', disabled: !!busy, onClick: search,
            style: { border: 'none', background: c.brand, color: c.onBrand, borderRadius: 7, padding: '0 10px', fontSize: 11.5, fontWeight: 600 },
          }, busy === '查作品' ? '查…' : '查'),
        ),
        works.length && !chosenWork ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 5, marginTop: 8 } },
          works.slice(0, 6).map(function (work, i) {
            return h('button', {
              key: 'bw' + i, type: 'button', onClick: function () { pickWork(work); },
              style: { display: 'flex', gap: 6, alignItems: 'center', width: '100%', textAlign: 'left', border: '1px solid ' + c.border, background: c.layer2, color: c.text, borderRadius: 7, padding: '6px 7px', cursor: 'pointer', fontFamily: 'inherit' },
            }, h('span', { style: { flex: 1, minWidth: 0, fontSize: 11.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, work.title),
              h('span', { style: { color: c.faint, fontSize: 9 } }, work.source + (work.year ? ' · ' + work.year : '')));
          })) : null,
        chosenWork ? h('div', { style: { marginTop: 9 } },
          h('div', { style: { color: c.faint, fontSize: 10 } },
            '已选：' + chosenWork.title + ' · ' + chosenWork.source + ' · 候选 ' + suggestions.length + ' 人'),
          suggestions.length ? h('div', { style: { maxHeight: 300, overflow: 'auto', marginTop: 7, border: '1px solid ' + c.border, borderRadius: 8 } },
            suggestions.map(function (row) {
              const id = row.character.id;
              return h('label', {
                key: 'bs' + id,
                style: { display: 'flex', gap: 7, alignItems: 'center', padding: '6px 8px', borderBottom: '1px solid ' + c.border, cursor: 'pointer' },
              },
                h('input', { type: 'checkbox', checked: !!checked[id], onChange: function (event) {
                  setChecked(function (prev) { const next = Object.assign({}, prev); if (event.target.checked) next[id] = true; else delete next[id]; return next; });
                } }),
                h('img', { src: row.candidate.thumbUrl || row.candidate.imageUrl, alt: row.candidate.name, style: { width: 36, height: 36, borderRadius: 7, objectFit: 'cover', flexShrink: 0 } }),
                h('span', { style: { minWidth: 0, flex: 1 } },
                  h('span', { style: { display: 'block', fontSize: 11.5, fontWeight: 600 } }, row.character.name + ' → ' + row.candidate.name),
                  h('span', { style: { display: 'block', color: c.faint, fontSize: 9, marginTop: 1 } }, row.candidate.confidence + ' · ' + row.candidate.source)),
              );
            })) : h('div', { style: { color: c.faint, fontSize: 10.5, marginTop: 8 } }, '没有可用候选；换作品或到单人物页手动选。'),
          suggestions.length ? h('div', { style: { display: 'flex', gap: 6, marginTop: 8 } },
            h('button', { type: 'button', className: 'fic-link', onClick: selectHigh }, '全选高置信'),
            h('button', { type: 'button', className: 'fic-link', onClick: function () { setChecked({}); } }, '清空'),
            h('button', {
              type: 'button', disabled: !!busy, onClick: confirmSelected,
              style: { marginLeft: 'auto', border: 'none', background: c.brand, color: c.onBrand, borderRadius: 7, padding: '6px 10px', fontSize: 11.5, fontWeight: 600 },
            }, busy && busy.indexOf('保存') === 0 ? busy : '确认所选'),
          ) : null,
        ) : null,
        message ? h('div', { style: { color: c.success, fontSize: 10.5, marginTop: 8, lineHeight: 1.5 } }, message) : null,
        error ? h('div', { style: { color: c.error, fontSize: 10.5, marginTop: 8, lineHeight: 1.5 } }, error) : null,
        h('div', { style: { color: c.faint, fontSize: 9, lineHeight: 1.5, marginTop: 8 } },
          '图片只存本地；来源/版权归各站/原作者；不随作品发布。'),
      );
    }

    // 媒体来源（0.4.1）：只读列表/分页/分格/OCR；写入必须作者确认。
    function MediaView(props) {
      const face = props.face;
      const project = props.project;
      const kind = props.kind === 'hongguo' ? 'hongguo' : 'comic';
      const isComic = kind === 'comic';
      const [data, setData] = React.useState(null);
      const [busy, setBusy] = React.useState('');
      const [error, setError] = React.useState('');
      const [comicPath, setComicPath] = React.useState('');
      const [hongQuery, setHongQuery] = React.useState('');
      const [hongResults, setHongResults] = React.useState([]);
      const [open, setOpen] = React.useState(null);
      const loadSeq = React.useRef(0);

      const load = function (propagate) {
        const seq = ++loadSeq.current;
        return Promise.resolve(face.media({ action: 'list' }, project))
          .then(function (result) {
            if (seq !== loadSeq.current) return;
            setData(result); setError('');
          })
          .catch(function (err) {
            if (seq !== loadSeq.current) return;
            setError(String((err && err.message) || err));
            if (propagate === true) throw err;
          });
      };
      React.useEffect(function () { load(); }, [project]);
      React.useEffect(function () {
        props.subRefresh.current = () => load(true);
        return () => { props.subRefresh.current = null; };
      }, [project, face.media]);
      React.useEffect(function () { setOpen(null); setError(''); }, [kind]);

      const run = async function (label, fn) {
        setBusy(label);
        setError('');
        try { return await fn(); }
        catch (err) { setError(String((err && err.message) || err)); return null; }
        finally { setBusy(''); }
      };

      const addComic = function () {
        if (!comicPath.trim()) return;
        return run('登记漫画', async function () {
          await face.media({ action: 'add_comic', file: comicPath.trim(), confirm: true }, project);
          setComicPath('');
          await load();
        });
      };

      const chooseFolder = function () {
        return run('选文件夹', async function () {
          const picked = await face.pickDir();
          if (picked && picked.ok && picked.path) {
            setComicPath(picked.path);
            return;
          }
          if (picked && picked.text) setError(picked.text);
          else if (picked && picked.reason === 'unavailable') setError('当前宿主没有目录选择器，请直接填路径。');
        });
      };

      const searchHong = function () {
        if (!hongQuery.trim()) return;
        return run('搜红果', async function () {
          const result = await face.media({ action: 'hongguo_search', query: hongQuery.trim() }, project);
          setHongResults(Array.isArray(result.items) ? result.items : []);
          if (!result || !result.items) setError('没有找到红果结果');
        });
      };

      const addHong = function (item) {
        return run('登记红果', async function () {
          await face.media({
            action: 'add_hongguo', seriesId: item.id, title: item.title, coverUrl: item.cover_url || '', confirm: true,
          }, project);
          await load();
        });
      };

      const openComic = function (source) {
        return run('读页', async function () {
          const result = await face.media({ action: 'comic_pages', sourceId: source.id }, project);
          setOpen({ source: source, pages: result.pages || [], page: 0, panels: null, ocr: null });
        });
      };

      const openHong = function (source) {
        return run('读分集', async function () {
          const result = await face.media({ action: 'hongguo_episodes', sourceId: source.id }, project);
          setOpen({ source: source, episodes: result.items || [], danmaku: null });
        });
      };

      const readDanmaku = function (source, episode) {
        return run('读弹幕', async function () {
          const result = await face.media({
            action: 'hongguo_danmaku', sourceId: source.id, episodeId: episode.id, pageSize: 20,
          }, project);
          setOpen(function (prev) { return Object.assign({}, prev, { danmaku: result, episode: episode }); });
        });
      };

      const inspectPage = function (source, page) {
        return run('分格', async function () {
          const result = await face.media({ action: 'comic_panels', sourceId: source.id, page: page }, project);
          setOpen(function (prev) { return Object.assign({}, prev, { page: page, panels: result.panels || [], ocr: null }); });
        });
      };

      const readPage = function (source, page) {
        return run('读页', async function () {
          const results = await Promise.all([
            face.media({ action: 'comic_page_image', sourceId: source.id, page: page }, project),
            face.media({ action: 'comic_panels', sourceId: source.id, page: page }, project),
          ]);
          setOpen(function (prev) {
            return Object.assign({}, prev, {
              page: page, image: results[0].dataUrl || '', panels: results[1].panels || [],
              pageMeta: results[1].page || null, ocr: null,
            });
          });
        });
      };

      const ocrPage = function (source, page) {
        return run('OCR', async function () {
          const result = await face.media({ action: 'comic_ocr', sourceId: source.id, pages: [page], split: true }, project);
          setOpen(function (prev) { return Object.assign({}, prev, { page: page, ocr: result }); });
        });
      };

      const verify = function () {
        return run('校验', async function () {
          const result = await face.media({ action: 'verify' }, project);
          setData(function (prev) { return Object.assign({}, prev, { verify: result }); });
        });
      };

      const remove = function (source) {
        if (!window.confirm('删除这个媒体来源？其证据会一起删除。')) return;
        return run('删除', async function () {
          await face.media({ action: 'remove', sourceId: source.id, confirm: true }, project);
          setOpen(null);
          await load();
        });
      };

      const saveOcrEvidence = function (source) {
        const text = String((open && open.ocr && (open.ocr.text || (open.ocr.pages || []).map(function (page) { return page.text || ''; }).join('\n'))) || '').trim();
        if (!text) { setError('没有可保存的 OCR 文本。'); return; }
        return run('存证据', async function () {
          await face.media({
            action: 'add_evidence',
            sourceId: source.id,
            kind: 'comic-page',
            locator: { page: open.page },
            quote: text.slice(0, 3000),
            method: 'ocr',
            confirm: true,
          }, project);
          await load();
        });
      };

      const allSources = (data && data.sources) || [];
      const sources = allSources.filter(function (source) { return source.kind === kind; });
      const sourceIds = new Set(sources.map(function (source) { return source.id; }));
      const evidence = ((data && data.evidence) || []).filter(function (row) { return sourceIds.has(row.sourceId); });
      const verifyItems = data && data.verify ? (data.verify.items || []).filter(function (item) { return sourceIds.has(item.sourceId); }) : [];
      const verifyCount = function (status) { return verifyItems.filter(function (item) { return item.status === status; }).length; };
      const inputStyle = {
        width: '100%', boxSizing: 'border-box', border: '1px solid ' + c.border, background: c.layer2,
        color: c.text, borderRadius: 7, padding: '6px 8px', fontSize: 11, fontFamily: 'inherit', outline: 'none',
      };

      return h('div', { className: 'fic-media-page', style: { padding: '9px 10px 90px' } },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
          h('div', { style: { color: c.text, fontSize: 13.5, fontWeight: 650, flex: 1 } }, isComic ? '漫画原著' : '红果短剧'),
          h('button', { type: 'button', className: 'fic-link', onClick: props.refresh, disabled: props.refreshing }, props.refreshing ? '刷新中…' : '刷新'),
          h('button', { type: 'button', className: 'fic-link', onClick: verify }, '校验'),
        ),
        h('div', { style: { color: c.faint, fontSize: 9.5, lineHeight: 1.55, marginTop: 4 } },
          isComic
            ? '本地 CBZ/ZIP、图片或文件夹；只登记来源，不复制整本、不接平台。来源 ' + sources.length + ' · 证据 ' + evidence.length
            : '按剧名搜索元数据；登记后可看分集/弹幕，不取播放地址或内容密钥。来源 ' + sources.length + ' · 证据 ' + evidence.length),
        isComic ? h('div', { style: { marginTop: 10 } },
          h('div', { style: { color: c.faint, fontSize: 10, marginBottom: 4 } }, '登记本地漫画'),
          h('div', { style: { display: 'flex', gap: 6 } },
            h('input', { type: 'text', value: comicPath, placeholder: 'CBZ/ZIP 路径，或图片文件夹', onChange: function (e) { setComicPath(e.target.value); }, style: inputStyle }),
          ),
          h('div', { style: { display: 'flex', gap: 6, marginTop: 5 } },
            h('button', {
              type: 'button', disabled: !!busy, onClick: chooseFolder,
              style: { border: '1px solid ' + c.border, background: c.layer2, color: c.text, borderRadius: 7, padding: '4px 8px', fontSize: 10.5, fontFamily: 'inherit', cursor: 'pointer' },
            }, busy === '选文件夹' ? '选择中…' : '选择文件夹'),
            h('span', { style: { flex: 1 } }),
            h('button', {
              type: 'button', disabled: !!busy || !comicPath.trim(), onClick: addComic,
              style: { border: 'none', background: c.brand, color: c.onBrand, borderRadius: 7, padding: '0 12px', fontSize: 10.5, fontWeight: 600, fontFamily: 'inherit', cursor: comicPath.trim() ? 'pointer' : 'default', opacity: comicPath.trim() ? 1 : 0.45 },
            }, busy === '登记漫画' ? '登记中…' : '登记'),
          ),
        ) : null,
        !isComic ? h('div', { style: { marginTop: 10 } },
          h('div', { style: { color: c.faint, fontSize: 10, marginBottom: 4 } }, '搜索短剧'),
          h('div', { style: { display: 'flex', gap: 6 } },
            h('input', {
              type: 'text', value: hongQuery, placeholder: '输入短剧名称，如“斗罗大陆”',
              onChange: function (e) { setHongQuery(e.target.value); },
              onKeyDown: function (e) { if (e.key === 'Enter') searchHong(); },
              style: inputStyle,
            }),
            h('button', { type: 'button', disabled: !!busy || !hongQuery.trim(), onClick: searchHong, style: { border: 'none', background: c.brand, color: c.onBrand, borderRadius: 7, padding: '0 12px', fontSize: 10.5, fontWeight: 600 } }, busy === '搜红果' ? '搜索中…' : '搜'),
          ),
          h('div', { style: { color: c.faint, fontSize: 9, lineHeight: 1.5, marginTop: 4 } },
            'DSH 用剧名调用红果搜索，返回候选；你选一条登记为来源。只取元数据/分集/弹幕。'),
          hongResults.length ? h('div', { style: { marginTop: 6, border: '1px solid ' + c.border, borderRadius: 8, overflow: 'hidden', background: c.layer2 } },
            hongResults.slice(0, 6).map(function (item, i) {
              return h('div', { key: 'h' + i, style: { display: 'flex', alignItems: 'center', gap: 6, padding: '6px 8px', borderBottom: i === Math.min(5, hongResults.length - 1) ? 'none' : '1px solid ' + c.border } },
                h('span', { style: { flex: 1, minWidth: 0, fontSize: 10.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, item.title || item.id),
                h('button', { type: 'button', className: 'fic-link', onClick: function () { addHong(item); } }, '登记'));
            })) : null,
        ) : null,
        h('div', { style: { marginTop: 12 } },
          sources.length ? sources.map(function (source) {
            const isOpen = open && open.source && open.source.id === source.id;
            return h('div', { key: source.id, className: 'fic-media-card' },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
                h('span', { style: { fontSize: 9.5, color: c.brand, background: c.layer, borderRadius: 4, padding: '0 4px' } }, source.kind === 'comic' ? '漫画' : '红果'),
                h('span', { style: { flex: 1, minWidth: 0, fontSize: 11.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, source.title),
              ),
              h('div', { style: { color: c.faint, fontSize: 9.5, marginTop: 3 } },
                source.kind === 'comic' ? source.pageCount + ' 页 · ' + source.type : (source.seriesId || '')),
              h('div', { style: { display: 'flex', gap: 7, marginTop: 5 } },
                source.kind === 'comic'
                  ? h('button', { type: 'button', className: 'fic-link', onClick: function () { openComic(source); } }, isOpen ? '收起' : '看页')
                  : h('button', { type: 'button', className: 'fic-link', onClick: function () { openHong(source); } }, isOpen ? '收起' : '看分集'),
                h('button', { type: 'button', className: 'fic-link', onClick: function () { remove(source); }, style: { color: c.error } }, '删除'),
              ),
              isOpen && source.kind === 'comic' ? h('div', { style: { marginTop: 6, paddingTop: 6, borderTop: '1px dashed ' + c.border } },
                h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 4 } },
                  (open.pages || []).slice(0, 30).map(function (page) {
                    return h('button', {
                      key: 'p' + page.index, type: 'button',
                      onClick: function () { readPage(source, page.index); },
                      style: { border: '1px solid ' + (open.page === page.index ? c.brand : c.border), background: c.layer, color: c.text, borderRadius: 5, padding: '2px 5px', fontSize: 9.5, cursor: 'pointer' },
                    }, String(page.index + 1));
                  })),
                open.image ? h('div', { style: { marginTop: 6, border: '1px solid ' + c.border, borderRadius: 6, overflow: 'hidden', background: c.layer, position: 'relative' } },
                  h('img', { src: open.image, alt: '漫画页', style: { display: 'block', width: '100%', height: 'auto' } }),
                  open.pageMeta && open.panels
                    ? open.panels.map(function (panel, i) {
                        return h('div', {
                          key: 'panel-' + i,
                          title: '第 ' + (i + 1) + ' 格',
                          style: {
                            position: 'absolute', pointerEvents: 'none',
                            left: (panel.x / open.pageMeta.width * 100) + '%',
                            top: (panel.y / open.pageMeta.height * 100) + '%',
                            width: (panel.w / open.pageMeta.width * 100) + '%',
                            height: (panel.h / open.pageMeta.height * 100) + '%',
                            border: '1.5px solid ' + c.brand, boxSizing: 'border-box',
                            background: 'rgba(120,160,255,0.06)',
                          },
                        });
                      })
                    : null)
                  : null,
                h('div', { style: { display: 'flex', gap: 6, marginTop: 6 } },
                  h('button', { type: 'button', className: 'fic-link', onClick: function () { ocrPage(source, open.page); } }, 'OCR 本页'),
                  open.ocr && (open.ocr.text || (open.ocr.pages || []).length)
                    ? h('button', { type: 'button', className: 'fic-link', onClick: function () { saveOcrEvidence(source); } }, '存为证据')
                    : null,
                  h('span', { style: { color: c.faint, fontSize: 9.5 } },
                    open.panels ? '分格 ' + open.panels.length + ' 个' : '点页码分格')),
                open.ocr ? h('div', { style: { color: c.sub, fontSize: 10, lineHeight: 1.55, marginTop: 5, maxHeight: 160, overflow: 'auto', whiteSpace: 'pre-wrap' } },
                  open.ocr.text
                    ? open.ocr.text
                    : (open.ocr.pages || []).map(function (page) { return page.text || page.error || ''; }).join('\n').slice(0, 2000))
                  : null,
              ) : null,
              isOpen && source.kind === 'hongguo' ? h('div', { style: { marginTop: 6, paddingTop: 6, borderTop: '1px dashed ' + c.border, color: c.sub, fontSize: 10, lineHeight: 1.55 } },
                (open.episodes || []).slice(0, 12).map(function (ep) {
                  return h('button', {
                    key: ep.id, type: 'button',
                    onClick: function () { readDanmaku(source, ep); },
                    style: {
                      display: 'flex', gap: 5, width: '100%', border: 'none', background: 'transparent',
                      color: c.sub, textAlign: 'left', fontFamily: 'inherit', cursor: 'pointer', padding: '1px 0',
                    },
                  },
                    h('span', { style: { color: c.faint, minWidth: 44 } }, '第' + (ep.number || '?') + '集'),
                    h('span', { style: { flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, ep.title || ep.id));
                }),
                !(open.episodes || []).length ? h('div', { style: { color: c.faint } }, '没有分集数据。') : null,
                open.danmaku ? h('div', { style: { marginTop: 5, paddingTop: 5, borderTop: '1px dashed ' + c.border, color: c.faint, fontSize: 9.5 } },
                  '弹幕 ' + ((open.danmaku.items || []).length) + ' 条' +
                  ((open.danmaku.items || []).length
                    ? '：' + (open.danmaku.items || []).slice(0, 6).map(function (d) { return d.text || d.content || ''; }).filter(Boolean).join(' / ')
                    : ''))
                  : null,
              ) : null,
            );
          }) : h('div', { className: 'fic-media-empty', style: { color: c.faint, fontSize: 11, lineHeight: 1.6, border: '1px dashed ' + c.border, borderRadius: 10, padding: '14px 12px', textAlign: 'center' } },
            isComic ? '还没有漫画来源。上方粘贴/选择本地文件或文件夹后登记。' : '还没有红果来源。上方输入短剧名称搜索，选中结果登记。'),
        ),
        data && data.verify ? h('div', { style: { marginTop: 8, border: '1px solid ' + c.border, borderRadius: 8, padding: '6px 8px', fontSize: 10, color: c.sub, lineHeight: 1.55 } },
          '本页校验：valid ' + verifyCount('valid') + ' / stale ' + verifyCount('stale') + ' / invalid ' + verifyCount('invalid') + ' / unverified ' + verifyCount('unverified'))
          : null,
        error ? h('div', { style: { color: c.error, fontSize: 10.5, lineHeight: 1.5, marginTop: 8 } }, error) : null,
      );
    }

    // 导入分析报告卡（0.4.2）：只读 canon，Markdown 文本展示。
    function AnalysisView(props) {
      const face = props.face;
      const project = props.project;
      const [action, setAction] = React.useState('overview');
      const [state, setState] = React.useState({ loading: true, text: '', error: '' });
      const loadSeq = React.useRef(0);
      const load = function (next = action, propagate) {
        const seq = ++loadSeq.current;
        setState({ loading: true, text: '', error: '' });
        return Promise.resolve(face.analysis({ action: next }, project))
          .then(function (result) {
            if (seq !== loadSeq.current) return;
            setState({ loading: false, text: result.text || '', error: '' });
          })
          .catch(function (err) {
            if (seq !== loadSeq.current) return;
            setState({ loading: false, text: '', error: String((err && err.message) || err) });
            if (propagate) throw err;
          });
      };
      const exportReport = function () {
        if (!state.text) return;
        const blob = new Blob([state.text], { type: 'text/markdown;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = 'fanfic-analysis-' + action + '.md';
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      };
      React.useEffect(function () {
        load(action);
        props.subRefresh.current = () => load(action, true);
        return () => { props.subRefresh.current = null; };
      }, [project, action, face.analysis]);
      const items = [
        ['overview', '总览'],
        ['relations', '关系'],
        ['timeline', '时间线'],
        ['au', 'AU'],
        ['reader', '读者'],
      ];
      return h('div', { style: { padding: '9px 10px 96px' } },
        h('div', { style: { display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8, alignItems: 'center' } },
          items.map(function (item) {
            return h('button', {
              key: item[0], type: 'button', onClick: function () { setAction(item[0]); },
              style: {
                border: '1px solid ' + (action === item[0] ? c.brand : c.border),
                background: action === item[0] ? c.brand : c.layer2, color: action === item[0] ? c.onBrand : c.sub,
                borderRadius: 99, padding: '3px 9px', fontSize: 10.5, fontFamily: 'inherit', cursor: 'pointer',
                fontWeight: action === item[0] ? 600 : 400,
              },
            }, item[1]);
          }),
          h('button', { type: 'button', className: 'fic-link', onClick: props.refresh, disabled: props.refreshing }, props.refreshing ? '刷新中…' : '刷新'),
          h('button', { type: 'button', className: 'fic-link', onClick: exportReport, disabled: !state.text }, '导出'),
        ),
        state.loading
          ? h('div', { className: 'fic-card', style: { color: c.faint, fontSize: 11, padding: '14px 13px' } }, '生成分析…')
          : state.error
            ? h('div', { style: { color: c.error, fontSize: 10.5, lineHeight: 1.55, padding: '4px 2px' } }, state.error)
            : h('div', { className: 'fic-card', style: { padding: '12px 13px', background: c.layer2 } },
                h('div', { style: { color: c.faint, fontSize: 9, marginBottom: 7 } }, '只读 canon · 推断/假设单独标注'),
                h('pre', { style: {
                  margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: c.sub,
                  fontSize: 10.5, lineHeight: 1.72, fontFamily: 'inherit',
                } }, state.text)),
      );
    }

    // ── 主面板 ────────────────────────────────────────────────────────────────
    // 切换时重建项目视图，旧请求、草稿、预览及抽屉不会进入另一本书。
    function Panel(props) {
      const [selection, select] = React.useState({ key: 0 });
      function changeProject(target, message) {
        select(function (prev) { return { key: prev.key + 1, target, message }; });
      }
      return h(ProjectPanel, Object.assign({}, props, selection, { changeProject }));
    }

    function ProjectPanel(props) {
      const face = props;

      const [state, setState] = React.useState({ phase: 'loading', data: null, error: null });
      const project = state.data?.project || props.target || '';
      const activeProject = function () { return project || undefined; };
      const pinned = React.useRef(props.target);
      const reads = React.useRef(0);
      const wake = React.useRef({ timer: null, attempts: 0 });
      const importInput = React.useRef(null);
      const panelBox = React.useRef(null);
      const chapterSeq = React.useRef(0);
      const studioSeq = React.useRef(0);
      const contractSeq = React.useRef(0);
      const checkSeq = React.useRef(0);
      const draftCache = React.useRef(new Map());
      const goalBox = React.useRef(null);
      const draftBox = React.useRef(null);
      const reportBox = React.useRef(null);
      const previewSeq = React.useRef(0);
      const pickerSeq = React.useRef(0);
      const subRefresh = React.useRef(null);
      const [feedback, setFeedback] = React.useState('');
      const [projects, setProjects] = React.useState([]);
      const [tab, setTab] = React.useState('write');
      const [sub, setSub] = React.useState('characters');
      const [worldSub, setWorldSub] = React.useState('rules');
      const [plotSub, setPlotSub] = React.useState('timeline');
      const [restoreSource, setRestoreSource] = React.useState(null);
      const [sheet, setSheet] = React.useState(null);
      const [notice, setNotice] = React.useState(props.message ? { tone: c.success, text: props.message } : null);
      React.useEffect(() => {
        if (!notice || notice.tone === c.error) return;
        const timer = window.setTimeout(() => setNotice(null), 3400);
        return () => window.clearTimeout(timer);
      }, [notice]);
      const [busy, setBusy] = React.useState('');
      const [query, setQuery] = React.useState('');
      const [roleFilter, setRoleFilter] = React.useState('all');
      const [importOpen, setImportOpen] = React.useState(false);
      const [importPath, setImportPath] = React.useState('');
      const [importPreview, setImportPreview] = React.useState(null);
      const [importFiles, setImportFiles] = React.useState(null);
      const [pickingDir, setPickingDir] = React.useState(false);
      const [waiveDraft, setWaiveDraft] = React.useState(null);
      const [declareDraft, setDeclareDraft] = React.useState({});
      const [deltaDraft, setDeltaDraft] = React.useState({ kind: 'relationship', title: '', statement: '', subjects: '', fromChapter: '' });
      const [deltaFormOpen, setDeltaFormOpen] = React.useState(false);
      const [premiseDraft, setPremiseDraft] = React.useState(null);
      const [promoteDraft, setPromoteDraft] = React.useState(null);
      const [timelineAll, setTimelineAll] = React.useState(false);
      const [timelineLimit, setTimelineLimit] = React.useState(60);
      const [chapterLimit, setChapterLimit] = React.useState(120);
      const [showPrompt, setShowPrompt] = React.useState(false);
      const [chapterView, setChapterView] = React.useState(null);
      const [searchTerm, setSearchTerm] = React.useState('');
      const [searchResult, setSearchResult] = React.useState(null);
      const [writing, setWriting] = React.useState({ chapter: '', phase: 'idle', tags: null, markdown: '', draft: '', checked: null, error: null });
      // 章节任务卡的编辑草稿（v0.2.0）：{ chapter, goal, arc, beats, openQuestions }
      const [missionEdits, setMissionEdits] = React.useState({});
      const usableChapters = chapters => chapters.filter(ch => ch.id !== 'ch000');
      function beginMission(id) {
        setTab('write');
        setMissionEdits(prev => prev[id] ? prev : { ...prev, [id]: {
          chapter: id, open: true, goal: '', arc: '', beats: '', openQuestions: '',
        } });
        requestAnimationFrame(() => goalBox.current?.focus());
      }
      React.useEffect(function () {
        if (sheet?.kind !== 'writing' || sheet.section !== 'check' || writing.phase !== 'ready') return;
        const input = draftBox.current;
        input?.focus({ preventScroll: true });
        input?.scrollIntoView?.({ block: 'start' });
      }, [sheet, writing.phase, writing.chapter]);

      React.useEffect(() => {
        if (writing.checked && sheet?.kind === 'writing' && writing.phase === 'ready') {
          reportBox.current?.scrollIntoView?.({ block: 'start' });
        }
      }, [writing.checked, writing.phase, sheet?.kind]);

      // 只同步当前可见的正文、检索结果或契约，保留未提交的写作草稿。
      React.useEffect(function () {
        if (importOpen || !project) return;
        let active = true;
        let reload;
        if (tab === 'canon' && sub === 'source' && chapterView) {
          const id = chapterView.id;
          reload = async function () {
            const body = await face.chapter(id, project);
            if (active) setChapterView(prev => prev?.id === id
              ? { ...prev, phase: 'ready', text: body.text || '', title: body.title || prev.title, chars: body.chars, error: null } : prev);
          };
        } else if (tab === 'canon' && sub === 'source' && searchResult && searchTerm.trim()) {
          reload = async function () {
            const result = await face.search(searchTerm.trim(), project);
            if (active) setSearchResult(result);
          };
        } else if (sheet?.kind === 'writing' && writing.chapter) {
          const id = writing.chapter;
          reload = async function () {
            const contract = await face.contract(id, project);
            if (active) setWriting(prev => prev.chapter === id
              ? { ...prev, phase: 'ready', tags: contract.tags || null, markdown: contract.markdown || '', error: null } : prev);
          };
        }
        if (!reload) return;
        subRefresh.current = reload;
        return function () {
          active = false;
          if (subRefresh.current === reload) subRefresh.current = null;
        };
      }, [tab, sub, sheet?.kind, importOpen, project, chapterView?.id, !!searchResult, searchTerm, writing.chapter, face.chapter, face.search, face.contract]);

      const refresh = React.useCallback(async function (manual) {
        const seq = ++reads.current;
        clearTimeout(wake.current.timer);
        if (manual) wake.current.attempts = 0;
        setFeedback('');
        setState(function (prev) { return { phase: prev.data ? 'refreshing' : 'loading', data: prev.data, error: null }; });
        const results = await Promise.allSettled([
          Promise.resolve().then(() => face.load(pinned.current || undefined)),
          Promise.resolve().then(() => face.projects()),
          manual === true && subRefresh.current ? Promise.resolve().then(subRefresh.current) : null,
        ]);
        if (seq !== reads.current) return;
        const [panel, list, extra] = results;
        const problems = [];
        if (list.status === 'fulfilled') setProjects(list.value?.projects || []);
        else problems.push('项目列表读取失败：' + (list.reason?.message || list.reason));
        if (extra.status === 'rejected') problems.push('当前页刷新失败：' + (extra.reason?.message || extra.reason));
        if (panel.status === 'rejected' || !panel.value) {
          const error = String(panel.reason?.message || panel.reason || '面板没有返回内容');
          // DSH 冷启动时可能先恢复侧栏，随后才挂载会话。只重试读取，不重发用户操作。
          if (error.includes('会话尚未加载') && wake.current.attempts < 5) {
            const delay = [350, 750, 1500, 3000, 5500][wake.current.attempts++];
            setFeedback('正在连接会话…');
            wake.current.timer = setTimeout(() => {
              if (seq === reads.current) refresh();
            }, delay);
            return;
          }
          setState(prev => ({ phase: prev.data ? 'ready' : 'error', data: prev.data, error }));
          problems.push('项目读取失败：' + error);
        } else {
          wake.current.attempts = 0;
          const data = panel.value;
          if (data.error) problems.push('项目读取失败：' + data.error);
          pinned.current = data.project || '';
          setWriting(prev => prev.checked && prev.revision !== data.revision ? { ...prev, checked: null } : prev);
          setState({ phase: 'ready', data, error: null });
        }
        if (problems.length) setFeedback(problems.join(' · '));
        else if (manual === true) setFeedback('已刷新 · ' + new Date().toLocaleTimeString());
        return panel.status === 'fulfilled' ? panel.value?.revision : null;
      }, [face.load, face.projects]);

      React.useEffect(function () {
        refresh();
        return function () { ++reads.current; clearTimeout(wake.current.timer); };
      }, [refresh]);
      const refreshing = state.phase === 'loading' || state.phase === 'refreshing';
      function manualRefresh() { return refresh(true); }
      function closeImport() {
        ++previewSeq.current;
        ++pickerSeq.current;
        setPickingDir(false);
        setImportOpen(false);
        setImportPath('');
        setImportFiles(null);
        setImportPreview(null);
      }

      React.useEffect(function () {
        const onKey = function (event) {
          if (event.key === 'Escape' && !event.isComposing && !event.defaultPrevented && (panelBox.current?.contains(document.activeElement) || ((sheet || restoreSource || importOpen) && document.activeElement === document.body && panelBox.current?.getClientRects().length))) {
            if (sheet) { event.stopPropagation(); returnSheet(); }
            else if (chapterView && !importOpen) { event.stopPropagation(); fromSource(); }
            else if (importOpen && !busy) closeImport();
          }
        };
        document.addEventListener('keydown', onKey);
        return function () { document.removeEventListener('keydown', onKey); };
      }, [sheet, importOpen, busy, restoreSource, chapterView]);

      const data = state.data;
      const book = (data && data.book) || null;
      const deltaData = (data && data.deltas) || { premise: '', items: [] };

      React.useEffect(function () {
        if (data && data.deltas && premiseDraft === null) setPremiseDraft(data.deltas.premise || '');
      }, [data, premiseDraft]);
      const status = (data && data.status) || {};
      const enabled = status.usable ?? Boolean(status.enabled);
      const chapters = (book && book.chapters) || (data && data.chapters) || [];
      const scenes = usableChapters(chapters);
      const activeChapter = writing.chapter || scenes.find(ch => ch.id === data?.currentChapter)?.id || scenes[0]?.id || '';
      const missionDraft = missionEdits[activeChapter] || null;
      const setMissionDraft = value => setMissionEdits(prev => {
        const next = { ...prev };
        if (value) next[value.chapter] = value;
        else delete next[activeChapter];
        return next;
      });
      const pending = (data && data.pending) || [];
      const contradictions = (data && data.contradictions) || [];
      const reviewCount = pending.length + contradictions.length;
      const chapterTitle = function (id) {
        const hit = chapters.find(function (ch) { return ch.id === id; });
        return hit ? hit.title || id : id || '';
      };
      const ordinalOf = function (id) {
        const hit = chapters.find(function (ch) { return ch.id === id; });
        return hit && Number.isFinite(hit.ordinal) ? hit.ordinal : null;
      };
      const chapterRange = function (first, last) {
        if (!first) return '-';
        const a = ordinalOf(first);
        const b = last ? ordinalOf(last) : null;
        if (a === null) return first + (last && last !== first ? '-' + last : '');
        if (b === null || last === first) return a === 0 ? '序' : '第' + a + '章';
        if (a === 0) return '序–第' + b + '章';
        return '第' + a + '-' + b + '章';
      };

      const run = React.useCallback(async function (label, task) {
        setBusy(label);
        setNotice(null);
        try {
          const result = await task();
          setNotice({ tone: c.success, text: typeof result === 'string' ? result : label + '完成' });
          await refresh();
          return result;
        } catch (error) {
          setNotice({ tone: c.error, text: label + '失败：' + String((error && error.message) || error) });
          return null;
        } finally {
          setBusy('');
        }
      }, [refresh]);

      const openChapter = React.useCallback(async function (id, focus) {
        const seq = ++chapterSeq.current;
        setTab('canon'); setSub('source');
        setSheet(null);
        setChapterView({ id: id, title: chapterTitle(id), phase: 'loading', text: '', error: null, focus: focus || null });
        try {
          const body = await face.chapter(id, project || undefined);
          if (seq !== chapterSeq.current) return;
          setChapterView({ id: id, title: body.title || chapterTitle(id), phase: 'ready', text: body.text || '', error: null, chars: body.chars, focus: focus || null });
        } catch (error) {
          if (seq !== chapterSeq.current) return;
          setChapterView({ id: id, title: chapterTitle(id), phase: 'error', text: '', error: String((error && error.message) || error), focus: focus || null });
        }
      }, [face.chapter, chapters, project]);

      const revealHit = React.useCallback(function (node) {
        node?.scrollIntoView?.({ block: 'center' });
      }, []);

      const doSearch = React.useCallback(async function () {
        const term = String(searchTerm || '').trim();
        if (!term) { setNotice({ tone: c.warn, text: '先输入要查的词。' }); return; }
        setBusy('检索');
        try {
          const result = await face.search(term, project || undefined);
          setSearchResult(result);
        } catch (error) {
          setNotice({ tone: c.error, text: '检索失败：' + String((error && error.message) || error) });
        } finally {
          setBusy('');
        }
      }, [face.search, searchTerm, project]);

      // 同一项目内分章暂存，换项目由 React key 整体清理。过期请求不得回写新章。
      async function switchWritingChapter(id) {
        if (!id) return;
        const seq = ++contractSeq.current;
        ++checkSeq.current;
        setWaiveDraft(null);
        setPromoteDraft(null);
        setShowPrompt(false);
        setWriting(prev => ({
          chapter: id, phase: 'loading', tags: null, markdown: '', error: null,
          draft: draftCache.current.get(id) || '',
          checked: prev.chapter === id ? prev.checked : null,
        }));
        if (!cast.length) {
          setWriting(prev => ({ ...prev, phase: 'idle' }));
          return;
        }
        try {
          const contract = await face.contract(id, project || undefined);
          if (seq !== contractSeq.current) return;
          setWriting(prev => prev.chapter !== id ? prev : {
            ...prev, phase: 'ready', tags: contract.tags || null, markdown: contract.markdown || '', error: null,
          });
        } catch (error) {
          if (seq !== contractSeq.current) return;
          setWriting(prev => prev.chapter !== id ? prev : { ...prev, phase: 'error', error: String(error?.message || error) });
        }
      }
      function openWriting(id, section) {
        setSheet({ kind: 'writing', section });
        if (!id) { setWriting(prev => ({ ...prev, phase: 'empty' })); return; }
        const task = switchWritingChapter(id);
        setShowPrompt(section === 'prompt');
        return task;
      }

      const doCheck = React.useCallback(async function (revision) {
        const body = String(writing.draft || '');
        if (!body.trim()) { setNotice({ tone: c.warn, text: '先把一段草稿贴进来。' }); return; }
        if (!writing.chapter) { setNotice({ tone: c.warn, text: '先选一章。' }); return; }
        const seq = ++checkSeq.current;
        setBusy('检查');
        setWriting(prev => ({ ...prev, checked: null }));
        try {
          const result = await face.checkDraft(writing.chapter, body, project || undefined);
          if (seq !== checkSeq.current) return;
          setWriting(prev => prev.chapter === writing.chapter && prev.draft === body ? { ...prev, checked: result, revision: Number.isInteger(revision) ? revision : data?.revision } : prev);
        } catch (error) {
          if (seq !== checkSeq.current) return;
          setNotice({ tone: c.error, text: '检查失败：' + String((error && error.message) || error) });
        } finally {
          setBusy('');
        }
      }, [face.checkDraft, writing.draft, writing.chapter, project, data?.revision]);

      // ── 头部 ────────────────────────────────────────────────────────────────
      const analysisDone = book && book.analysis ? book.analysis.filter(function (s) { return s.done; }).length : 0;
      const analysisTotal = book && book.analysis ? book.analysis.length : 0;

      function canLeave() {
        if (!Array.from(draftCache.current.values()).some(text => text.trim()) && !Object.keys(missionEdits).length && !deltaFormOpen && (premiseDraft === null || premiseDraft === deltaData.premise)) return true;
        return window.confirm('切换项目会丢弃未保存的草稿。确定继续吗？');
      }
      async function selectProject(next) {
        if (busy || !canLeave()) return;
        setBusy('切换');
        try {
          if (next) await face.use(next);
          else await face.leave();
          props.changeProject(next, next ? '' : '已退出，原著和设定已保留');
        } catch (error) {
          setNotice({ tone: c.error, text: '切换失败：' + error.message });
          setBusy('');
        }
      }
      function projectSelect() {
        const list = projects.slice();
        if (project && !list.some(p => p.id === project)) list.unshift({ id: project, title: data?.title || project });
        return h('select', {
          value: project, title: '切换项目', 'aria-label': '切换项目',
          disabled: !!busy || !list.length,
          onChange: event => selectProject(event.target.value),
          style: { minWidth: 0, flex: 1, border: '1px solid ' + c.border, padding: '4px 6px',
            borderRadius: 7, color: c.text, background: c.layer, font: 'inherit', cursor: 'pointer' },
        },
        h('option', { value: '', disabled: true }, list.length ? '选择已有项目' : '暂无项目'),
        list.map(p => {
          const duplicateTitle = p.title && list.some(other => other.id !== p.id && other.title === p.title);
          return h('option', { key: p.id, value: p.id, title: p.id },
            duplicateTitle ? p.title + ' · ' + p.id.slice(-8) : p.title || p.id);
        }));
      }

      // 资料核对只读原著，写入前再次核对项目版本和本章摘要。
      const cast = data?.studioCast || (book?.characters || []).filter(p => p.status === 'confirmed');
      const [omit, setOmit] = React.useState({});
      const [quick, setQuick] = React.useState(null);
      const [lineage, setLineage] = React.useState({ rows: [] });
      const [actor, setActor] = React.useState('');
      const [secretText, setSecretText] = React.useState('');
      const [manualName, setManualName] = React.useState('');

      const callStudio = (action, payload) => face.studio({
        revision: data.revision, ...payload, project, sourceId: data.sourceId, activeBranch: data.activeBranch || null, action,
      });
      const studioIssue = error => setNotice({ tone: c.error, text: error?.message || String(error) });
      const returnSheet = () => { ++studioSeq.current; setSheet(sheet?.parent || null); setNotice(null); };
      const goSheet = (kind, props = {}) => {
        setNotice(null);
        setSheet({ kind, parent: sheet, ...props });
      };
      const studioLabel = (name, value, onChange, extra = {}) => h('label', { className: 'fic-formlabel' }, name,
        h('input', { type: 'text', value, onChange: e => onChange(e.target.value), ...extra }));
      const studioButton = (label, onClick, main = false, disabled = false) =>
        h('button', { type: 'button', className: 'fic-btn' + (main ? ' primary' : ''), onClick, disabled: !!busy || disabled }, label);
      const studioRow = (icon, label, hint, onClick) => h('button', {
        type: 'button', className: 'fic-route', onClick, disabled: !!busy,
      }, h(Icon, { name: icon, size: 16 }), h('span', null, h('b', null, label), h('small', null, hint)), h(Icon, { name: 'chevron', size: 15 }));
      const studioWrap = (title, ...nodes) => h(Sheet, { key: sheet.kind, label: title, onClose: returnSheet,
        title: h('div', { className: 'fic-studio-title' }, sheet.parent ? h('button', {
          type: 'button', className: 'fic-link', onClick: returnSheet,
        }, '返回') : null, h('b', null, title)),
      }, h('div', { className: 'fic-studio' }, ...nodes));
      function clearReader() {
        ++studioSeq.current; ++chapterSeq.current; setRestoreSource(null); setChapterView(null);
      }
      const jump = (ev) => {
        ++studioSeq.current;
        setRestoreSource({ tab, sub, sheet, y: panelBox.current?.querySelector('.fic-sheet-body')?.scrollTop || 0 });
        openChapter(ev.chapter, ev);
      };
      const fromSource = () => {
        ++chapterSeq.current;
        setChapterView(null);
        if (restoreSource) {
          setTab(restoreSource.tab); setSub(restoreSource.sub); setSheet(restoreSource.sheet);
          const y = restoreSource.y;
          requestAnimationFrame(() => { const box = panelBox.current?.querySelector('.fic-sheet-body'); if (box) box.scrollTop = y; });
          setRestoreSource(null);
        }
      };
      React.useEffect(() => {
        let live = true;
        setLineage({ rows: [] });
        if (activeChapter && cast.length && face.studio && data?.sourceId) {
          callStudio('timeline', { chapter: activeChapter, future: sheet?.kind === 'knowledge' && !!sheet.future })
            .then(result => { if (live) setLineage(result); })
            .catch(error => { if (live) studioIssue(error); });
        }
        return () => { live = false; };
      }, [activeChapter, data?.revision, data?.sourceId, sheet?.kind, sheet?.future, project]);
      async function collect(id, kind = 'organize', revision = data.revision) {
        if (busy) return;
        const seq = ++studioSeq.current;
        setBusy('核对原著');
        try {
          const sample = await callStudio('candidates', { chapter: id, revision });
          if (seq !== studioSeq.current) return;
          setQuick({ ...sample, chapter: id, revision, rows: sample.rows.map(r => ({
            ...r, aliases: '', suggested: r.aliases, selected: false, merge: '',
          })) });
          setActor(cast[0]?.id || ''); setSecretText(''); setManualName('');
          setSheet({ kind, parent: sheet?.kind === kind ? sheet.parent : sheet });
        } catch (error) { studioIssue(error); }
        finally { setBusy(''); }
      }
      async function writeStudio(action, payload, message, next = null) {
        if (busy) return;
        setBusy('正在保存'); setNotice(null);
        try {
          await callStudio(action, { ...payload, confirm: true });
          ++checkSeq.current; ++contractSeq.current;
          setWriting(prev => ({ ...prev, checked: null, tags: null, markdown: '', phase: 'idle' }));
          if (action === 'apply') {
            setDeltaFormOpen(false); setDeltaDraft({ kind: 'relationship', title: '', statement: '', subjects: '', fromChapter: '' });
            setPromoteDraft(null); setTab('delta');
          }
          setSheet(next);
          await refresh();
          setNotice({ tone: c.success, text: message });
        } catch (error) { studioIssue(error); }
        finally { setBusy(''); }
      }
      function organizer(secret) {
        const updateRow = (index, patch) => setQuick(prev => ({ ...prev,
          rows: prev.rows.map((row, i) => i === index ? { ...row, ...patch } : row) }));
        const selected = quick.rows.filter(row => row.selected);
        const changed = data.revision !== quick.revision;
        const params = { chapter: quick.chapter, digest: quick.digest, revision: quick.revision };
        return studioWrap(secret ? '记录知情时间' : '整理原著人物',
          h('p', null, secret ? '请选择角色第一次明确得知线索的章节。引文须与这一章的原文一致。' : '仅在本机查找候选。勾选前核对原句，也可把称呼合并到已有角色。'),
          h('select', { 'aria-label': '整理章节', value: quick.chapter, disabled: !!busy, onChange: e => collect(e.target.value, sheet.kind) },
            chapters.map(ch => h('option', { key: ch.id, value: ch.id }, ch.id + ' · ' + ch.title))),
          studioButton(changed ? '版本已变，重新读取' : '重新读取原文', async () => {
            const seq = ++studioSeq.current;
            const revision = await refresh(true);
            if (seq === studioSeq.current && Number.isInteger(revision)) await collect(quick.chapter, sheet.kind, revision);
          }),
          secret ? h(React.Fragment, null,
            h('select', { 'aria-label': '知情人物', value: actor, onChange: e => setActor(e.target.value) },
              cast.map(p => h('option', { key: p.id, value: p.id }, p.name))),
            studioLabel('原文线索', secretText, setSecretText, { placeholder: '原文中可查的短语，2 至 40 字', maxLength: 40 }),
            studioButton('查阅本章原文', () => jump({ chapter: quick.chapter, quote: secretText })),
            studioButton('确认知情时间', () => writeStudio('secret', { ...params, who: actor, what: secretText },
              '已记录，原著未改动', { kind: 'knowledge', future: false }), true, changed || !actor || !secretText.trim()))
          : h(React.Fragment, null,
            quick.rows.length ? quick.rows.map((r, i) => h('div', { key: i, className: 'fic-review-person' },
              h('label', { className: 'fic-checkrow' }, h('input', { type: 'checkbox', checked: r.selected,
                onChange: e => updateRow(i, { selected: e.target.checked }) }), r.name),
              r.evidence ? h('button', { type: 'button', className: 'fic-proof', onClick: () => jump(r.evidence) }, r.evidence.quote) : null,
              r.selected ? h(React.Fragment, null,
                studioLabel('原文中的姓名', r.name, name => updateRow(i, { name }), { maxLength: 24 }),
                studioLabel('别名（可选）', r.aliases, aliases => updateRow(i, { aliases }), { placeholder: r.suggested?.join('、') || '多个别名用顿号分开' }),
                cast.length ? h('select', { 'aria-label': '合并到已有角色', value: r.merge, onChange: e => updateRow(i, { merge: e.target.value }) },
                  h('option', { value: '' }, '建立独立人物卡'), cast.map(p => h('option', { key: p.id, value: p.id }, '合并到 ' + p.name))) : null) : null))
            : h('p', null, '本章没有新候选。可手动补充原文中的姓名。'),
            studioLabel('补充姓名', manualName, setManualName, { maxLength: 24 }),
            h('div', { className: 'fic-actions' }, studioButton('查原文', () => jump({ chapter: quick.chapter, quote: manualName })),
              studioButton('加入候选', async () => {
                try {
                  const body = await face.chapter(quick.chapter, project);
                  const name = manualName.trim();
                  if (!name || !body.text.includes(name)) throw Error('原文里没有这个姓名。');
                  const offset = Math.max(0, body.text.indexOf(name) - 12);
                  setQuick(prev => prev === quick ? { ...prev, rows: [...prev.rows, { name, selected: true, aliases: '', merge: '',
                    evidence: { chapter: quick.chapter, offset, quote: body.text.slice(offset, offset + name.length + 30) } }] } : prev);
                  setManualName('');
                } catch (error) { studioIssue(error); }
              }, false, !manualName.trim())),
            studioButton('确认所选人物（' + selected.length + '）', () => writeStudio('people', { ...params, rows: selected },
              '所选人物已写入本书资料库'), true, changed || !selected.length),
          ));
      }
      async function previewDelta(change) {
        const seq = ++studioSeq.current;
        setBusy('分析影响');
        try {
          const preview = await callStudio('preview', { change });
          if (seq === studioSeq.current) goSheet('impact', { preview, change, revision: data.revision });
        } catch (error) { studioIssue(error); }
        finally { setBusy(''); }
      }
      function knowledgeSheet() {
        const options = ['全部人物', ...cast.map(p => p.name)];
        const shown = lineage.rows.filter(r => !sheet.filter || r.person === sheet.filter);
        return studioWrap('人物知情时间线',
          h('p', null, chapterTitle(activeChapter) + ' · 按当前章判断。资料不足时保留未知。'),
          h('select', { 'aria-label': '筛选人物', value: sheet.filter || '', onChange: e => setSheet({ ...sheet, filter: e.target.value }) },
            options.map((p, i) => h('option', { key: i, value: i ? p : '' }, p))),
          h('label', { className: 'fic-checkrow' }, h('input', { type: 'checkbox', checked: !!sheet.future,
            onChange: e => setSheet({ ...sheet, future: e.target.checked }) }), '展开后文证据（含剧透）'),
          shown.length ? shown.map(r => h('div', { key: r.who + r.secret, className: 'fic-review-person' },
            h('b', null, r.person + ' · ' + ({ known: '已知情', unknown: '资料不足', later: '尚未得知' })[r.state]),
            h('p', null, r.what, r.from ? ' · ' + r.from + ' 起' : '', r.override ? ' · 本作改写' : ''),
            r.original && r.override ? h('small', null, '原著从 ' + r.original + ' 起') : null,
            r.evidence.map((e, i) => h('button', { type: 'button', className: 'fic-proof', key: i, onClick: () => jump(e) }, e.chapter + '　' + e.quote)),
            sheet.future && r.state !== 'known' ? studioButton('本章提前知情', () => previewDelta({
              kind: 'knowledge', title: r.person + '提前知情', fromChapter: activeChapter,
              statement: r.person + '从本章起已得知「' + r.what + '」。', subjects: [r.person], knowledge: { who: r.who, secret: r.secret },
            })) : null)) : h('p', null, '还没有已确认的知情关系。'),
          cast.length ? studioButton('记录知情时间', () => collect(activeChapter, 'secret'), true)
            : studioButton('先整理人物', () => collect(activeChapter), true));
      }
      async function reviewImpact(row) {
        const seq = ++studioSeq.current;
        setBusy('复核后文');
        try {
          const preview = await callStudio('review', { id: row.id });
          if (seq === studioSeq.current) goSheet('impact', { review: true, preview, change: preview.change, revision: data.revision });
        } catch (error) { studioIssue(error); }
        finally { setBusy(''); }
      }
      function impactSheet() {
        const { change, preview } = sheet;
        const { impact } = preview;
        return studioWrap(sheet.review ? '复核改写影响' : '改写影响预览',
          h('b', null, change.title), h('p', null, change.statement),
          h('div', { className: 'fic-callout' }, '《' + (data.title || project) + '》 · ' + (data.activeBranch || '主线') + ' · 修订 ' + sheet.revision,
            h('p', null, (change.fromChapter ? '从 ' + change.fromChapter + ' 起' : '全书生效') + '。写入本项目共享设定，不修改原著与正文。可在「本作」撤销。')),
          h('b', null, '建议复核 ' + impact.count + ' 章' + (impact.count > 60 ? '（前 60 章）' : '')),
          h('p', null, '按人物、原句、任务卡与知情时点匹配，提及不代表矛盾。'),
          impact.characters.length ? h('small', null, '关联人物　' + impact.characters.join('、')) : null,
          !change.knowledge && (impact.secrets.length || impact.count) ? h('label', { className: 'fic-checkrow' },
            h('input', { type: 'checkbox', checked: !!sheet.future, onChange: e => setSheet({ ...sheet, future: e.target.checked }) }), '展开后文原句与线索（含剧透）') : null,
          (change.knowledge || sheet.future) && impact.secrets.length ? h('small', null, '关联线索　' + impact.secrets.join('、')) : null,
          impact.rows.map(r => h('div', { key: r.chapter, className: 'fic-review-person' },
            h('b', null, r.chapter + ' · ' + r.title), h('small', null, r.reasons.join('、')),
            r.evidence && (change.knowledge || sheet.future || r.chapter === change.fromChapter) ? h('button', { type: 'button', className: 'fic-proof', onClick: () => jump(r.evidence) }, r.evidence.quote) : null)),
          sheet.review ? studioButton('返回列表', returnSheet) :
          h('div', { className: 'fic-actions' }, studioButton('取消', returnSheet),
            studioButton('确认改写', () => writeStudio('apply', { change, digest: preview.digest }, '已应用到本作，可在本作页撤销'), true, data.revision !== sheet.revision)));
      }
      function toolsSheet() {
        return studioWrap('会话工具',
          h('b', null, enabled ? '本会话的 AI 可使用同人工具' : '本会话的 AI 未启用同人工具'),
          h('p', null, status.controlled ? '当前由故事总控管理，请使用 /cue 查看总控状态。' : '独立模式。开关会记住为下次启动的偏好。打开或收起侧栏不改变开关。'),
          status.controlled ? null : studioButton(enabled ? '关闭同人工具' : '启用同人工具', async () => {
            const ok = await run('切换工具', () => enabled ? face.disable() : face.enable());
            if (ok) { setSheet(null); setNotice(null); }
          }, true));
      }
      function chapterBar() {
        if (!scenes.length) return null;
        return h('select', { className: 'fic-current', 'aria-label': '切换章节', value: activeChapter, disabled: !!busy,
          onChange: e => { clearReader(); setNotice(null); switchWritingChapter(e.target.value); } },
          scenes.map(ch => h('option', { key: ch.id, value: ch.id }, ch.id + '　' + (ch.title || ''))));
      }


      const header = h(
        'div',
        { className: 'fic-head' },
        h(
          'div',
          { className: 'fic-head-row' },
          h('span', { className: 'fic-title' }, TITLE),
          h('span', { style: { flex: 1 } }),
          data ? h('button', { type: 'button', className: 'fic-switch' + (enabled ? ' active' : ''),
            onClick: () => goSheet('tools'), title: '会话工具状态' },
            h('span', null), (status.controlled ? '总控' : '工具') + (enabled ? '已开' : '已关')) : null,
          iconButton({ icon: 'refresh', title: refreshing ? '刷新中…' : '刷新', onClick: manualRefresh, loading: refreshing, disabled: refreshing || !!busy }),
          face.hide ? iconButton({ icon: 'close', title: '收起同人工作室', onClick: face.hide }) : null,
        ),
        h('div', { className: 'fic-books' }, projectSelect(),
          project ? h('button', { type: 'button', className: 'fic-pill', disabled: !!busy, onClick: () => goSheet('library') }, '书库') : null,
          button({ small: true, variant: project ? 'ghost' : 'primary', disabled: !!busy, onClick: () => {
            if (importOpen) importInput.current?.focus();
            else { setNotice(null); setSheet(null); setImportOpen(true); }
          }, children: '导入原著' })),
        !importOpen && book ? chapterBar() : null,
        h('div', { role: 'status', className: 'fic-feedback', style: { color: feedback.includes('失败') ? c.error : c.sub } },
          refreshing ? '正在刷新…' : feedback),
      );

      const TAB_ITEMS = [
        { key: 'write', label: '本章' }, { key: 'canon', label: '原著' },
        { key: 'delta', label: '本作' }, { key: 'plot', label: '剧情' },
      ];
      const tabBar = h(
        'div',
        { className: 'fic-tabs', role: 'tablist' },
        TAB_ITEMS.map(function (item) {
          const active = !importOpen && tab === item.key;
          return h(
            'button',
            {
              key: item.key,
              type: 'button',
              role: 'tab',
              'aria-selected': active ? 'true' : 'false',
              className: 'fic-tab',
              onKeyDown: function (event) {
                const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
                if (!keys.includes(event.key)) return;
                const buttons = event.currentTarget.parentElement.querySelectorAll('[role=tab]');
                const index = TAB_ITEMS.indexOf(item);
                const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (index + (event.key === 'ArrowLeft' ? -1 : 1) + buttons.length) % buttons.length;
                event.preventDefault(); buttons[next].focus(); buttons[next].click();
              },
              disabled: !!busy,
              onClick: function () {
                clearReader(); setImportOpen(false); setNotice(null); setTab(item.key);
                if (item.key === 'canon' && tab === 'canon' && (sub === 'comic' || sub === 'hongguo')) setSub('characters');
              },
            },
            item.label,
          );
        }),
      );

      const SETTING_ITEMS = [
        { key: 'characters', label: '人物', count: book ? book.characters.length : 0 },
        { key: 'factions', label: '势力', count: book ? book.factions.length : 0 },
        { key: 'relations', label: '关系', count: book ? book.matrix.people.length : 0 },
        { key: 'world', label: '世界', count: book ? book.world.rules.length : 0 },
        { key: 'conflicts', label: '冲突', count: book ? book.conflicts.length : 0 },
        { key: 'source', label: '原文', count: chapters.length },
      ];

      function chips() {
        const pendingByBucket = {};
        pending.forEach(function (row) { pendingByBucket[row.bucket] = (pendingByBucket[row.bucket] || 0) + 1; });
        const flag = function (key) {
          if (key === 'characters') return (pendingByBucket.characters || 0) > 0;
          if (key === 'world') return (pendingByBucket.worldRules || 0) > 0;
          return false;
        };
        return h(
          'div',
          { className: 'fic-chips', role: 'toolbar' },
          SETTING_ITEMS.map(function (item) {
            const active = sub === item.key;
            return h(
              'button',
              {
                key: item.key,
                type: 'button',
                className: 'fic-chip', title: item.label + ' · ' + item.count,
                'aria-pressed': active ? 'true' : 'false',
                onClick: function () { clearReader(); setSub(item.key); },
              },
              item.label,
              h('span', { className: 'n' }, String(item.count || 0)),
              flag(item.key) ? h('span', { className: 'flag', title: '有未确认条目' }) : null,
            );
          }),
        );
      }

      function chapterFooter() {
        if (!activeChapter || tab !== 'write' || importOpen) return null;
        return h('div', { className: 'fic-bottom' },
          h('div', { className: 'fic-actions' },
            h('button', { type: 'button', className: 'fic-btn', disabled: !!busy || !cast.length,
              onClick: () => openWriting(activeChapter, 'check') }, h(Icon, { name: 'check', size: 15 }), '查草稿'),
            h('button', { type: 'button', className: 'fic-btn primary', disabled: !!busy || !cast.length,
              onClick: () => openWriting(activeChapter, 'prompt') }, h(Icon, { name: 'pen', size: 15 }), '预览起稿指令')),
          h('small', null, cast.length ? '原著只读，复制后由你发送' : '先确认本书人物，再检查草稿或起稿'));
      }
      function writeView() {
        const missions = (data && data.missions) || {};
        const chapterId = activeChapter;
        if (!chapterId) return emptyState('还没有可写的正文章节', '序言只供查阅。请检查原著分章。');
        const mission = chapterId ? missions[chapterId] : null;
        const draft = missionDraft && missionDraft.chapter === chapterId ? missionDraft : null;
        const checked = writing.checked;
        const summary = (checked && checked.summary) || null;

        const saveMissionDraft = async function () {
          const value = missionDraft || {};
          await run('保存任务卡', async function () {
            const payload = {
              goal: value.goal || ' ',
              arc: value.arc || ' ',
              beats: String(value.beats || '').split(/\n/).map(s => s.trim()).filter(Boolean),
              openQuestions: String(value.openQuestions || '').split(/\n/).map(s => s.trim()).filter(Boolean),
            };
            if (payload.beats.length > 7 || payload.openQuestions.length > 10) throw new Error('请保留至多 7 条节拍、10 条开放问题。');
            await face.planSet(chapterId, payload, project || undefined);
            ++contractSeq.current;
            setWriting(prev => ({ ...prev, phase: 'idle', tags: null, markdown: '', checked: null }));
            setMissionDraft(null);
            // 刷新由外层 run() 统一做一次；这里再 refresh() 会重复两次读。v0.2.3 去掉。
          });
        };

        const missionCard = draft
          ? h('div', { className: 'fic-mission' },
            h('div', { className: 'fic-mission-head' },
              h('span', { className: 't' }, '章节任务卡'),
              h('span', { className: 'fic-tag brand' }, chapterId),
              h('span', { style: { flex: 1 } }),
              h('button', { type: 'button', className: 'fic-link', onClick: saveMissionDraft, disabled: !!busy }, '保存'),
              h('button', { type: 'button', className: 'fic-link muted', onClick: function () { setMissionDraft(null); } }, '取消'),
            ),
            h('div', { className: 'fic-mission-body' },
              h('div', { className: 'fic-field' },
                h('span', { className: 'k' }, '本章要干'),
                h('div', { style: { flex: 1 } },
                  h('textarea', {
                    ref: goalBox, value: draft.goal || '', rows: 2, placeholder: '一句话：这一章要让什么发生？',
                    onChange: function (event) { setMissionDraft(Object.assign({}, draft, { goal: event.target.value })); },
                    style: { width: '100%', resize: 'vertical', fontSize: 12, fontFamily: 'inherit', lineHeight: 1.6, padding: 6, borderRadius: 7, border: '1px solid ' + c.border2, background: c.layer, color: c.text, boxSizing: 'border-box' },
                  })),
              ),
              h('div', { className: 'fic-field' },
                h('span', { className: 'k' }, '情绪曲线'),
                h('div', { style: { flex: 1 } },
                  h('input', {
                    value: draft.arc || '', placeholder: '提防 → 松动 → 又一记冷下去',
                    onChange: function (event) { setMissionDraft(Object.assign({}, draft, { arc: event.target.value })); },
                    style: { width: '100%', fontSize: 12, fontFamily: 'inherit', padding: '5px 6px', borderRadius: 7, border: '1px solid ' + c.border2, background: c.layer, color: c.text, boxSizing: 'border-box' },
                  })),
              ),
              h('div', { className: 'fic-field' },
                h('span', { className: 'k' }, '节拍'),
                h('div', { style: { flex: 1 } },
                  h('textarea', {
                    value: draft.beats || '', rows: 4, placeholder: '一行一个节拍（最多 7 条）',
                    onChange: function (event) { setMissionDraft(Object.assign({}, draft, { beats: event.target.value })); },
                    style: { width: '100%', resize: 'vertical', fontSize: 12, fontFamily: 'inherit', lineHeight: 1.6, padding: 6, borderRadius: 7, border: '1px solid ' + c.border2, background: c.layer, color: c.text, boxSizing: 'border-box' },
                  })),
              ),
              h('div', { className: 'fic-field' },
                h('span', { className: 'k' }, '开放问题'),
                h('div', { style: { flex: 1 } },
                  h('textarea', {
                    value: draft.openQuestions || '', rows: 2, placeholder: '写之前要拍板的事；会进契约的「不确定」段',
                    onChange: function (event) { setMissionDraft(Object.assign({}, draft, { openQuestions: event.target.value })); },
                    style: { width: '100%', resize: 'vertical', fontSize: 12, fontFamily: 'inherit', lineHeight: 1.6, padding: 6, borderRadius: 7, border: '1px solid ' + c.border2, background: c.layer, color: c.text, boxSizing: 'border-box' },
                  })),
              ),
            ),
          )
          : h('div', { className: 'fic-goal' },
              h('div', { className: 'fic-between' }, h('span', null, '本章目标'),
                h('button', { type: 'button', className: 'fic-link', onClick: () => {
                  if (!mission) return beginMission(chapterId);
                  setMissionDraft({ chapter: chapterId, goal: mission.goal || '', arc: mission.arc || '',
                    beats: (mission.beats || []).join('\n'), openQuestions: (mission.openQuestions || []).join('\n') });
                  requestAnimationFrame(() => goalBox.current?.focus());
                } }, h(Icon, { name: 'pen', size: 14 }), mission ? '编辑' : '写任务卡')),
              h('b', null, mission?.goal || mission?.title || '这一章，你想改变什么？'),
              mission ? h('small', null, [mission.pov, mission.placeTime, mission.arc].filter(Boolean).join(' · ') || chapterTitle(chapterId)) :
                h('small', null, '先记下一句话目标，起稿时可以直接带入。'),
              mission && (mission.beats?.length || mission.openQuestions?.length || mission.readerExpectation || mission.anchors?.length || mission.avoid?.length)
                ? h('details', null, h('summary', null, '节拍与开放问题'),
                    (mission.beats || []).map((v, i) => h('div', { key: i }, (i + 1) + '. ' + v)),
                    (mission.openQuestions || []).map((v, i) => h('div', { key: 'q' + i }, '待定 · ' + v)),
                    [mission.readerExpectation, ...(mission.anchors || []), ...(mission.avoid || [])].filter(Boolean).map((x, i) => h('small', { key: i }, x))) : null);
        const later = lineage.rows.filter(r => r.state === 'later');
        return h('div', { className: 'fic-home' },
          missionCard,
          !cast.length ? h('section', { className: 'fic-callout' },
            h('b', null, '原著已分章，先确认人物'), h('p', null, '核对人名和原句后，就能生成本章约束。原著保持只读。'),
            studioButton('整理本章人物', () => collect(chapterId), true)) : null,
          reviewCount ? h('section', { className: 'fic-callout warning' }, h('b', null, '待核对 ' + reviewCount + ' 项'),
            h('p', null, pending.length + ' 条提案 · ' + contradictions.length + ' 条设定矛盾'),
            studioButton('查看待办', () => goSheet('review', { tab: pending.length ? 'pending' : 'contradictions' }))) : null,
          summary ? h('section', { className: 'fic-callout' + (summary.blockers || summary.warnings ? ' warning' : '') },
            h('b', null, summary.blockers || summary.warnings ? '这段草稿需要核对' : '这段草稿已检查'),
            h('p', null, '阻断 ' + summary.blockers + ' · 提醒 ' + summary.warnings + ' · 已忽略 ' + (summary.waived || 0)),
            studioButton('看详情', () => openWriting(chapterId, 'check'))) :
          later.length ? h('section', { className: 'fic-callout warning' }, h('b', null, '留意这章的知情时间'),
            h('p', null, later[0].person + '还有尚未得知的线索。写作时请留意角色视角。'),
            studioButton('看原著依据', () => goSheet('knowledge'))) : null,
          h('div', { className: 'fic-between' }, h('b', null, '写作资料'), h('small', null, '本章范围')),
          deltaData.items.filter(r => r.reviewChapters?.includes(chapterId)).map(row =>
            h('div', { key: row.id }, studioRow('plot', '复核本章改写', row.title, () => reviewImpact(row)))),
          studioRow('user', '人物知情', cast.length ? '谁能说什么，从哪一章开始' : '先整理人物，再登记知情时点', () => goSheet('knowledge')),
          studioRow('plot', '原著锚点', chapterTitle(chapterId) + ' · 只读', () => jump({ chapter: chapterId })),
          studioRow('flag', '场景约束', cast.length ? '视角、称呼、知情与本作改动' : '先确认人物并核对原文', () => cast.length ? openWriting(chapterId) : collect(chapterId)),
          studioRow('bell', '待办', reviewCount ? reviewCount + ' 项等待确认' : '查看原著提案与矛盾', () => goSheet('review', { tab: pending.length ? 'pending' : 'contradictions' })),
          (data && data.beat && data.beat.available)
            ? h('div', { className: 'fic-sect' },
              h('div', { className: 'fic-sect-head' }, h('span', { className: 'fic-sect-title' }, 'beat 账本'), h('span', { className: 'fic-sect-meta' }, '只读')),
              h('div', { className: 'fic-card flat' },
                h('div', { style: { fontSize: 11.5, color: c.sub, lineHeight: 1.7 } },
                  '《' + data.beat.book + '》：已拍板 ' + data.beat.decided + ' 条，待拍板 ' + data.beat.open + ' 条。这一章要写的事如果已经拍过板，不要再在这里重复登记。')))
            : null,
        );
      }

      // 原著导入独立于当前项目和选中的标签页。
      function importPanel() {
        const preview = importPreview;
        const doPreview = async function (targetOverride) {
          if (busy || pickingDir) return;
          const seq = ++previewSeq.current;
          const target = String(targetOverride || importPath || '').trim();
          if (!target) { setNotice({ tone: c.warn, text: '先填一个本地 txt/md 路径，或用「选择目录」。' }); return; }
          setImportPreview({ phase: 'loading' });
          try {
            const data = await face.preview(target);
            if (seq !== previewSeq.current) return;
            if (!data?.digest || !data.project) throw new Error('请重启 DSH 以加载新版同人工作室。');
            setNotice(null);
            setImportPreview({ phase: 'ready', data: data });
          } catch (error) {
            if (seq !== previewSeq.current) return;
            setImportPreview({ phase: 'error', error: String((error && error.message) || error) });
          }
        };
        const doImport = async function () {
          if (busy || preview?.phase !== 'ready' || !canLeave()) return;
          setBusy('导入');
          try {
            const result = await face.importSource(preview.data.file, preview.data.project, preview.data.digest);
            props.changeProject(result.project, result.text);
          } catch (error) {
            setNotice({ tone: c.error, text: '导入失败：' + String((error && error.message) || error) });
          } finally {
            setBusy('');
          }
        };
        const doPickDir = async function () {
          const request = ++pickerSeq.current;
          setPickingDir(true);
          try {
            const picked = await face.pickDir();
            if (request !== pickerSeq.current) return;
            if (!picked || !picked.ok) {
              setNotice({ tone: c.warn, text: (picked && picked.text) || '这个宿主不能弹系统选择器，请直接填路径。' });
              return;
            }
            if (picked.cancelled || !picked.path) return;
            const listed = await face.files(picked.path);
            if (request !== pickerSeq.current) return;
            ++previewSeq.current;
            setImportPath('');
            setImportPreview(null);
            setImportFiles(listed);
          } catch (error) {
            if (request !== pickerSeq.current) return;
            setNotice({ tone: c.warn, text: '打开选择器失败：' + String((error && error.message) || error) });
          } finally {
            if (request === pickerSeq.current) setPickingDir(false);
          }
        };
        const pickFile = function (file) {
          if (busy || pickingDir) return;
          setImportPath(file.path);
          setImportPreview(null);
          doPreview(file.path);
        };
        return h(
          'div',
          { style: { marginTop: 10, padding: '10px 11px', border: '1px solid ' + c.border2, borderRadius: 11, background: c.layer2 } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 } },
            h('span', { style: { color: c.sub, fontSize: 11.5, flex: 1, minWidth: 0 } }, '导入原著（txt / md，UTF-8 或 GB18030）'),
            button({ small: true, disabled: !!busy, onClick: closeImport, children: '取消导入' }),
            button({ small: true, icon: 'source', disabled: pickingDir || !!busy, onClick: doPickDir, children: pickingDir ? '选择中…' : '选择目录' }),
          ),
          h('div', { style: { display: 'flex', gap: 6 } },
            h('input', {
              type: 'text', ref: importInput, autoFocus: true, disabled: !!busy || pickingDir, value: importPath, placeholder: 'D:\\books\\我的原著.txt',
              onChange: function (event) { ++previewSeq.current; setImportPath(event.target.value); setImportPreview(null); },
              onKeyDown: function (event) { if (event.key === 'Enter') doPreview(); },
              style: {
                flex: 1, minWidth: 0, appearance: 'none', border: '1px solid ' + c.border2,
                background: c.layer, color: c.text, borderRadius: 8, padding: '5px 8px',
                fontSize: 12, lineHeight: '18px', fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box',
              },
            }),
            button({
              small: true, disabled: pickingDir || !!busy || preview?.phase === 'loading',
              onClick: function () { doPreview(); },
              children: preview && preview.phase === 'loading' ? '解析中…' : '预览',
            }),
            preview && preview.phase === 'ready'
              ? button({ variant: 'primary', small: true, disabled: !!busy || pickingDir, onClick: doImport, children: busy === '导入' ? '导入中…' : preview.data.duplicate ? '打开已有项目' : '确认导入' })
              : null,
          ),
          importFiles
            ? h('div', { style: { marginTop: 8, padding: '7px 8px', borderRadius: 9, border: '1px solid ' + c.border, background: c.layer } },
                h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 } },
                  h('span', { style: { color: c.faint, fontSize: 10, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, importFiles.dir),
                  h('button', {
                    type: 'button', onClick: function () { setImportFiles(null); },
                    style: { appearance: 'none', border: 'none', background: 'transparent', color: c.faint, fontSize: 10, cursor: 'pointer', fontFamily: 'inherit', padding: 0 },
                  }, '收起'),
                ),
                importFiles.files && importFiles.files.length
                  ? h('div', { style: { maxHeight: 160, overflow: 'auto' } },
                      importFiles.files.map(function (file) {
                        return h('button', {
                          key: file.path, type: 'button', onClick: function () { pickFile(file); },
                          style: {
                            display: 'flex', alignItems: 'baseline', gap: 8, width: '100%', textAlign: 'left',
                            appearance: 'none', background: 'transparent', border: 'none', borderBottom: '1px solid ' + c.border,
                            padding: '3px 2px', color: c.text, fontSize: 11, fontFamily: 'inherit', cursor: 'pointer',
                          },
                        },
                          h('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, file.name),
                          h('span', { style: { color: c.faint, fontSize: 10, flexShrink: 0 } }, Math.max(1, Math.round(file.bytes / 1024)) + ' KB'),
                        );
                      }),
                    )
                  : h('div', { style: { color: c.faint, fontSize: 10.5, padding: '3px 0' } }, '这个目录里没有 txt/md（≤20MB）。'),
              )
            : null,
          preview && preview.phase === 'error'
            ? h('div', { style: { color: c.error, fontSize: 11, marginTop: 6, lineHeight: 1.6 } }, '预览失败：' + preview.error)
            : null,
          preview && preview.phase === 'ready'
            ? h('div', { style: { marginTop: 8 } },
                h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                  h('span', { style: { color: c.text, fontSize: 12, fontWeight: 600 } }, preview.data.title || '(未命名)'),
                  chip(preview.data.encoding, c.business),
                  chip(preview.data.chars + ' 字', c.sub),
                  chip(preview.data.chapterCount + ' 章', c.sub),
                  preview.data.duplicate ? chip('已导入过·去重', c.warn) : null,
                ),
                h('div', { style: { marginTop: 6, maxHeight: 150, overflow: 'auto' } },
                  (preview.data.chapters || []).slice(0, 12).map(function (ch) {
                    return h('div', { key: ch.id, style: { display: 'flex', gap: 6, alignItems: 'baseline', padding: '2px 0', fontSize: 10.5, color: c.sub, borderBottom: '1px solid ' + c.border } },
                      h('span', { style: { color: c.faint, width: 34, flexShrink: 0 } }, ch.id),
                      h('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, ch.title || '(无题)'),
                      h('span', { style: { color: c.faint, flexShrink: 0 } }, ch.chars + ' 字'),
                    );
                  }),
                  (preview.data.chapters || []).length > 12
                    ? h('div', { style: { color: c.faint, fontSize: 10, paddingTop: 4 } }, '…共 ' + preview.data.chapters.length + ' 章')
                    : null,
                ),
              )
            : null,
          h('div', { style: { color: c.faint, fontSize: 10.5, marginTop: 5, lineHeight: 1.6 } },
            '选择目录后点选文件，或直接填写路径预览。新原著将创建独立项目，原项目保持不变。'),
        );
      }

      // ── 设定 · 人物 ─────────────────────────────────────────────────────────
      function characterGrid() {
        const q = String(query || '').trim();
        const roles = Array.from(new Set((book.characters || []).map(function (x) { return x.role; }).filter(Boolean)));
        const list = (book.characters || []).filter(function (ch) {
          if (roleFilter !== 'all' && ch.role !== roleFilter) return false;
          if (!q) return true;
          return [ch.name, ch.summary, (ch.aliases || []).join(' '), ch.role].join(' ').indexOf(q) >= 0;
        });
        return h(
          'div',
          { style: { padding: '9px 10px 96px' } },
          h('div', { style: { display: 'flex', gap: 6, alignItems: 'center' } },
            h('div', { style: { position: 'relative', flex: 1, minWidth: 0 } },
              h('div', { style: { position: 'absolute', left: 8, top: 6, color: c.faint } }, h(Icon, { name: 'search', size: 13 })),
              h('input', {
                type: 'text', value: query, placeholder: '搜索人物…',
                onChange: function (event) { setQuery(event.target.value); },
                style: {
                  width: '100%', boxSizing: 'border-box', appearance: 'none', border: '1px solid ' + c.border,
                  background: c.layer2, color: c.text, borderRadius: 8, padding: '4px 8px 4px 26px',
                  fontSize: 11.5, lineHeight: '18px', fontFamily: 'inherit', outline: 'none',
                },
              }),
            ),
            h('select', {
              value: roleFilter,
              onChange: function (event) { setRoleFilter(event.target.value); },
              style: {
                appearance: 'none', border: '1px solid ' + c.border, background: c.layer2, color: c.sub,
                borderRadius: 8, padding: '4px 6px', fontSize: 11, fontFamily: 'inherit', outline: 'none', maxWidth: 80,
              },
            },
              h('option', { value: 'all' }, '全部'),
              roles.map(function (role) { return h('option', { key: role, value: role }, role); }),
            ),
            h('button', {
              type: 'button', className: 'fic-link',
              onClick: function () { setSheet({ kind: 'batch' }); },
              style: { whiteSpace: 'nowrap' },
            }, '批量'),
          ),
          list.length
            ? h('div', { className: 'fic-people', style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, marginTop: 8 } },
                list.map(function (ch) { return characterCard(ch); }))
            : (book.characters.length ? emptyState('没有匹配的角色', '换个关键词，或把筛选切回全部。')
              : emptyState('原著已分章，还没有人物卡', '导入不会自动提取人物。可先检索原文，已有的提案在待办中确认。', button({
                small: true, onClick: () => setSub('source'), children: '打开原文检索',
              }))),
          list.length
            ? h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 10, padding: '8px 2px', borderTop: '1px dashed ' + c.border } },
              h('span', { style: { fontSize: 11, color: c.faint } },
                '共 ' + list.length + ' 人' + (roleFilter && roleFilter !== 'all' ? '（已按「' + roleFilter + '」筛选）' : '')),
              h('button', {
                type: 'button', className: 'fic-link', style: { marginLeft: 'auto' },
                onClick: function () { setSub('source'); },
              }, '按章节看全部出场 ›'))
            : null,
        );
      }

      function characterCard(ch) {
        return h(
          card,
          {
            key: ch.id,
            onClick: function () { setSheet({ kind: 'character', id: ch.id }); },
            padding: '11px 10px 9px',
            // v0.2.0：去掉每张卡一套彩色渐变顶边（不承载信息，只是噪音）。
            // 人物的色相只在头像上出现一次。
            style: { position: 'relative', overflow: 'hidden' },
          },
          ch.status !== 'confirmed' ? h('span', { className: 'fic-tag warn', style: { position: 'absolute', top: 8, right: 8 } }, '待确认') : null,
          h('div', { style: { display: 'flex', gap: 8, alignItems: 'center' } },
            h(CharacterAvatar, {
              name: ch.name, size: 44, role: ch.role, characterId: ch.id,
              avatarInfo: ch.avatar, face: face, project: activeProject(), showDot: true,
            }),
            h('div', { style: { minWidth: 0, flex: 1 } },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 4 } },
                h('span', { style: { color: c.text, fontSize: 13.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, ch.name),
                ch.status !== 'confirmed' ? statusChip(ch.status) : null,
              ),
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 4, marginTop: 3, minWidth: 0 } },
                chip(ch.role, c.brand, { fontSize: 9.5, lineHeight: '15px', padding: '0 5px' }),
                (ch.aliases || []).length
                  ? h('span', { style: { color: c.faint, fontSize: 10.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, ch.aliases.join(' / '))
                  : null,
              ),
            ),
          ),
          h('div', { style: { color: c.sub, fontSize: 11, lineHeight: 1.55, marginTop: 6, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' } }, ch.summary),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginTop: 6, color: c.faint, fontSize: 10 } },
            h('span', null, '出场 ' + chapterRange(ch.firstChapter, ch.lastChapter)),
            h('span', { style: { marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 3 } },
              h(Icon, { name: 'quote', size: 11 }),
              String(ch.mentions),
            ),
          ),
        );
      }

      // ── 设定 · 本作（Fic Canon）─────────────────────────────────────────────
      function deltaView() {
        const items = deltaData.items || [];
        const kinds = [
          ['premise', '前提'],
          ['character', '人物'],
          ['relationship', '关系'],
          ['timeline', '时间线'],
          ['knowledge', '知情'],
          ['world', '世界'],
          ['address', '称呼'],
          ['other', '其他'],
        ];
        const inputStyle = {
          width: '100%', boxSizing: 'border-box', appearance: 'none', border: '1px solid ' + c.border,
          background: c.layer2, color: c.text, borderRadius: 8, padding: '6px 8px',
          fontSize: 11.5, lineHeight: '18px', fontFamily: 'inherit', outline: 'none',
        };
        const areaStyle = Object.assign({}, inputStyle, { resize: 'vertical', minHeight: 54, lineHeight: 1.65 });
        const savePremiseNow = function () {
          return run('保存本作前提', function () {
            return face.savePremise(String(premiseDraft || ''), project || undefined);
          });
        };
        const addNow = () => previewDelta({ ...deltaDraft, fromChapter: deltaDraft.fromChapter.trim() || null });
        return h(
          'div',
          { style: { padding: '10px 11px 96px' } },
          h('div', { style: { color: c.text, fontSize: 13.5, fontWeight: 600 } }, '本作设定'),
          h('div', { style: { color: c.faint, fontSize: 10.5, lineHeight: 1.65, marginTop: 3 } },
            '作者明确改过的原著事实。会写进契约最前面的【本作】段，优先于原著；'
            + '带「放过」的条目会让检查器不再按原著报同类问题。'),
          sectionLabel('本作前提'),
          h('textarea', {
            value: premiseDraft === null ? deltaData.premise : premiseDraft,
            rows: 2,
            placeholder: '一句话说清这本同人从哪一刻开始不一样，例如：裴照在 ch002 就认出了沈砚，而不是等到 ch005。',
            onChange: function (event) { setPremiseDraft(event.target.value); },
            style: areaStyle,
          }),
          h('div', { style: { display: 'flex', gap: 6, marginTop: 5 } },
            button({ small: true, variant: 'primary', disabled: busy === '保存本作前提', onClick: savePremiseNow, children: '保存前提' }),
          ),
          sectionLabel('改动清单', h('span', { style: { color: c.faint, fontSize: 10.5 } }, items.length + ' 条')),
          deltaFormOpen
            ? h('div', { style: { background: c.card, border: '1px solid ' + c.border, borderRadius: 10, padding: '9px 10px', marginBottom: 7 } },
                h('div', { style: { display: 'flex', gap: 6, marginBottom: 5 } },
                  h('select', {
                    value: deltaDraft.kind,
                    onChange: function (event) { setDeltaDraft(Object.assign({}, deltaDraft, { kind: event.target.value })); },
                    style: Object.assign({}, inputStyle, { flex: 1 }),
                  }, kinds.map(function (k) { return h('option', { key: k[0], value: k[0] }, k[1]); })),
                  h('input', {
                    type: 'text', value: deltaDraft.fromChapter, placeholder: '从 ch002 起（可空）',
                    onChange: function (event) { setDeltaDraft(Object.assign({}, deltaDraft, { fromChapter: event.target.value })); },
                    style: Object.assign({}, inputStyle, { width: 120, flex: '0 0 120px' }),
                  }),
                ),
                h('input', {
                  type: 'text', value: deltaDraft.title, placeholder: '一句话标题，如 裴照与沈砚是恋人',
                  onChange: function (event) { setDeltaDraft(Object.assign({}, deltaDraft, { title: event.target.value })); },
                  style: Object.assign({}, inputStyle, { marginBottom: 5 }),
                }),
                h('textarea', {
                  value: deltaDraft.statement, rows: 3,
                  placeholder: '本作里改成什么、和原著哪里冲突、从哪一章起生效。',
                  onChange: function (event) { setDeltaDraft(Object.assign({}, deltaDraft, { statement: event.target.value })); },
                  style: Object.assign({}, areaStyle, { marginBottom: 5 }),
                }),
                h('input', {
                  type: 'text', value: deltaDraft.subjects, placeholder: '涉及人物，逗号分隔（可空）',
                  onChange: function (event) { setDeltaDraft(Object.assign({}, deltaDraft, { subjects: event.target.value })); },
                  style: Object.assign({}, inputStyle, { marginBottom: 6 }),
                }),
                h('div', { style: { display: 'flex', gap: 6 } },
                  button({ small: true, variant: 'primary', disabled: busy === '添加本作设定', onClick: addNow, children: '预览影响' }),
                  button({ small: true, onClick: function () { setDeltaFormOpen(false); }, children: '取消' }),
                ),
              )
            : button({ small: true, icon: 'pen', onClick: () => { setDeltaDraft(prev => ({ ...prev, fromChapter: prev.fromChapter || activeChapter })); setDeltaFormOpen(true); }, children: '添加本作改动' }),
          items.length
            ? h('div', { style: { display: 'grid', gap: 6, marginTop: 7 } },
                items.map(function (row) {
                  return h('div', {
                    key: row.id,
                    style: {
                      background: c.card, border: '1px solid ' + c.border, borderLeft: '3px solid ' + c.brand,
                      borderRadius: '0 9px 9px 0', padding: '7px 9px',
                    },
                  },
                    h('div', { style: { display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' } },
                      chip((kinds.find(function (k) { return k[0] === row.kind; }) || ['other', '其他'])[1], c.brand, { fontSize: 9.5 }),
                      h('span', { style: { color: c.text, fontSize: 12, fontWeight: 600, flex: 1, minWidth: 0 } }, row.title),
                      studioButton('复核后文', () => reviewImpact(row)),
                      h('button', {
                        type: 'button', onClick: () => goSheet('undo', { row }),
                        style: { appearance: 'none', border: 'none', background: 'transparent', color: c.faint, cursor: 'pointer', fontFamily: 'inherit', fontSize: 10.5, padding: 0 },
                      }, '撤销改写'),
                    ),
                    h('div', { style: { color: c.sub, fontSize: 11, lineHeight: 1.6, marginTop: 3 } }, row.statement),
                    h('div', { style: { display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 } },
                      row.fromChapter ? chip('从 ' + row.fromChapter, c.faint, { fontSize: 9.5 }) : null,
                      row.source === 'finding' ? chip('从检查登记', c.business, { fontSize: 9.5 }) : null,
                      (row.suppress || []).map(function (s, i) {
                        return h('span', { key: 's' + i, style: { display: 'inline-flex' } },
                          chip('放过 ' + s.detector + '/' + s.code, c.success, { fontSize: 9.5 }));
                      }),
                    ),
                  );
                }),
              )
            : h('div', { style: { color: c.faint, fontSize: 11.5, marginTop: 7 } }, '还没有本作改动；没有改动的书按原著 canon 写。'),
        );
      }

      function characterSheet(ch) {
        const sheetTab = (sheet && sheet.tab) || 'profile';
        const edges = (book.matrix.edges || []).filter(function (e) { return e.from === ch.id || e.to === ch.id; });
        const rels = (book.relations || []).filter(function (r) { return r.from === ch.name; });
        const knows = lineage.rows.filter(r => r.who === ch.id).map(r => ({
          kind: { known: '已知情', unknown: '资料不足', later: '尚未得知' }[r.state], from: r.from, title: r.what,
        }));
        return h(
          Sheet,
          { title: null, onClose: function () { setSheet(null); } },
          h(
            'div',
            {
              style: Object.assign(
                {
                  height: 58, borderRadius: 10, marginBottom: -26,
                  display: 'flex', alignItems: 'center', justifyContent: 'flex-end', paddingRight: 14,
                },
                artStyle(ch.name, 58),
              ),
            },
            h('span', { style: { fontSize: 34, fontWeight: 700, opacity: 0.6 } }, ch.name.slice(0, 1)),
          ),
          h(
            'div',
            { style: { display: 'flex', gap: 11, alignItems: 'center', marginBottom: 8, paddingLeft: 8 } },
            h(CharacterAvatar, {
              name: ch.name, size: 64, role: ch.role, characterId: ch.id,
              avatarInfo: ch.avatar, face: face, project: activeProject(), showDot: true,
            }),
            h('div', { style: { minWidth: 0 } },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
                h('span', { style: { color: c.text, fontSize: 16, fontWeight: 600 } }, ch.name),
                chip(ch.role, c.brand),
                statusChip(ch.status),
                h('button', {
                  type: 'button', className: 'fic-link',
                  onClick: function () { setSheet({ kind: 'avatar', id: ch.id }); },
                  style: { marginLeft: 'auto', whiteSpace: 'nowrap' },
                }, '换形象'),
              ),
              h('div', { style: { color: c.faint, fontSize: 11, marginTop: 3 } },
                '出场 ' + chapterRange(ch.firstChapter, ch.lastChapter) + ' · 提及 ' + ch.mentions + ' · 证据 ' + ch.evidenceCount),
            ),
          ),
          tabs([
            { key: 'profile', label: '档案' },
            { key: 'relations', label: '关系' },
            { key: 'evidence', label: '证据' },
          ], sheetTab, function (key) { setSheet({ kind: 'character', id: ch.id, tab: key }); }, true),
          h('div', { style: { marginTop: 8 } },
            sheetTab === 'profile' ? h('div', null,
              field('别名', (ch.aliases || []).join('、')),
              field('身份', ch.role),
              field('一句话', ch.summary),
              field('声线', (ch.voiceSamples || []).join(' / ')),
              studioButton('人物知情时间线', () => goSheet('knowledge', { filter: ch.name })),
              h('div', { style: { height: 6 } }),
              h('div', { style: { color: c.faint, fontSize: 10.5, margin: '6px 0 4px' } }, '知情'),
              knows.length
                ? knows.map(function (k, i) {
                    return h('div', { key: 'k' + i, style: { display: 'flex', gap: 6, alignItems: 'baseline', padding: '2px 0', fontSize: 11.5 } },
                      chip(k.kind, k.kind === '已知情' ? c.success : c.warn),
                      h('span', { style: { color: c.sub, flex: 1, minWidth: 0 } }, k.title),
                      k.from ? h('span', { style: { color: c.faint, fontSize: 10.5 } }, k.from) : null,
                    );
                  })
                : h('div', { style: { color: c.faint, fontSize: 11.5 } }, '没有和秘密相关。'),
            ) : null,
            sheetTab === 'relations' ? h('div', null,
              h('div', { style: { color: c.faint, fontSize: 10.5, margin: '2px 0 4px' } }, '称呼'),
              edges.length
                ? edges.map(function (e) {
                    return h('div', { key: e.id, style: { display: 'flex', gap: 6, alignItems: 'baseline', padding: '3px 0', fontSize: 11.5, borderBottom: '1px solid ' + c.border } },
                      h('span', { style: { color: c.text, minWidth: 0 } }, e.fromName + ' → ' + e.toName),
                      h('span', { style: { color: c.sub, marginLeft: 'auto', whiteSpace: 'nowrap' } }, e.publicForm + (e.privateForm && e.privateForm !== e.publicForm ? ' / ' + e.privateForm : '')),
                      h('span', { style: { color: c.faint, fontSize: 10.5, whiteSpace: 'nowrap' } }, e.fromChapter || ''),
                    );
                  })
                : h('div', { style: { color: c.faint, fontSize: 11.5 } }, '没有称呼记录。'),
              h('div', { style: { color: c.faint, fontSize: 10.5, margin: '10px 0 4px' } }, '关系'),
              rels.length
                ? rels.map(function (r) {
                    return h('div', { key: r.id, style: { padding: '3px 0', fontSize: 11.5, borderBottom: '1px solid ' + c.border } },
                      h('span', { style: { color: c.text } }, r.text),
                      h('span', { style: { color: c.faint, fontSize: 10.5, marginLeft: 6 } }, r.chapter + (r.status !== 'confirmed' ? ' · 待审' : '')),
                    );
                  })
                : h('div', { style: { color: c.faint, fontSize: 11.5 } }, '没有关系事实。'),
            ) : null,
            sheetTab === 'evidence' ? h('div', null,
              ch.evidence.length
                ? ch.evidence.map(function (ev, i) {
                    return h('div', { key: 'ev' + i }, evidenceRow(ev, function () { jump(ev); }));
                  })
                : h('div', { style: { color: c.faint, fontSize: 11.5 } }, '还没有证据片段。'),
            ) : null,
          ),
        );
      }

      // 势力卡里的小头像也走 CharacterAvatar：人物形象确认/替换后随 book 刷新同步。
      function factionMemberAvatar(m, size) {
        const ch = (book.characters || []).find(function (x) { return x.id === m.id; });
        return h(CharacterAvatar, {
          name: m.name, size: size, role: m.role, characterId: m.id,
          avatarInfo: (ch && ch.avatar) || (book.avatarMap && book.avatarMap[m.id]) || null,
          face: face, project: activeProject(),
        });
      }

      // ── 设定 · 势力 ─────────────────────────────────────────────────────────
      function factionGrid() {
        if (!book.factions.length) {
          return emptyState('还没有势力卡', 'v0.1 从「身份」事实归纳组织与地点；确认更多角色身份后自动出现。');
        }
        return h('div', { style: { padding: '9px 10px 96px' } },
          h('div', { style: { color: c.faint, fontSize: 10.5, lineHeight: 1.6, marginBottom: 7 } },
            '由身份事实归纳（不是独立实体）：卡片上的人是成员，证据指向原文。'),
          h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(138px, 1fr))', gap: 7 } },
            book.factions.map(function (f) {
              return h(card, { key: f.id, onClick: function () { setSheet({ kind: 'faction', id: f.id }); }, padding: '9px 10px' },
                h('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
                  h('span', { style: { color: c.text, fontSize: 12.5, fontWeight: 600, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, f.name),
                  statusChip(f.status),
                ),
                h('div', { style: { display: 'flex', alignItems: 'center', gap: 4, marginTop: 5 } },
                  chip(f.kind, c.business),
                  h('span', { style: { color: c.faint, fontSize: 10 } }, (f.members || []).length + ' 人'),
                ),
                h('div', { style: { display: 'flex', gap: 3, marginTop: 6 } },
                  (f.members || []).slice(0, 4).map(function (m) { return factionMemberAvatar(m, 20); }),
                  (f.members || []).length > 4 ? h('span', { style: { color: c.faint, fontSize: 10, alignSelf: 'center' } }, '+' + (f.members.length - 4)) : null,
                ),
              );
            }),
          ),
        );
      }

      function factionSheet(f) {
        return h(Sheet, { title: h('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
          h('span', { style: { color: c.text, fontSize: 15, fontWeight: 600 } }, f.name), chip(f.kind, c.business), statusChip(f.status)),
          onClose: function () { setSheet(null); } },
          h('div', { style: { color: c.faint, fontSize: 10.5, marginBottom: 8 } }, '从身份事实归纳，成员与证据都可追溯到原文。'),
          field('类型', f.kind),
          field('成员', (f.members || []).map(function (m) { return m.name + '（' + m.role + '）'; }).join('、')),
          field('首次出场', f.firstChapter),
          sectionLabel('成员'),
          (f.members || []).map(function (m) {
            const ch = (book.characters || []).find(function (x) { return x.id === m.id; });
            return h('button', {
              key: m.id, type: 'button',
              onClick: function () { if (ch) setSheet({ kind: 'character', id: ch.id }); },
              style: { display: 'flex', alignItems: 'center', gap: 7, width: '100%', appearance: 'none', background: 'transparent', border: 'none', borderBottom: '1px solid ' + c.border, padding: '5px 0', cursor: ch ? 'pointer' : 'default', fontFamily: 'inherit', textAlign: 'left' },
            }, factionMemberAvatar(m, 24), h('span', { style: { color: c.text, fontSize: 12 } }, m.name), h('span', { style: { color: c.faint, fontSize: 10.5, marginLeft: 'auto' } }, m.role));
          }),
          sectionLabel('证据'),
          (f.evidence || []).map(function (ev, i) { return h('div', { key: 'fe' + i }, evidenceRow(ev, function () { jump(ev); })); }),
        );
      }

      // ── 设定 · 关系 ─────────────────────────────────────────────────────────
      function relationView() {
        const people = book.matrix.people || [];
        const edges = book.matrix.edges || [];
        const relations = book.relations || [];
        const byId = new Map((book.characters || []).map(function (ch) { return [ch.id, ch]; }));
        const faceOf = function (id, name, size) {
          const ch = byId.get(id);
          return h(CharacterAvatar, {
            name: name, size: size, role: ch ? ch.role : '', characterId: id,
            avatarInfo: (ch && ch.avatar) || (book.avatarMap && book.avatarMap[id]) || null,
            face: face, project: activeProject(),
          });
        };
        const byChapter = function (a, b) { return String(a.fromChapter || '').localeCompare(String(b.fromChapter || '')); };
        const groups = [];
        const groupBy = new Map();
        edges.forEach(function (edge) {
          const key = String(edge.from) + '>' + String(edge.to);
          if (!groupBy.has(key)) {
            const group = { key: key, from: edge.from, to: edge.to, fromName: edge.fromName, toName: edge.toName, edges: [] };
            groupBy.set(key, group);
            groups.push(group);
          }
          groupBy.get(key).edges.push(edge);
        });
        groups.forEach(function (group) {
          group.edges.sort(byChapter);
          const confirmed = group.edges.filter(function (e) { return e.status === 'confirmed'; });
          group.primary = (confirmed.length ? confirmed[confirmed.length - 1] : group.edges[group.edges.length - 1]);
        });
        groups.sort(function (a, b) {
          const ac = a.primary.status === 'confirmed' ? 0 : 1;
          const bc = b.primary.status === 'confirmed' ? 0 : 1;
          return ac - bc || byChapter(a.primary, b.primary);
        });
        const confirmedCount = groups.filter(function (g) { return g.primary.status === 'confirmed'; }).length;

        return h('div', { style: { padding: '9px 10px 96px' } },
          h('div', { className: 'fic-card', style: { padding: '10px 11px', marginBottom: 9, background: c.layer2 } },
            h('div', { style: { color: c.text, fontSize: 12.5, fontWeight: 600 } }, '关系卡'),
            h('div', { style: { color: c.faint, fontSize: 10, lineHeight: 1.6, marginTop: 3 } },
              '箭头 = 谁称呼谁；已确认优先，否则取最近一条；改口记录按章展开。点卡看证据。',
            ),
            h('div', { style: { display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' } },
              chip(groups.length + ' 对关系', c.brand),
              chip(confirmedCount + ' 已确认', c.success),
              chip((groups.length - confirmedCount) + ' 待确认', c.warn),
            ),
          ),
          groups.length
            ? groups.map(function (group) {
                const edge = group.primary;
                const publicForm = edge.publicForm || edge.form || '—';
                const privateForm = edge.privateForm && edge.privateForm !== publicForm ? edge.privateForm : '';
                const quote = edge.evidence && edge.evidence[0] ? edge.evidence[0].quote : '';
                return h(card, {
                  key: group.key, padding: '9px 10px', style: { marginBottom: 8 },
                  onClick: function () { setSheet({ kind: 'edge', id: edge.id }); },
                },
                  h('div', { style: { display: 'flex', alignItems: 'center', gap: 7 } },
                    faceOf(group.from, group.fromName, 30),
                    h('div', { style: { flex: 1, minWidth: 0 } },
                      h('div', { style: { display: 'flex', alignItems: 'baseline', gap: 4, minWidth: 0 } },
                        h('span', { style: { color: c.text, fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, group.fromName),
                        h('span', { style: { color: c.faint, fontSize: 11 } }, '→'),
                        h('span', { style: { color: c.text, fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, group.toName),
                        h('span', { style: { marginLeft: 'auto', flexShrink: 0 } }, statusChip(edge.status)),
                      ),
                      h('div', { style: { color: c.sub, fontSize: 10.5, marginTop: 3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
                        '公开 ' + publicForm + (privateForm ? ' · 私下 ' + privateForm : '') + (edge.fromChapter ? ' · ' + edge.fromChapter + ' 起' : ''),
                      ),
                    ),
                    faceOf(group.to, group.toName, 30),
                  ),
                  quote ? h('div', { style: { color: c.faint, fontSize: 10, lineHeight: 1.5, marginTop: 5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' } }, '「' + quote + '」') : null,
                  group.edges.length > 1
                    ? h('div', { style: { marginTop: 5, paddingTop: 5, borderTop: '1px dashed ' + c.border } },
                        h('div', { style: { color: c.faint, fontSize: 9, marginBottom: 3 } }, '改口记录 ' + group.edges.length + ' 次'),
                        group.edges.map(function (e, i) {
                          return h('div', { key: e.id, style: { display: 'flex', gap: 5, color: c.faint, fontSize: 9.5, lineHeight: 1.5 } },
                            h('span', { style: { minWidth: 30 } }, e.fromChapter || '—'),
                            h('span', { style: { flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
                              (e.publicForm || e.form || '—') + (e.privateForm && e.privateForm !== (e.publicForm || e.form) ? ' / 私下 ' + e.privateForm : '')),
                            h('span', { style: { color: e.id === group.primary.id ? c.success : c.faint } }, e.id === group.primary.id ? '主' : ''),
                          );
                        }),
                      )
                    : null,
                );
              })
            : h('div', { className: 'fic-card', style: { color: c.faint, fontSize: 11, lineHeight: 1.6, textAlign: 'center', padding: '18px 12px' } }, '还没有可展示的称呼关系。'),
          sectionLabel('关系事实', h('span', { style: { color: c.faint, fontSize: 10.5 } }, relations.length + ' 条')),
          relations.length
            ? relations.map(function (r) {
                return h(card, { key: r.id, padding: '7px 10px', style: { marginBottom: 6 }, onClick: function () { if (r.evidence && r.evidence[0]) jump(r.evidence[0]); } },
                  h('div', { style: { display: 'flex', gap: 6, alignItems: 'baseline' } },
                    h('span', { style: { color: c.text, fontSize: 11.5, fontWeight: 600, whiteSpace: 'nowrap' } }, r.from),
                    h('span', { style: { color: c.sub, fontSize: 11, flex: 1, minWidth: 0 } }, r.text),
                    statusChip(r.status),
                  ),
                  h('div', { style: { color: c.faint, fontSize: 10, marginTop: 2 } }, r.chapter + (r.evidence && r.evidence[0] ? ' · 「' + r.evidence[0].quote + '」' : '')),
                );
              })
            : h('div', { style: { color: c.faint, fontSize: 11.5 } }, '还没有关系事实。'),
        );
      }

      function edgeSheet(edge) {
        return h(Sheet, { title: h('div', { style: { color: c.text, fontSize: 14.5, fontWeight: 600 } }, edge.fromName + ' → ' + edge.toName),
          onClose: function () { setSheet(null); } },
          field('公开称呼', edge.publicForm || edge.form),
          field('私下称呼', edge.privateForm),
          field('改口章', edge.fromChapter),
          field('禁忌', (edge.taboo || []).join('、')),
          h('div', { style: { marginTop: 6 } }, statusChip(edge.status)),
          sectionLabel('证据'),
          (edge.evidence || []).map(function (ev, i) { return h('div', { key: 'e' + i }, evidenceRow(ev, function () { jump(ev); })); }),
        );
      }

      // ── 设定 · 世界 ─────────────────────────────────────────────────────────
      function worldView() {
        const world = book.world || { rules: [], locations: [], items: [], terms: [] };
        const tabsRow = tabs([
          { key: 'rules', label: '规则', count: world.rules.length },
          { key: 'locations', label: '地点', count: world.locations.length },
          { key: 'items', label: '物品', count: world.items.length },
          { key: 'terms', label: '术语', count: world.terms.length },
        ], worldSub, setWorldSub, true);
        let body = null;
        if (worldSub === 'rules') {
          body = world.rules.length
            ? world.rules.map(function (r) {
                return h(card, { key: r.id, padding: '8px 10px', style: { marginBottom: 6, borderLeft: '3px solid ' + (r.status === 'confirmed' ? c.success : c.warn) } },
                  h('div', { style: { display: 'flex', gap: 6, alignItems: 'flex-start' } },
                    h('span', { style: { color: c.text, fontSize: 11.5, lineHeight: 1.65, flex: 1, minWidth: 0 } }, r.text),
                    statusChip(r.status),
                  ),
                  h('div', { style: { color: c.faint, fontSize: 10, marginTop: 3 } }, (r.evidence[0] ? r.evidence[0].chapter + ' · ' + r.evidence[0].quote : '')),
                );
              })
            : emptyState('还没有世界规则', '规则来自原著里可核对的句子；确认后进入契约的【世界规则】段。');
        } else if (worldSub === 'locations' || worldSub === 'items') {
          const list = world[worldSub];
          body = list.length
            ? list.map(function (x) {
                return h(card, { key: x.id, padding: '8px 10px', style: { marginBottom: 6 }, onClick: function () { if (x.evidence[0]) jump(x.evidence[0]); } },
                  h('div', { style: { display: 'flex', gap: 6, alignItems: 'center' } },
                    h('span', { style: { color: c.text, fontSize: 12, fontWeight: 600, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, x.name),
                    statusChip(x.status),
                  ),
                  h('div', { style: { color: c.faint, fontSize: 10.5, marginTop: 2 } }, (x.owner ? '归属 ' + x.owner : x.holder ? '持有 ' + x.holder : '') + ' · ' + (x.chapter || '')),
                  h('div', { style: { color: c.sub, fontSize: 10.5, marginTop: 2 } }, x.evidence[0] ? '「' + x.evidence[0].quote + '」' : ''),
                );
              })
            : emptyState(worldSub === 'locations' ? '还没有地点卡' : '还没有物品卡', 'v0.1 从「居住/持有」事实归纳。');
        } else {
          body = world.terms.length
            ? h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 5 } },
                world.terms.map(function (t) {
                  return h('div', { key: t.id, title: t.note || '', style: { border: '1px solid ' + c.border, background: c.card, borderRadius: 8, padding: '4px 8px', fontSize: 11 } },
                    h('span', { style: { color: c.text } }, t.name),
                    h('span', { style: { color: c.faint, fontSize: 9.5, marginLeft: 4 } }, t.kind),
                  );
                }))
            : emptyState('还没有术语', '术语由人物、势力、地点、物品名归纳。');
        }
        return h('div', { style: { padding: '9px 10px 96px' } }, h('div', { style: { marginBottom: 6 } }, tabsRow), body);
      }

      // ── 设定 · 冲突 ─────────────────────────────────────────────────────────
      function conflictView() {
        return h('div', { style: { padding: '9px 10px 96px' } },
          studioRow('user', '人物知情时间线', '查看知情证据或有意提前揭晓', () => goSheet('knowledge')),
          h('p', null, activeChapter + ' · 按本章整理信息差，后文证据默认隐藏。'),
          lineage.rows.length ? lineage.rows.map(r => h('div', { key: r.secret + r.who, className: 'fic-review-person' },
            h('b', null, r.person + ' · ' + ({ known: '已知情', unknown: '资料不足', later: '尚未得知' })[r.state]),
            h('p', null, r.what, r.from ? ' · ' + r.from + ' 起' : '', r.override ? ' · 本作改写' : '')))
            : emptyState('还没有冲突线索', '确认人物和知情时间后，这里会按当前章节显示。'),
          sectionLabel('原著设定矛盾', h('span', { style: { color: c.faint, fontSize: 10.5 } }, contradictions.length + ' 条')),
          h('div', { style: { color: c.faint, fontSize: 10.5, lineHeight: 1.65 } },
            contradictions.length
              ? '同一件事在不同章节写得不一样，在「本章 → 待办」中裁决。'
              : '没有未裁决矛盾。'),
        );
      }

      // ── 剧情 ────────────────────────────────────────────────────────────────
      function plotView() {
        const body = plotSub === 'timeline' ? timelineList()
          : plotSub === 'threads' ? threadList()
            : plotSub === 'analysis' ? h(AnalysisView, { face, subRefresh, refresh: manualRefresh, refreshing, project: activeProject() })
              : eventList();
        const drawn = (book.timeline || []).filter(function (t) { return t.factCount > 0; }).length;
        return h('div', { style: { padding: '9px 10px 96px' } },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 7 } },
            tabs([
              { key: 'timeline', label: '时间线', count: (book.timeline || []).length },
              { key: 'threads', label: '伏笔', count: (book.threads || []).length },
              { key: 'events', label: '事件', count: book.coverage.facts.total },
              { key: 'analysis', label: '分析', count: 0 },
            ], plotSub, setPlotSub, true),
            h('span', { style: { flex: 1 } }),
            plotSub === 'timeline'
              ? h('button', {
                  type: 'button',
                  onClick: function () { setTimelineAll(!timelineAll); },
                  style: { appearance: 'none', border: 'none', background: 'transparent', color: c.brand, fontSize: 10.5, fontFamily: 'inherit', cursor: 'pointer', padding: '0 2px', whiteSpace: 'nowrap' },
                }, timelineAll ? '只看已抽 · ' + drawn : '全部 · ' + (book.timeline || []).length)
              : null,
          ),
          body,
        );
      }

      function timelineList() {
        const all = book.timeline || [];
        // 长篇几百章：默认只看抽过 canon 的章，避免一次渲染几百张卡。
        const rows = timelineAll ? all : all.filter(function (t) { return t.factCount > 0; });
        const shown = rows.slice(0, timelineLimit);
        return h('div', null,
          shown.length
            ? shown.map(function (ch, index) {
                return h('div', { key: ch.id, style: { display: 'flex', gap: 8 } },
                  h('div', { style: { width: 10, flexShrink: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 6 } },
                    h('div', { style: { width: 7, height: 7, borderRadius: 99, background: index === 0 ? c.brand : c.border2, marginBottom: 4 } }),
                    h('div', { style: { flex: 1, width: 1, background: c.border, minHeight: 18 } }),
                  ),
                  h('div', { style: { flex: 1, minWidth: 0, paddingBottom: 8 } },
                    h(card, { padding: '8px 10px', onClick: function () { jump({ chapter: ch.id }); } },
                      h('div', { style: { display: 'flex', alignItems: 'baseline', gap: 6 } },
                        h('span', { style: { color: c.faint, fontSize: 10.5, fontVariantNumeric: 'tabular-nums' } }, ch.id),
                        h('span', { style: { color: c.text, fontSize: 12.5, fontWeight: 600, flex: 1, minWidth: 0 } }, ch.title || '(无题)'),
                        h('span', { style: { color: c.faint, fontSize: 10 } }, ch.chars + ' 字'),
                      ),
                      h('div', { style: { display: 'flex', gap: 4, marginTop: 5, flexWrap: 'wrap' } },
                        ch.factCount ? chip(ch.factCount + ' 条事实', c.business) : chip('无事实', c.faint),
                        (ch.present || []).map(function (n) { return chip(n, c.sub); }),
                      ),
                      ch.quote ? h('div', { style: { color: c.sub, fontSize: 10.5, marginTop: 5, lineHeight: 1.6 } }, '「' + ch.quote.quote + '」') : null,
                    ),
                  ),
                );
              })
            : emptyState('这些章还没有 canon', '导入原著后先做提案与确认；切「全部」可以看到全书章节。'),
          rows.length > shown.length
            ? h('div', { style: { display: 'flex', justifyContent: 'center', padding: '6px 0' } },
                button({ small: true, onClick: function () { setTimelineLimit(timelineLimit + 60); }, children: '再显示 60 章（还有 ' + (rows.length - shown.length) + '）' }))
            : null,
        );
      }

      function threadList() {
        return (book.threads || []).length
          ? book.threads.map(function (t) {
              return h(card, { key: t.id, padding: '8px 10px', style: { marginBottom: 6, borderLeft: '3px solid ' + (t.revealed ? c.success : c.warn) } },
                h('div', { style: { display: 'flex', gap: 6, alignItems: 'flex-start' } },
                  h('span', { style: { color: c.text, fontSize: 11.5, lineHeight: 1.65, flex: 1, minWidth: 0 } }, t.title),
                  chip(t.revealed ? '已回收' : '未回收', t.revealed ? c.success : c.warn),
                ),
                h('div', { style: { color: c.faint, fontSize: 10.5, marginTop: 4 } },
                  '埋设 ' + (t.setup || '-') + ' · 公开 ' + (t.payoff || '未定') + ' · ' + t.status),
                t.evidence[0] ? h('div', { style: { color: c.sub, fontSize: 10.5, marginTop: 3 } }, '「' + t.evidence[0].quote + '」') : null,
              );
            })
          : emptyState('还没有伏笔', '秘密（secrets）会在这里按「埋设章 / 公开章」列出。');
      }

      function eventList() {
        const rows = [];
        (book.timeline || []).forEach(function (ch) {
          (ch.facts || []).forEach(function (f) {
            rows.push(h('div', { key: f.id, style: { display: 'flex', gap: 6, alignItems: 'baseline', padding: '4px 0', borderBottom: '1px solid ' + c.border, fontSize: 11 } },
              h('span', { style: { color: c.faint, fontSize: 10, width: 38, flexShrink: 0 } }, ch.id),
              h('span', { style: { color: c.text, flex: 1, minWidth: 0, lineHeight: 1.55 } },
                h('span', { style: { color: c.sub } }, f.subject + ' · '),
                f.predicate,
                h('span', { style: { color: c.text } }, ' ' + f.object),
              ),
              f.status !== 'confirmed' ? chip('待审', c.warn) : null,
            ));
          });
        });
        return rows.length ? rows : emptyState('还没有事件', '事实按章分到这里；先确认 canon 提案。');
      }

      // ── 原文 ────────────────────────────────────────────────────────────────
      function sourceView() {
        if (chapterView) {
          return h('div', { style: { padding: '9px 10px 96px' } },
            h('div', { style: { position: 'sticky', top: 0, padding: '6px 0', background: c.base, zIndex: 2, display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 } },
              button({ small: true, icon: 'chevron', onClick: fromSource, children: restoreSource ? '返回' : '章节列表' }),
              h('span', { style: { color: c.text, fontSize: 12.5, fontWeight: 600, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
                chapterView.id + ' ' + (chapterView.title || '')),
              h('span', { style: { color: c.faint, fontSize: 10 } }, chapterView.chars ? chapterView.chars + ' 字' : ''),
            ),
            chapterView.phase === 'loading'
              ? h('div', { style: { color: c.faint, fontSize: 12, padding: 12 } }, '读正文…')
              : chapterView.phase === 'error'
                ? h('div', { style: { color: c.error, fontSize: 12, padding: 12 } }, '读不到：' + chapterView.error)
                : h('pre', {
                    style: {
                      margin: 0, padding: '10px 12px', borderRadius: 10, background: c.layer2,
                      border: '1px solid ' + c.border, color: c.text, fontSize: 12, lineHeight: 1.95,
                      whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontFamily: 'inherit',
                    },
                  }, (function () {
                    const full = String(chapterView.text || '');
                    const focus = chapterView.focus;
                    if (!focus) return full;
                    let start = Number.isFinite(focus.offset) ? focus.offset : -1;
                    if (start < 0 || !full.startsWith(String(focus.quote || ''), start)) {
                      start = focus.quote ? full.indexOf(focus.quote) : -1;
                    }
                    if (start < 0) return full;
                    const end = Math.min(full.length, start + String(focus.quote || '').length);
                    return [
                      full.slice(0, start),
                      h('mark', {
                        key: 'hit', ref: revealHit,
                        style: {
                          background: 'color-mix(in srgb, ' + c.warn + ' 34%, transparent)',
                          color: c.text, borderRadius: 3, padding: '0 1px',
                        },
                      }, full.slice(start, end)),
                      full.slice(end),
                    ];
                  })()),
          );
        }
        return h('div', { style: { padding: '9px 10px 96px' } },
          h('div', { style: { display: 'flex', gap: 6 } },
            h('div', { style: { position: 'relative', flex: 1, minWidth: 0 } },
              h('div', { style: { position: 'absolute', left: 8, top: 6, color: c.faint } }, h(Icon, { name: 'search', size: 13 })),
              h('input', {
                type: 'text', value: searchTerm, placeholder: '全文检索，如「阿砚」「灯油」…',
                onChange: function (event) { setSearchTerm(event.target.value); },
                onKeyDown: function (event) { if (event.key === 'Enter') doSearch(); },
                style: {
                  width: '100%', boxSizing: 'border-box', appearance: 'none', border: '1px solid ' + c.border,
                  background: c.layer2, color: c.text, borderRadius: 8, padding: '4px 8px 4px 26px',
                  fontSize: 11.5, lineHeight: '18px', fontFamily: 'inherit', outline: 'none',
                },
              }),
            ),
            button({ small: true, onClick: doSearch, disabled: busy === '检索', children: busy === '检索' ? '…' : '检索' }),
          ),
          searchResult
            ? h('div', { style: { marginTop: 8 } },
                h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, color: c.faint, fontSize: 10.5, marginBottom: 4 } },
                  h('span', null, '「' + searchResult.term + '」命中 ' + searchResult.total + ' 处'),
                  h('button', { type: 'button', onClick: function () { setSearchResult(null); }, style: { appearance: 'none', border: 'none', background: 'transparent', color: c.brand, fontSize: 10.5, cursor: 'pointer', fontFamily: 'inherit', marginLeft: 'auto' } }, '清除'),
                ),
                (searchResult.hits || []).map(function (hit, i) {
                  return h('button', {
                    key: 'hit' + i, type: 'button', onClick: function () { openChapter(hit.chapter, { offset: hit.offset, quote: searchResult.term }); },
                    style: { display: 'block', width: '100%', textAlign: 'left', appearance: 'none', background: 'transparent', border: 'none', borderLeft: '2px solid ' + c.border2, padding: '3px 0 3px 8px', margin: '3px 0', color: c.sub, fontSize: 11, lineHeight: 1.6, fontFamily: 'inherit', cursor: 'pointer' },
                  },
                    '「' + hit.quote + '」',
                    h('div', { style: { color: c.faint, fontSize: 10 } }, hit.chapter + ' · ' + (hit.title || '') + ' · @' + hit.offset),
                  );
                }),
              )
            : null,
          sectionLabel('章节', h('span', { style: { color: c.faint, fontSize: 10.5 } }, chapters.length + ' 章' + (chapters.length > chapterLimit ? '（显示前 ' + chapterLimit + '）' : ''))),
          chapters.slice(0, chapterLimit).map(function (ch) {
            return h('button', {
              key: ch.id, type: 'button', onClick: function () { openChapter(ch.id); },
              style: {
                display: 'flex', width: '100%', alignItems: 'baseline', gap: 7, appearance: 'none',
                background: 'transparent', border: 'none', borderBottom: '1px solid ' + c.border,
                padding: '6px 2px', color: c.text, cursor: 'pointer', fontFamily: 'inherit', textAlign: 'left', fontSize: 12,
              },
            },
              h('span', { style: { color: c.faint, fontSize: 10.5, fontVariantNumeric: 'tabular-nums', width: 34, flexShrink: 0 } }, ch.id),
              h('span', { style: { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, ch.title || '(无题)'),
              h('span', { style: { color: c.faint, fontSize: 10.5 } }, ch.chars + ' 字'),
            );
          }),
          chapters.length > chapterLimit
            ? h('div', { style: { display: 'flex', justifyContent: 'center', paddingTop: 6 } },
                button({ small: true, onClick: function () { setChapterLimit(chapterLimit + 120); }, children: '再显示 120 章（还有 ' + (chapters.length - chapterLimit) + '）' }))
            : null,
        );
      }

      // ── 审阅抽屉 ────────────────────────────────────────────────────────────
      function reviewSheet() {
        const tabKey = (sheet && sheet.tab) || 'pending';
        return h(Sheet, {
          label: '审阅队列', title: h('div', { style: { color: c.text, fontSize: 14.5, fontWeight: 600 } }, '审阅队列'),
          onClose: function () { setSheet(null); },
        },
          tabs([
            { key: 'pending', label: '待确认', count: pending.length },
            { key: 'contradictions', label: '设定矛盾', count: contradictions.length },
          ], tabKey, function (key) { setSheet({ kind: 'review', tab: key }); }, true),
          h('div', { style: { marginTop: 8 } },
            tabKey === 'pending'
              ? (pending.length
                  ? pending.map(function (item) {
                      return h('div', { key: item.id, style: { padding: '8px 0', borderBottom: '1px solid ' + c.border } },
                        h('div', { style: { display: 'flex', gap: 6, alignItems: 'baseline' } },
                          chip(item.kind, c.business),
                          h('span', { style: { color: c.faint, fontSize: 10.5 } }, item.id + (item.chapter ? ' · ' + item.chapter : '')),
                        ),
                        h('div', { style: { color: c.text, fontSize: 11.5, lineHeight: 1.65, margin: '3px 0 6px' } }, item.label),
                        item.evidence ? h('button', { type: 'button', className: 'fic-proof', onClick: () => jump(item.evidence) }, item.evidence.quote) : null,
                        h('div', { style: { display: 'flex', gap: 5 } },
                          button({ small: true, variant: 'primary', icon: 'check', disabled: busy === '确认 ' + item.id, onClick: function () { return run('确认 ' + item.id, function () { return face.confirm([item.id], activeProject()); }); }, children: '确认' }),
                          button({ small: true, tone: c.error, disabled: busy === '拒绝 ' + item.id, onClick: function () { return run('拒绝 ' + item.id, function () { return face.reject([item.id], activeProject()); }); }, children: '拒绝' }),
                        ),
                      );
                    })
                  : emptyState('没有待确认条目', '导入原著后，AI 的提案会排队到这里；确认后才进入契约。'))
              : (contradictions.length
                  ? contradictions.map(function (fc) {
                      return h('div', { key: fc.id, style: { padding: '8px 0', borderBottom: '1px solid ' + c.border } },
                        h('div', { style: { display: 'flex', gap: 6, alignItems: 'baseline' } },
                          chip('设定矛盾', c.error),
                          h('span', { style: { color: c.faint, fontSize: 10.5 } }, fc.id + (fc.chapters && fc.chapters.length ? ' · ' + fc.chapters.join(' / ') : '')),
                        ),
                        h('div', { style: { color: c.text, fontSize: 11.5, lineHeight: 1.65, margin: '3px 0' } }, fc.description),
                        fc.values && fc.values.length ? h('div', { style: { color: c.warn, fontSize: 10.5, marginBottom: 6 } }, fc.values.join('  vs  ')) : null,
                        h('div', { style: { display: 'flex', gap: 5, flexWrap: 'wrap' } },
                          button({ small: true, disabled: !!busy, onClick: function () { return run('裁决 ' + fc.id + ' later', function () { return face.resolve(fc.id, 'later', activeProject()); }); }, children: '以后章为准' }),
                          button({ small: true, disabled: !!busy, onClick: function () { return run('裁决 ' + fc.id + ' earlier', function () { return face.resolve(fc.id, 'earlier', activeProject()); }); }, children: '以前章为准' }),
                          button({ small: true, disabled: !!busy, onClick: function () { return run('裁决 ' + fc.id + ' both', function () { return face.resolve(fc.id, 'both', activeProject()); }); }, children: '两者都算' }),
                        ),
                      );
                    })
                  : emptyState('没有未裁决矛盾', '同一事实在不同章节不一致时，会在这里出现；裁决前不会被写进契约。')),
          ),
        );
      }

      // ── 写作抽屉 ────────────────────────────────────────────────────────────
      function writingSheet() {
        const tags = writing.tags;
        const ready = writing.phase === 'ready' && !!tags;
        const ORDER = ['本作', '视角', '在场', '称呼', '知情', '世界规则', '时间线', '禁忌', '不确定', '锚点'];
        const findings = (writing.checked && writing.checked.findings) || [];
        const suppressed = (writing.checked && writing.checked.suppressed) || [];
        const summary = (writing.checked && writing.checked.summary) || {};
        const kindOfDetector = function (detector) {
          if (detector === 'address') return 'address';
          if (detector === 'knowledge') return 'knowledge';
          if (detector === 'worldRule') return 'world';
          if (detector === 'appearance' || detector === 'name') return 'character';
          return 'other';
        };
        const waivers = (data && data.waivers) || [];
        const waiverFor = function (f) {
          return f.waivedBy || waivers.find(function (w) {
            return w.chapter === writing.chapter && w.detector === f.detector && w.code === f.code
              && (!w.quote || !f.quote || w.quote === f.quote);
          });
        };
        const openFindings = findings.filter(function (f) { return !waiverFor(f); });
        const waivedFindings = (writing.checked?.waived || []).concat(findings.filter(f => waiverFor(f)));

        const copyContract = async function () {
          const text = writing.markdown || ORDER.map(function (name) {
            return tags && tags[name] ? '【' + name + '】' + tags[name] : '';
          }).filter(Boolean).join('\n');
          try {
            await navigator.clipboard.writeText(text);
            setNotice({ tone: c.success, text: '契约已复制（' + text.length + ' 字）' });
          } catch (error) {
            setNotice({ tone: c.error, text: '复制失败：' + String((error && error.message) || error) });
          }
        };

        // 把九段契约拼成一段可以直接丢给模型的起稿指令。
        const buildPrompt = function () {
          const title = (book && book.title) || (data && data.project) || '这本书';
          const ch = writing.chapter || '';
          const lines = [
            '你是《' + title + '》的同人作者。写 ' + ch + '（' + chapterTitle(ch) + '）的一个场景：800–1200 字，第三人称受限视角。',
            '',
            '格式：第一行写【标签】原著向，第二行写【正文】，之后只写正文，不要标题、提纲或解释。',
            '',
            '硬契约（必须遵守）：',
          ];
          const plan = omit[ch]?.includes('目标') ? null : data?.missions?.[ch];
          if (plan?.goal || plan?.arc || plan?.beats?.length) {
            lines.splice(4, 0, '本章写作意图（只指导本次起稿，不作为原著事实）：',
              ...(plan.goal ? ['目标：' + plan.goal] : []),
              ...(plan.arc ? ['情绪：' + plan.arc] : []),
              ...(plan.beats || []).map((beat, index) => (index + 1) + '. ' + beat), '');
          }
          if (tags && tags['本作']) {
            lines.push('本作设定优先于下文原著事实；两者冲突时按【本作】写，不要拿原著纠正作者。');
          }
          for (const name of ORDER) {
            const value = tags && tags[name];
            if (value && !omit[ch]?.includes(name)) lines.push('【' + name + '】' + value);
          }
          lines.push('');
          lines.push('要求：');
          lines.push('- 只写这一章的时间点，不推进到下一章；');
          lines.push('- 不连续照抄原著 20 字以上，原文只作事实核对后转述；');
          lines.push('- 不给不知情的角色安排知情者的台词、念头或叙述；');
          lines.push('- 不使用【禁忌】里列出的任何写法；');
          lines.push('- 如果草稿与【本作】冲突，按【本作】改，不要按原著纠正作者。');
          return lines.join('\n');
        };

        // 侧边栏只做资料台与检查台：正文在工作区的会话里写。
        // 这里把「契约 + 本作 + 约束」复制好，并明确告诉作者下一步去哪。
        const startInConversation = async function () {
          const text = buildPrompt();
          try {
            await navigator.clipboard.writeText(text);
            setNotice({ tone: c.success, text: '起稿指令已复制，可粘贴到会话中。' });
          } catch (error) {
            setNotice({ tone: c.error, text: '复制失败：' + String((error && error.message) || error) });
          }
        };

        const findingLabel = f => ({
          tag_missing: '缺少标签', tag_mismatch: '标签不符', name_typo: '姓名可能有误', appearance_scar_side: '外貌细节不符',
          address_taboo: '称呼禁忌', address_retired: '用了旧称呼', address_early: '称呼出现过早',
          knowledge_attribution_unclear: '说话人不明确', knowledge_early_dialogue: '角色提前说出秘密',
          knowledge_early_narration: '视角人物提前知情', knowledge_spoken_early: '秘密尚未公开',
          worldrule_violation: '世界规则冲突', au_leak: '混入 AU 设定', unknown_asserted: '断言未决事实',
          headcanon_undeclared: '私设混入原著', branch_cross: '分线冲突', copy_20: '与原文连续重合',
        })[f.code] || f.code;
        const savePromote = async function (f) {
          const draft = promoteDraft || {};
          const title = String(draft.title || '').trim();
          const statement = String(draft.statement || '').trim();
          if (!title || !statement) {
            setNotice({ tone: c.warn, text: '登记本作改动要写标题和一句说明。' });
            return;
          }
          await previewDelta({
            kind: kindOfDetector(f.detector), title, statement, fromChapter: writing.chapter, source: 'finding',
            suppress: f.quote?.trim() ? [{ detector: f.detector, code: f.code, quote: f.quote, chapter: writing.chapter }] : [],
          });
        };

        const saveWaive = async function (f) {
          const reason = String((waiveDraft && waiveDraft.reason) || '').trim();
          if (!reason) { setNotice({ tone: c.warn, text: '忽略一条要写一句理由。' }); return; }
          setBusy('忽略');
          try {
            await face.waive(writing.chapter, f.detector + '/' + f.code, f.quote || '', reason, project || undefined);
            setWaiveDraft(null);
            setNotice({ tone: c.success, text: '已记录忽略：' + reason });
            const revision = await refresh();
            if (Number.isInteger(revision) && draftCache.current.get(writing.chapter) === writing.draft) await doCheck(revision);
          } catch (error) {
            setNotice({ tone: c.error, text: '忽略失败：' + String((error && error.message) || error) });
          } finally {
            setBusy('');
          }
        };

        const undoWaive = async function (id) {
          if (busy) return;
          setBusy('撤销忽略');
          try {
            await face.unwaive(id, project || undefined);
            setNotice({ tone: c.success, text: '已撤销忽略 ' + id });
            const revision = await refresh();
            if (Number.isInteger(revision) && draftCache.current.get(writing.chapter) === writing.draft) await doCheck(revision);
          } catch (error) {
            setNotice({ tone: c.error, text: '撤销失败：' + String((error && error.message) || error) });
          } finally { setBusy(''); }
        };

        const tinyLink = { appearance: 'none', border: 'none', background: 'transparent', color: 'var(--fic-accent)', fontSize: 12, fontFamily: 'inherit', cursor: 'pointer', padding: '4px 2px', minHeight: 30 };

        return h(Sheet, {
          title: h('div', { style: { display: 'flex', alignItems: 'center', gap: 7 } },
            h('span', { style: { color: c.text, fontSize: 14.5, fontWeight: 600 } }, sheet.section === 'check' ? '草稿检查' : '写作准备'),
            h('span', { style: { color: c.faint, fontSize: 10.5 } }, sheet.section === 'check' ? chapterTitle(writing.chapter) + ' · 只检查，不改稿' : '核对本章资料，复制后粘贴到会话'),
          ),
          onClose: returnSheet,
        },
          h('div', { className: 'fic-prompt-row' },
            h('select', { 'aria-label': '写作章节',
              value: writing.chapter, disabled: !!busy,
              onChange: function (event) { switchWritingChapter(event.target.value); },
              style: { appearance: 'none', border: '1px solid ' + c.border, background: c.layer2, color: c.text, borderRadius: 8, padding: '4px 7px', fontSize: 11.5, fontFamily: 'inherit', outline: 'none', flex: 1, minWidth: 0 },
            }, scenes.map(function (ch) { return h('option', { key: ch.id, value: ch.id }, ch.id + ' ' + (ch.title || '')); })),
            button({ small: true, icon: 'bookmark', disabled: !ready, onClick: copyContract, children: '复制契约' }),
            button({ small: true, icon: 'pen', disabled: !ready, onClick: () => setShowPrompt(!showPrompt), children: showPrompt ? '收起指令' : '预览指令' }),
          ),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 7, marginBottom: 8 } },
            button({ small: true, variant: 'primary', icon: 'pen', disabled: !ready, onClick: startInConversation, children: '复制起稿指令' }),
            h('span', { style: { color: c.faint, fontSize: 10, lineHeight: 1.5 } }, '复制后粘贴到会话，写完再回来检查'),
          ),
          writing.phase === 'loading' ? h('div', { style: { color: c.faint, fontSize: 12, padding: 10 } }, '编译契约…')
            : writing.phase === 'error' ? h('div', { style: { color: c.error, fontSize: 12, padding: 10 } }, '编译失败：' + writing.error)
              : writing.phase === 'empty' ? emptyState('还没有章节', '点击顶部的「导入原著」。')
                : h('div', null,
                    showPrompt
                      ? h('div', { style: { marginBottom: 9 } },
                          h('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 } },
                            h('span', { style: { color: c.faint, fontSize: 10.5, flex: 1, minWidth: 0 } }, '勾选本次起稿需要的资料，预览会同步更新。'),

                          ),
                          h('div', { className: 'fic-actions' }, ['目标', '视角', '知情', '锚点'].map(name => h('label', { key: name, className: 'fic-checkrow' },
                            h('input', { type: 'checkbox', checked: !omit[writing.chapter]?.includes(name), onChange: e => {
                              const fields = new Set(omit[writing.chapter] || []);
                              if (e.target.checked) fields.delete(name); else fields.add(name);
                              setOmit({ ...omit, [writing.chapter]: [...fields] });
                            } }), name))),
                          h('textarea', {
                            'aria-label': '起稿指令', readOnly: true, value: buildPrompt(), rows: 9,
                            style: {
                              width: '100%', boxSizing: 'border-box', resize: 'vertical', appearance: 'none',
                              border: '1px solid ' + c.border2, background: c.layer2, color: c.sub,
                              borderRadius: 8, padding: '7px 9px', fontSize: 11, lineHeight: 1.7,
                              fontFamily: 'inherit', outline: 'none', whiteSpace: 'pre-wrap',
                            },
                          }),
                        )
                      : null,
                    sectionLabel('契约', h('span', { style: { color: c.faint, fontSize: 10 } }, (writing.markdown || '').length + ' 字')),
                    ORDER.map(function (name) {
                      const value = tags && tags[name];
                      if (!value) return null;
                      return h('div', { key: name, style: { marginBottom: 7 } },
                        h('div', { style: { color: c.faint, fontSize: 10, marginBottom: 1 } }, name),
                        h('div', { style: { color: c.text, fontSize: 11.5, lineHeight: 1.75, paddingLeft: 7, borderLeft: '2px solid ' + c.border2 } }, value),
                      );
                    }),
                    sectionLabel('草稿检查'),
                    h('textarea', {
                      ref: draftBox, value: writing.draft, rows: 5,
                      placeholder: '把一段草稿贴进来，按这一章的契约检查…',
                      onChange: function (event) {
                        ++checkSeq.current;
                        const draft = event.target.value;
                        draftCache.current.set(writing.chapter, draft);
                        setWriting(prev => ({ ...prev, draft, checked: null }));
                        setPromoteDraft(null); setWaiveDraft(null);
                      },
                      style: {
                        width: '100%', boxSizing: 'border-box', resize: 'vertical', appearance: 'none',
                        border: '1px solid ' + c.border, background: c.layer2, color: c.text,
                        borderRadius: 8, padding: '7px 9px', fontSize: 11.5, lineHeight: 1.75,
                        fontFamily: 'inherit', outline: 'none', whiteSpace: 'pre-wrap',
                      },
                    }),
                    h('div', { ref: reportBox, role: 'status', style: { display: 'flex', alignItems: 'center', gap: 8, marginTop: 6, flexWrap: 'wrap' } },
                      button({ variant: 'primary', small: true, disabled: !!busy, onClick: doCheck, children: busy === '检查' ? '检查中…' : '运行检查' }),
                      writing.checked
                        ? h('span', { style: { color: summary.blockers ? c.error : summary.warnings ? c.warn : c.success, fontSize: 11 } },
                            '阻断 ' + (summary.blockers || 0) + ' · 提醒 ' + (summary.warnings || 0) + ' · 必检 ' + (summary.gateFindings || 0)
                            + (summary.suppressed ? ' · 本作放过 ' + summary.suppressed : '')
                            + (waivedFindings.length ? ' · 已忽略 ' + waivedFindings.length : ''))
                        : h('span', { style: { color: c.faint, fontSize: 10.5 } }, '只报告，不改稿'),
                    ),

                    openFindings.length
                      ? openFindings.map(function (f, i) {
                          const tone = f.severity === 'blocker' ? c.error : f.severity === 'warning' ? c.warn : c.faint;
                          const draftKey = (f.detector || '') + '/' + (f.code || '') + '#' + i;
                          const editing = waiveDraft && waiveDraft.key === draftKey;
                          const promoting = promoteDraft && promoteDraft.key === draftKey;
                          return h('div', { key: 'f' + i, style: { marginTop: 6, padding: '6px 8px', borderLeft: '3px solid ' + tone, background: c.layer2, borderRadius: '0 7px 7px 0' } },
                            h('div', { style: { display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' } },
                              chip(({ blocker: '阻断', warning: '提醒' })[f.severity] || '提示', tone),
                              h('b', { title: f.detector + '/' + f.code, style: { fontSize: 12 } }, findingLabel(f)),
                              h('span', { style: { marginLeft: 'auto', display: 'inline-flex', gap: 6 } },
                                f.offset !== null && f.offset !== undefined
                                  ? h('button', { type: 'button', onClick: () => {
                                    const ev = f.canonRef?.knownBy?.evidence;
                                    if (ev?.chapter) jump(ev);
                                    else if (f.detector === 'knowledge') goSheet('knowledge');
                                    else jump({ chapter: writing.chapter, quote: f.quote, offset: f.offset });
                                  }, style: tinyLink }, '看依据')
                                  : null,
                                h('button', {
                                  type: 'button',
                                  onClick: function () {
                                    setPromoteDraft({
                                      key: draftKey,
                                      finding: f,
                                      title: findingLabel(f) + ' · 有意改写',
                                      statement: '本作保留「' + (f.quote || '这一段') + '」的写法。',
                                    });
                                  },
                                  style: tinyLink,
                                }, '登记为改动'),
                                h('button', { type: 'button', onClick: function () { setWaiveDraft({ key: draftKey, reason: '', finding: f }); }, style: tinyLink }, '忽略'),
                              ),
                            ),
                            h('div', { style: { color: c.text, fontSize: 11.5, lineHeight: 1.7, marginTop: 3 } }, f.quote),
                            f.detector === 'knowledge' && f.canonRef?.knownBy?.fromChapter
                              ? h('div', { style: { color: c.sub, fontSize: 12 } }, '本章尚未得知这条线索。「看依据」会打开后文原句。')
                              : f.why ? h('div', { style: { color: c.sub, fontSize: 11.5, marginTop: 2 } }, f.why) : null,
                            editing
                              ? h('div', { style: { marginTop: 6, display: 'flex', gap: 5, alignItems: 'center' } },
                                  h('input', {
                                    type: 'text', value: (waiveDraft && waiveDraft.reason) || '', placeholder: '为什么可以忽略（必填）',
                                    onChange: function (event) { setWaiveDraft({ key: draftKey, reason: event.target.value, finding: f }); },
                                    onKeyDown: function (event) { if (event.key === 'Enter') saveWaive(f); },
                                    style: { flex: 1, minWidth: 0, appearance: 'none', border: '1px solid ' + c.border2, background: c.layer, color: c.text, borderRadius: 7, padding: '3px 7px', fontSize: 11, fontFamily: 'inherit', outline: 'none' },
                                  }),
                                  button({ small: true, variant: 'primary', disabled: busy === '忽略', onClick: function () { return saveWaive(f); }, children: '保存' }),
                                  button({ small: true, onClick: function () { setWaiveDraft(null); }, children: '取消' }),
                                )
                              : null,
                            promoting
                              ? h('div', { style: { marginTop: 6, display: 'grid', gap: 4 } },
                                  h('input', {
                                    type: 'text', value: (promoteDraft && promoteDraft.title) || '', placeholder: '一句话标题，如 裴照与沈砚是恋人',
                                    onChange: function (event) { setPromoteDraft(Object.assign({}, promoteDraft, { title: event.target.value })); },
                                    style: { width: '100%', boxSizing: 'border-box', appearance: 'none', border: '1px solid ' + c.border2, background: c.layer, color: c.text, borderRadius: 7, padding: '3px 7px', fontSize: 11, fontFamily: 'inherit', outline: 'none' },
                                  }),
                                  h('textarea', {
                                    value: (promoteDraft && promoteDraft.statement) || '', rows: 3, placeholder: '本作改成什么、为什么；写进契约的【本作】段',
                                    onChange: function (event) { setPromoteDraft(Object.assign({}, promoteDraft, { statement: event.target.value })); },
                                    style: { width: '100%', boxSizing: 'border-box', resize: 'vertical', appearance: 'none', border: '1px solid ' + c.border2, background: c.layer, color: c.text, borderRadius: 7, padding: '4px 7px', fontSize: 11, lineHeight: 1.6, fontFamily: 'inherit', outline: 'none' },
                                  }),
                                  h('div', { style: { display: 'flex', gap: 5 } },
                                    button({ small: true, variant: 'primary', disabled: busy === '登记改动', onClick: function () { return savePromote(f); }, children: '预览影响' }),
                                    button({ small: true, onClick: function () { setPromoteDraft(null); }, children: '取消' }),
                                  ),
                                )
                              : null,
                          );
                        })
                      : writing.checked ? h('div', { style: { color: c.success, fontSize: 11.5, marginTop: 8 } }, '没有未忽略的问题（这一章契约下）。') : null,

                    suppressed.length
                      ? h('div', null,
                          sectionLabel('本作设定放过', h('span', { style: { color: c.faint, fontSize: 10 } }, suppressed.length + ' 条')),
                          suppressed.map(function (f, i) {
                            return h('div', { key: 'x' + i, style: { marginTop: 4, padding: '5px 8px', borderLeft: '3px solid ' + c.business, background: c.layer2, borderRadius: '0 7px 7px 0', opacity: 0.9 } },
                              h('div', { style: { display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' } },
                                chip('本作放过', c.business),
                                h('span', { style: { color: c.faint, fontSize: 10 } }, f.detector + '/' + f.code),
                              ),
                              h('div', { style: { color: c.sub, fontSize: 10.5, marginTop: 2 } }, f.quote),
                              h('div', { style: { color: c.faint, fontSize: 10, marginTop: 1 } },
                                '按「' + ((f.suppressedBy && f.suppressedBy.title) || '本作设定') + '」放过'),
                            );
                          }),
                        )
                      : null,

                    waivedFindings.length
                      ? h('div', null,
                          sectionLabel('已忽略', h('span', { style: { color: c.faint, fontSize: 10 } }, waivedFindings.length + ' 条')),
                          waivedFindings.map(function (f, i) {
                            const w = waiverFor(f);
                            return h('div', { key: 'w' + i, style: { marginTop: 4, padding: '5px 8px', borderLeft: '3px solid ' + c.border2, background: c.layer2, borderRadius: '0 7px 7px 0', opacity: 0.85 } },
                              h('div', { style: { display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' } },
                                chip('已忽略', c.faint),
                                h('span', { style: { color: c.faint, fontSize: 10 } }, f.detector + '/' + f.code),
                                h('span', { style: { marginLeft: 'auto' } },
                                  h('button', { type: 'button', onClick: function () { return undoWaive(w && w.id); }, style: tinyLink }, '撤销')),
                              ),
                              h('div', { style: { color: c.sub, fontSize: 10.5, marginTop: 2 } }, '理由：' + ((w && w.reason) || '')),
                            );
                          }),
                        )
                      : null,
                  ),
        );
      }

      // ── 作者私设（AU / 私设 / 错名） ──────────────────────────────────────────
      function declareSheet() {
        const d = (data && data.declarations) || { auRules: [], headcanonSignatures: [], typos: {} };
        const draft = declareDraft || {};
        const setDraft = function (patch) { setDeclareDraft(Object.assign({}, draft, patch)); };
        const save = async function (kind, payload, okText) {
          try {
            await face.declare(kind, payload, project || undefined);
            setDeclareDraft({});
            setNotice({ tone: c.success, text: okText });
            await refresh();
          } catch (error) {
            setNotice({ tone: c.error, text: '保存失败：' + String((error && error.message) || error) });
          }
        };
        const inputStyle = {
          flex: 1, minWidth: 0, appearance: 'none', border: '1px solid ' + c.border2,
          background: c.layer, color: c.text, borderRadius: 7, padding: '3px 7px',
          fontSize: 11, fontFamily: 'inherit', outline: 'none', boxSizing: 'border-box',
        };
        const rowStyle = { display: 'flex', gap: 5, alignItems: 'center', padding: '4px 0', borderBottom: '1px solid ' + c.border, fontSize: 11.5 };
        const xButton = function (onClick) {
          return h('button', {
            type: 'button', onClick: onClick, title: '删除',
            style: { appearance: 'none', border: 'none', background: 'transparent', color: c.faint, cursor: 'pointer', fontSize: 12, padding: '0 3px', fontFamily: 'inherit' },
          }, '✕');
        };
        const typos = Object.entries(d.typos || {});
        return h(Sheet, {
          title: h('div', { style: { display: 'flex', alignItems: 'center', gap: 7 } },
            h('span', { style: { color: c.text, fontSize: 14.5, fontWeight: 600 } }, '作者私设'),
            h('span', { style: { color: c.faint, fontSize: 10.5 } }, '不进 canon，只用来抓漏'),
          ),
          onClose: function () { setSheet(null); },
        },
          h('div', { style: { color: c.faint, fontSize: 10.5, lineHeight: 1.7, marginBottom: 6 } },
            '检查原著向草稿时，将提示误用的 AU 规则、私设句和错名。'),

          sectionLabel('AU 规则', chip(String(d.auRules.length), c.faint)),
          d.auRules.length
            ? d.auRules.map(function (rule) {
                return h('div', { key: rule.id, style: rowStyle },
                  h('span', { style: { color: c.text, minWidth: 56, flexShrink: 0 } }, rule.name),
                  h('span', { style: { display: 'flex', gap: 3, flex: 1, flexWrap: 'wrap' } },
                    (rule.signatures || []).map(function (sig) { return chip(sig, c.business); })),
                  xButton(function () { return save('au', { remove: rule.id }, '已删除 ' + rule.name); }),
                );
              })
            : h('div', { style: { color: c.faint, fontSize: 11, padding: '3px 0' } }, '还没有 AU 规则。'),
          h('div', { style: { display: 'flex', gap: 5, marginTop: 6 } },
            h('input', { type: 'text', value: draft.auName || '', placeholder: '规则名，如 回魂钟', onChange: function (e) { setDraft({ auName: e.target.value }); }, style: inputStyle }),
            h('input', { type: 'text', value: draft.auSigs || '', placeholder: '触发词，逗号分隔', onChange: function (e) { setDraft({ auSigs: e.target.value }); }, style: inputStyle }),
            button({ small: true, onClick: function () { return save('au', { name: draft.auName, signatures: draft.auSigs, text: draft.auText }, '已记下 AU 规则'); }, children: '添加' }),
          ),

          sectionLabel('私设签名', chip(String(d.headcanonSignatures.length), c.faint)),
          d.headcanonSignatures.length
            ? d.headcanonSignatures.map(function (sig, i) {
                return h('div', { key: 'hc' + i, style: rowStyle },
                  h('span', { style: { color: c.faint, width: 18, flexShrink: 0 } }, String(i + 1)),
                  h('span', { style: { color: c.text, flex: 1, minWidth: 0, lineHeight: 1.6 } }, sig),
                  xButton(function () { return save('headcanon', { remove: String(i + 1) }, '已删除私设签名'); }),
                );
              })
            : h('div', { style: { color: c.faint, fontSize: 11, padding: '3px 0' } }, '还没有私设签名。'),
          h('div', { style: { display: 'flex', gap: 5, marginTop: 6 } },
            h('input', { type: 'text', value: draft.hcText || '', placeholder: '一句会被误当成原著的私设，如 苏鹤其实是沈九的女儿', onChange: function (e) { setDraft({ hcText: e.target.value }); }, style: inputStyle }),
            button({ small: true, onClick: function () { return save('headcanon', { text: draft.hcText }, '已记下私设签名'); }, children: '添加' }),
          ),

          sectionLabel('错名', chip(String(typos.length), c.faint)),
          typos.length
            ? typos.map(function ([wrong, right]) {
                return h('div', { key: 'ty' + wrong, style: rowStyle },
                  h('span', { style: { color: c.error } }, wrong),
                  h('span', { style: { color: c.faint } }, '→'),
                  h('span', { style: { color: c.text, flex: 1 } }, right),
                  xButton(function () { return save('typo', { remove: wrong }, '已删除错名 ' + wrong); }),
                );
              })
            : h('div', { style: { color: c.faint, fontSize: 11, padding: '3px 0' } }, '还没有错名。'),
          h('div', { style: { display: 'flex', gap: 5, marginTop: 6 } },
            h('input', { type: 'text', value: draft.typoWrong || '', placeholder: '错名，如 沈研', onChange: function (e) { setDraft({ typoWrong: e.target.value }); }, style: inputStyle }),
            h('input', { type: 'text', value: draft.typoRight || '', placeholder: '正确名，如 沈砚', onChange: function (e) { setDraft({ typoRight: e.target.value }); }, style: inputStyle }),
            button({ small: true, onClick: function () { return save('typo', { wrong: draft.typoWrong, right: draft.typoRight }, '已记下错名'); }, children: '添加' }),
          ),
        );
      }

      // ── 内容路由 ────────────────────────────────────────────────────────────
      function content() {
        if (importOpen) return h('div', { style: { padding: '0 12px 30px', overflowY: 'auto' } }, importPanel());
        if (state.phase === 'error') {
          return h('div', { style: { padding: 14 } }, emptyState('读不到项目状态', state.error || '', button({ small: true, onClick: refresh, children: '重试' })));
        }
        if (!data) {
          return h('div', { style: { padding: 14, color: c.faint, fontSize: 12 } }, '正在读取项目状态…');
        }
        if (!book && (!project || (tab !== 'comic' && tab !== 'hongguo'))) {
          return emptyState('选择一本原著', '从上方切换已有项目，或点击「导入原著」创建新项目。');
        }

        if (tab === 'canon') {
          if (!book) return emptyState('还没有设定数据', '从顶部导入原著，确认资料后可在这里查看人物、势力、关系和世界设定。');
          const inner = sub === 'comic' || sub === 'hongguo'
            ? h(MediaView, { key: sub, face, subRefresh, refresh: manualRefresh, refreshing, project: activeProject(), kind: sub })
            : sub === 'characters' ? characterGrid()
            : sub === 'factions' ? factionGrid()
              : sub === 'relations' ? relationView()
                : sub === 'world' ? worldView()
                  : sub === 'source' ? sourceView()
                    : conflictView();
          return h('div', { className: 'fic-canon' },
            h('div', { className: 'fic-source-nav' }, [['characters','小说'], ['comic','漫画'], ['hongguo','红果']].map(([id, label]) =>
              h('button', { key: id, type: 'button', 'aria-pressed': id === 'characters' ? !['comic','hongguo'].includes(sub) : id === sub,
                onClick: () => { clearReader(); setSub(id); setNotice(null); } }, label)),
              h('button', { type: 'button', className: 'fic-link', disabled: !!busy, onClick: () => collect(activeChapter || chapters[0]?.id) }, '整理人物')),
            sub !== 'comic' && sub !== 'hongguo' ? chips() : null,
            h('div', { style: { flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden' } }, inner),
          );
        }
        if (tab === 'delta') {
          return h('div', { style: { flex: 1, minHeight: 0, overflowY: 'auto' } }, deltaView(), waiversSection(), declarationsEntry());
        }
        if (tab === 'plot') {
          return book ? plotView() : emptyState('还没有剧情数据', '导入原著并确认 canon 后，时间线与伏笔会出现在这里。');
        }
        return writeView();
      }

      // 本作区尾部：被放过的检查（可撤销）+ 作者私设入口
      function waiversSection() {
        const list = (data && data.waivers) || [];
        if (!list.length) return null;
        return h('div', { className: 'fic-sect', style: { padding: '0 14px 12px' } },
          h('div', { className: 'fic-sect-head' },
            h('span', { className: 'fic-sect-title' }, '被放过的检查'),
            h('span', { className: 'fic-sect-meta' }, list.length + ' 条 · 可撤销')),
          h('div', { className: 'fic-card' },
            list.slice(0, 20).map(function (w, i) {
              return h('div', { key: 'w' + i, style: { padding: '6px 0', borderBottom: i === Math.min(list.length, 20) - 1 ? 'none' : '1px dashed ' + c.border } },
                h('div', { style: { display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' } },
                  h('span', { className: 'fic-tag warn' }, w.chapter),
                  h('span', { style: { fontFamily: 'Cascadia Mono,Consolas,monospace', fontSize: 10, color: c.faint } }, w.detector + '/' + w.code),
                  h('button', {
                    type: 'button', className: 'fic-link muted', style: { marginLeft: 'auto' },
                    onClick: function () { return run('撤销放过', function () { return face.unwaive(w.id, project || undefined); }); },
                  }, '撤销'),
                ),
                h('div', { className: 'fic-quote' }, w.quote || '（没有引文）', h('span', { className: 'src' }, '理由：' + (w.reason || '（未写）'))),
              );
            })));
      }

      function declarationsEntry() {
        return h('div', { className: 'fic-sect', style: { padding: '0 14px 14px' } },
          h('div', { className: 'fic-sect-head' },
            h('span', { className: 'fic-sect-title' }, '作者私设'),
            h('span', { className: 'fic-sect-meta' }, '检查器要抓的签名')),
          h('div', { className: 'fic-acc' },
            h('button', { type: 'button', className: 'fic-acc-head', onClick: function () { setSheet({ kind: 'declare' }); } },
              h('span', { className: 't' }, 'AU 规则 / 私设句 / 错名'),
              h('span', { className: 'n' }, '不进 canon'),
              h('span', { style: { color: c.faint, fontSize: 11 } }, '打开 ›'))));
      }

      // ── 抽屉路由 ────────────────────────────────────────────────────────────
      let sheetNode = null;
      if (sheet) {
        if (sheet.kind === 'library') sheetNode = studioWrap('当前书库',
          h('b', null, data?.title || project), h('small', null, '项目修订 ' + data?.revision + ' · ' + chapters.length + ' 章'),
          h('p', null, '退出后保留原著和已保存的资料。可从书库重新打开。'),
          studioButton('退出项目', () => selectProject('')));
        else if (sheet.kind === 'tools') sheetNode = toolsSheet();
        else if (sheet.kind === 'organize' || sheet.kind === 'secret') sheetNode = organizer(sheet.kind === 'secret');
        else if (sheet.kind === 'knowledge') sheetNode = knowledgeSheet();
        else if (sheet.kind === 'impact') sheetNode = impactSheet();
        else if (sheet.kind === 'undo') sheetNode = studioWrap('撤销本作改写',
          h('b', null, sheet.row.title), h('p', null, '仅移除本项目的这条设定。对应的原著检查将恢复，正文保持不变。'),
          h('div', { className: 'fic-actions' }, studioButton('取消', returnSheet),
            studioButton('确认撤销', () => writeStudio('undo', { id: sheet.row.id }, '已撤销本作改写'), true)));
        else if (sheet.kind === 'character') {
          const ch = (book.characters || []).find(function (x) { return x.id === sheet.id; });
          sheetNode = ch ? characterSheet(ch) : null;
        } else if (sheet.kind === 'faction') {
          const f = (book.factions || []).find(function (x) { return x.id === sheet.id; });
          sheetNode = f ? factionSheet(f) : null;
        } else if (sheet.kind === 'avatar') {
          const ch = (book.characters || []).find(function (x) { return x.id === sheet.id; });
          sheetNode = ch ? h(AvatarSheet, {
            character: ch,
            face: face,
            project: activeProject(),
            projectTitle: book.title || '',
            onClose: function () { setSheet(null); },
            onChanged: refresh,
          }) : null;
        } else if (sheet.kind === 'batch') {
          sheetNode = h(BatchAvatarSheet, {
            characters: book.characters || [],
            projectTitle: book.title || '',
            face: face,
            project: activeProject(),
            onClose: function () { setSheet(null); },
            onChanged: refresh,
          });
        } else if (sheet.kind === 'edge') {
          const e = (book.matrix.edges || []).find(function (x) { return x.id === sheet.id; });
          sheetNode = e ? edgeSheet(e) : null;
        } else if (sheet.kind === 'review') {
          sheetNode = reviewSheet();
        } else if (sheet.kind === 'writing') {
          sheetNode = writingSheet();
        } else if (sheet.kind === 'declare') {
          sheetNode = declareSheet();
        }
      }

      return h(
        'div',
        {
          className: 'fic-panel', ref: panelBox,
          style: {
            position: 'relative', height: '100%', display: 'flex', flexDirection: 'column',
            background: c.base, color: c.text, fontFamily: 'inherit', fontSize: 12.5,
            overflow: 'hidden', boxSizing: 'border-box',
          },
        },
        h(Styles, null),
        header,

        project ? tabBar : null,
        h('div', {
          style: {
            flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column',
            // 原著区靠 chips + 内层滚动；其它区整块滚
            overflow: tab === 'canon' ? 'hidden' : tab === 'write' ? 'hidden' : 'auto',
          },
        }, content()),
        book ? chapterFooter() : null,
        sheetNode,
        notice
          ? h('div', { role: 'status', className: 'fic-notice',
              style: {
                position: 'absolute', left: 10, right: 10, bottom: 10, zIndex: 50, maxHeight: '25%', overflow: 'auto',
                padding: '7px 10px', borderRadius: 9, fontSize: 11.5, lineHeight: 1.6,
                background: c.layer3, color: notice.tone || c.text, border: '1px solid ' + c.border2,
              },
            },
            h('div', { style: { display: 'flex', gap: 6 } },
              h('span', { style: { flex: 1, minWidth: 0, wordBreak: 'break-word' } }, notice.text),
              h('button', {
                type: 'button', onClick: function () { setNotice(null); },
                style: { appearance: 'none', border: 'none', background: 'transparent', color: c.faint, cursor: 'pointer', padding: 0, fontFamily: 'inherit', fontSize: 11 },
              }, '×'),
            ),
          )
          : null,
      );
    }

    // ── 会话头入口 ────────────────────────────────────────────────────────────
    function OpenButton(props) {
      const [active, setActive] = React.useState(() => !!props.active?.());
      const [show, setShow] = React.useState(!props.composer);
      React.useEffect(() => {
        let frame;
        const update = () => {
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(() => {
            setActive(!!props.active?.());
            if (props.composer) {
              const header = document.querySelector('[data-fic-header]');
              setShow(!header?.getClientRects().length);
            }
          });
        };
        const observer = new MutationObserver(update);
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden','aria-selected','data-state'] });
        update();
        window.addEventListener('resize', update);
        document.addEventListener('click', update);
        return () => {
          observer.disconnect(); cancelAnimationFrame(frame);
          window.removeEventListener('resize', update); document.removeEventListener('click', update);
        };
      }, [props.active, props.composer]);
      if (!show) return null;
      return h(
        'button',
        {
          type: 'button',
          title: active ? '收起同人工作室' : '打开同人工作室 · 查原著、看设定和检查草稿',
          'aria-label': active ? '收起同人工作室' : '打开同人工作室', 'aria-expanded': active,
          'data-fic-launch': 'true', 'data-fic-header': props.composer ? undefined : 'true',
          onClick: props.open,
          style: {
            appearance: 'none', border: '1px solid var(--dsw-alias-border-l1)',
            background: active ? 'light-dark(#e4f2ed,#203d37)' : 'transparent',
            color: active ? 'light-dark(#126658,#84dcc0)' : 'var(--dsw-alias-label-secondary)',
            borderRadius: 8, padding: '4px 9px', fontSize: 12, lineHeight: '18px', minHeight: 30,
            display: 'inline-flex', alignItems: 'center', gap: 5,
            cursor: 'pointer', fontFamily: 'inherit',
          },
        },
        h(Icon, { name: 'book', size: 16 }), '同人', props.composer ? null : h(Icon, { name: 'pane', size: 14 }),
      );
    }

    return {
      inject: ['slots', 'sidebarRight', 'sidebarRightTabs', 'remote', 'remote.commands'],
      async apply(ctx) {
        // v0.2.3：面板读数据走 panel remote（Host 进程内调用），不再执行 /fic 命令。
        // 命令通道只留给作者显式写操作（on/off、plan set、confirm/reject/resolve…）。
        const isActive = () => ctx.sidebarRight.active?.()?.kind === KIND && !!ctx.sidebarRight.isExpanded?.();
        const hide = () => {
          const current = ctx.sidebarRight.active?.();
          if (current?.kind === KIND && typeof ctx.sidebarRight.hide === 'function') ctx.sidebarRight.hide(current.id);
          else ctx.sidebarRight.toggleExpanded?.();
        };
        let panelRemote = null
        try {
          const dispose = await ctx.remote.$mount(TYPERT_REMOTE)
          if (typeof dispose === 'function') {
            ctx.effect(() => () => {
              try {
                dispose()
              } catch {
                // 已经卸载
              }
            })
          }
          panelRemote = ctx.get('remote.novelFanficPanel') ?? null
          if (!panelRemote) console.error('[novel-fanfic] remote.novelFanficPanel 未注册')
        } catch (error) {
          console.error('[novel-fanfic] panel remote mount 失败', error)
        }
        ctx.effect(
          () =>
            ctx.slots.inject('sidebar.right.pane.tab', function () {
              return ctx.slots.register(
                {
                  name: 'sidebar.right.pane.tab',
                  key: TAB_ID,
                  inject: function (sessionId) {
                    // 远端命令调用的返回是 RPC 包装：{ ok, value?, error? }；
                    // value 是宿主 CommandExecution：{ commandId, result: { kind, text? } }。
                    async function run(line) {
                      // 资料操作不向会话追加路径、任务卡或原文。只有切换模型工具走宿主命令。
                      // 兼容不提供新接口的旧宿主。写入失败不得自动回退重发。
                      if (typeof panelRemote?.updatePanel === 'function' && !/^\/fic (?:on|off)$/.test(line)) {
                        const result = await callRemote('updatePanel', { operation: line.slice(5) });
                        if (result?.kind !== 'success') throw new Error(result?.text || '工作室操作未完成');
                        return result.text;
                      }
                      let rpc;
                      try {
                        rpc = await ctx.remote.commands.execute(sessionId, line, []);
                      } catch (error) {
                        throw new Error('命令通道不可用：' + String((error && error.message) || error));
                      }
                      if (!rpc || !rpc.ok) {
                        const reason = rpc && rpc.error ? rpc.error.message || rpc.error.code : '未知错误';
                        throw new Error('执行 ' + line + ' 失败：' + String(reason || ''));
                      }
                      const exec = rpc.value;
                      if (!exec) throw new Error('未知命令：' + line + '（插件未加载，或该会话没有这个命令）');
                      const result = exec.result;
                      if (!result || result.kind !== 'success') {
                        throw new Error((result && result.text) || line + ' 没有返回结果');
                      }
                      return result.text;
                    }

                    async function runJson(line) {
                      const text = await run(line);
                      try {
                        return JSON.parse(text);
                      } catch (error) {
                        throw new Error(line + ' 返回的不是 JSON：' + String((error && error.message) || error));
                      }
                    }

                    const withProject = (project) => (project ? ' --project ' + project : '');

                    // panel remote 的返回是 RPC 包装 { ok, value?, error? }；成功时直接用 value。
                    const unwrap = (rpc) => {
                      if (rpc && rpc.ok === false) {
                        const reason = rpc.error ? (rpc.error.message || rpc.error.code) : '未知错误';
                        throw new Error('工作室请求失败：' + String(reason || ''));
                      }
                      return rpc && typeof rpc === 'object' && 'value' in rpc ? rpc.value : rpc;
                    };
                    const callRemote = (method, request) => {
                      const remote = panelRemote;
                      if (!remote || typeof remote[method] !== 'function') {
                        return Promise.reject(new Error('面板读接口未就绪：请更新并重载 DSH（0.2.3 起面板读取走 remote）。'));
                      }
                      return Promise.resolve(remote[method](sessionId, request || {})).then(unwrap);
                    };

                    return {
                      hide,
                      load: function (project) {
                        return callRemote('getPanel', { project: project || null });
                      },
                      getAvatar: function (characterId, project) {
                        return callRemote('getAvatar', { characterId: characterId, project: project || null });
                      },
                      avatar: function (request, project) {
                        return callRemote('avatar', Object.assign({}, request || {}, { project: project || null }));
                      },
                      media: function (request, project) {
                        return callRemote('media', Object.assign({}, request || {}, { project: project || null }));
                      },
                      studio: request => callRemote('studio', request),
                      disable: () => run('/fic off'),
                      analysis: function (request, project) {
                        return callRemote('analysis', Object.assign({}, request || {}, { project: project || null }));
                      },
                      projects: function () {
                        return callRemote('listProjects', {});
                      },
                      use: function (project) {
                        return runJson('/fic use ' + project + ' --json');
                      },
                      leave: function () { return run('/fic leave'); },
                      enable: function () {
                        return run('/fic on');
                      },
                      chapter: function (id, project) {
                        return callRemote('getChapter', { chapter: id, project: project || null });
                      },
                      contract: function (id, project) {
                        return callRemote('getContract', { chapter: id, project: project || null });
                      },
                      // 章节任务卡（v0.2.0）：读走 remote，写仍走 /fic plan set。
                      plan: function (id, project) {
                        return callRemote('getPlan', { chapter: id, project: project || null });
                      },
                      planSet: function (id, patch, project) {
                        const p = patch || {};
                        // 数组字段用 U+001F（单元分隔符）拼接：作者在节拍里写「|」也不会被拆开。
                        const SEP = '\u001f';
                        let line = '/fic plan set ' + id;
                        const add = function (flag, value) {
                          if (value === undefined || value === null || value === '') return;
                          const text = Array.isArray(value) ? value.join(SEP) + SEP : String(value);
                          line += ' ' + flag + ' ' + encodeURIComponent(text);
                        };
                        add('--title', p.title);
                        add('--goal', p.goal);
                        add('--arc', p.arc);
                        add('--pov', p.pov);
                        add('--place-time', p.placeTime);
                        add('--reader', p.readerExpectation);
                        add('--anchors', p.anchors);
                        add('--beats', p.beats);
                        add('--avoid', p.avoid);
                        add('--open', p.openQuestions);
                        add('--target-chars', p.targetChars);
                        add('--status', p.status);
                        add('--source-chapter', p.sourceChapter);
                        return runJson(line + ' --json' + withProject(project));
                      },
                      planClear: function (id, project) {
                        return runJson('/fic plan clear ' + id + ' --json' + withProject(project));
                      },
                      search: function (term, project) {
                        // 0.2.3：走 remote，term/limit 结构化传递（旧命令路径会把 --limit 的 20 拼进搜索词）。
                        return callRemote('search', { term: term, limit: 20, project: project || null });
                      },
                      preview: function (file, project) {
                        return callRemote('previewImport', { file: file, project: project || null });
                      },
                      pickDir: async function () {
                        // 只有作者点按钮时才调用；不在挂载/刷新时触发。
                        return callRemote('pickDirectory');
                      },
                      files: function (dir) {
                        return callRemote('listImportFiles', { dir: dir });
                      },
                      waive: function (chapter, code, quote, reason, project) {
                        return runJson('/fic waive ' + chapter + ' ' + code
                          + ' --quote ' + encodeURIComponent(quote || '')
                          + ' --reason ' + encodeURIComponent(reason || '')
                          + ' --json' + withProject(project));
                      },
                      unwaive: function (id, project) {
                        return runJson('/fic unwaive ' + id + ' --json' + withProject(project));
                      },
                      declare: function (kind, payload, project) {
                        const p = payload || {};
                        let line = '/fic declare ' + kind;
                        if (p.remove) {
                          line += ' --remove ' + encodeURIComponent(p.remove);
                        } else {
                          if (p.name) line += ' --name ' + encodeURIComponent(p.name);
                          if (p.text) line += ' --text ' + encodeURIComponent(p.text);
                          if (p.signatures) line += ' --signatures ' + encodeURIComponent(p.signatures);
                          if (p.wrong) line += ' --wrong ' + encodeURIComponent(p.wrong);
                          if (p.right) line += ' --right ' + encodeURIComponent(p.right);
                        }
                        return runJson(line + ' --json' + withProject(project));
                      },
                      deltas: function (project) {
                        return callRemote('getDeltas', { project: project || null });
                      },
                      addDelta: function (payload, project) {
                        const p = payload || {};
                        let line = '/fic delta add';
                        if (p.kind) line += ' --kind ' + encodeURIComponent(p.kind);
                        if (p.title) line += ' --title ' + encodeURIComponent(p.title);
                        if (p.statement) line += ' --text ' + encodeURIComponent(p.statement);
                        if (p.subjects) {
                          const subjects = Array.isArray(p.subjects) ? p.subjects.join(',') : p.subjects;
                          line += ' --subjects ' + encodeURIComponent(subjects);
                        }
                        if (p.fromChapter) line += ' --from ' + encodeURIComponent(p.fromChapter);
                        if (p.source === 'finding' && p.suppress && p.suppress[0]) {
                          const s = p.suppress[0];
                          line += ' --detector ' + encodeURIComponent(s.detector)
                            + ' --code ' + encodeURIComponent(s.code)
                            + ' --quote ' + encodeURIComponent(s.quote || '')
                            + ' --chapter ' + encodeURIComponent(s.chapter || '');
                        }
                        return runJson(line + ' --json' + withProject(project));
                      },
                      removeDelta: function (id, project) {
                        return runJson('/fic delta remove ' + id + ' --json' + withProject(project));
                      },
                      savePremise: function (text, project) {
                        return runJson('/fic delta premise --text ' + encodeURIComponent(text || '') + ' --json' + withProject(project));
                      },
                      confirm: function (ids, project) {
                        return run('/fic confirm ' + ids.join(',') + withProject(project));
                      },
                      reject: function (ids, project) {
                        return run('/fic reject ' + ids.join(',') + withProject(project));
                      },
                      resolve: function (id, choice, project) {
                        return run('/fic resolve ' + id + ' ' + choice + withProject(project));
                      },
                      importSource: function (file, project, digest) {
                        const line = '/fic import --path-uri ' + encodeURIComponent(file) + withProject(project);
                        return digest ? runJson(line + ' --digest ' + digest + ' --json') : run(line);
                      },
                      checkDraft: function (id, text, project) {
                        return callRemote('checkDraft', { chapter: id, text: text, project: project || null });
                      },
                    };
                  },
                },
                Panel,
              );
            }),
          'novel-fanfic: sidebar body',
        );

        ctx.effect(
          () =>
            ctx.sidebarRightTabs.register({
              id: TAB_ID,
              kind: KIND,
              priority: 'extension',
              title: function () {
                return LABEL;
              },
              guide: [
                {
                  id: 'studio',
                  order: 10,
                  title: function () {
                    return '同人工作室';
                  },
                  description: function () {
                    return '本章管理任务与检查，原著管理小说、漫画与短剧，本作记录改写，剧情核对时间线。';
                  },
                },
              ],
              keepMounted: true,
            }),
          'novel-fanfic: sidebar tab',
        );

        // 新建会话还没有会话头。工具条挂载后只保留上方的常规入口。
        for (const [name, composer] of [['conversation.session.header.utilities', false], ['conversation.input.left', true]]) {
          ctx.effect(() => ctx.slots.inject(name, () => ctx.slots.register({
            name, id: composer ? 'novel-fanfic-composer' : 'novel-fanfic-open', order: 40,
            inject: () => ({
              composer, active: isActive,
              open: () => { if (isActive()) hide(); else ctx.sidebarRight.openTab(KIND); },
            }),
          }, OpenButton)), 'novel-fanfic: ' + name);
        }
      },
    };
  },
});
