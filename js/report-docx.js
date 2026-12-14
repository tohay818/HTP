/* 浏览器端生成 HTP Word 报告（移植自 backend/report_bundle.py），依赖全局 docx（docx@8 UMD） */
(function (global) {
  'use strict';

  var STAGE_ORDER = [
    ['precheck', '前置检查 Agent'],
    ['spatial_form', '空间布局 Agent'],
    ['house', '房屋分析 Agent'],
    ['tree', '树木分析 Agent'],
    ['person', '人物分析 Agent'],
    ['adjudicator', '综合裁决 Agent'],
    ['risk', '风险规则引擎'],
    ['report', '报告生成 Agent']
  ];
  var FONT = 'Microsoft YaHei';

  function D() {
    if (!global.docx) throw new Error('docx 库未加载，请检查网络');
    return global.docx;
  }

  function run(text, o) {
    o = o || {};
    return new (D().TextRun)({
      text: String(text == null ? '' : text),
      bold: !!o.bold,
      size: Math.round((o.size || 11) * 2),
      color: o.color,
      font: { ascii: FONT, eastAsia: FONT, hAnsi: FONT }
    });
  }

  function para(text, o) {
    o = o || {};
    return new (D().Paragraph)({
      children: [run(text, o)],
      alignment: o.center ? D().AlignmentType.CENTER : undefined,
      spacing: { after: (o.after == null ? 6 : o.after) * 20 },
      bullet: o.bullet ? { level: 0 } : undefined
    });
  }

  function heading(text, level) {
    var H = D().HeadingLevel;
    return new (D().Paragraph)({
      heading: level === 1 ? H.HEADING_1 : (level === 2 ? H.HEADING_2 : H.HEADING_3),
      children: [run(text, { bold: true, size: level === 1 ? 16 : (level === 2 ? 14 : 12) })]
    });
  }

  function stripInline(s) {
    return s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1').replace(/`(.+?)`/g, '$1');
  }

  function markdown(md, out) {
    var text = String(md || '').replace(/\r\n?/g, '\n').replace(/\\n/g, '\n');
    var olN = 0;
    text.split('\n').forEach(function (line) {
      var t = line.trim();
      var m;
      if (!t) return;
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) { out.push(para('─'.repeat(24), { size: 10, after: 8 })); return; }
      if ((m = t.match(/^(#{1,6})\s+(.*)$/))) { olN = 0; out.push(heading(stripInline(m[2].trim()), Math.min(3, m[1].length))); return; }
      if ((m = t.match(/^[-*+]\s+(.*)$/))) { out.push(para(stripInline(m[1].trim()), { bullet: true })); return; }
      if ((m = t.match(/^\d+\.\s+(.*)$/))) { olN += 1; out.push(para(olN + '. ' + stripInline(m[1].trim()))); return; }
      out.push(para(stripInline(t)));
    });
  }

  function pretty(o) { try { return JSON.stringify(o, null, 2); } catch (e) { return String(o); } }

  function stageEntries(stages) {
    var out = [];
    if (!stages || typeof stages !== 'object') return out;
    var label = {};
    STAGE_ORDER.forEach(function (p) { label[p[0]] = p[1]; });
    if ('precheck' in stages || 'round1' in stages || 'adjudicator' in stages) {
      if (stages.precheck != null) out.push([label.precheck, stages.precheck]);
      var r1 = (stages.round1 && typeof stages.round1 === 'object') ? stages.round1 : {};
      ['spatial_form', 'house', 'tree', 'person'].forEach(function (k) { if (k in r1) out.push([label[k], r1[k]]); });
      if (stages.adjudicator != null) out.push([label.adjudicator, stages.adjudicator]);
      if (stages.risk != null) out.push([label.risk, stages.risk]);
      return out;
    }
    STAGE_ORDER.forEach(function (p) { if (stages[p[0]] != null) out.push([p[1], stages[p[0]]]); });
    if (!out.length) Object.keys(stages).forEach(function (k) { out.push([k, stages[k]]); });
    return out;
  }

  function stageSummary(p) {
    if (p == null) return '';
    if (typeof p === 'object') {
      var keys = ['summary', 'precheck_summary', 'dimension_summary', 'overall_summary'];
      for (var i = 0; i < keys.length; i++) if (p[keys[i]]) return String(p[keys[i]]);
      if (p.data && typeof p.data === 'object' && p.data.summary) return String(p.data.summary);
      var bits = [];
      ['house_detected', 'tree_detected', 'person_detected', 'risk_level', 'final_risk_level'].forEach(function (k) {
        if (k in p) bits.push(k + '=' + p[k]);
      });
      if (bits.length) return bits.join('；');
      return pretty(p).slice(0, 2500);
    }
    return String(p).slice(0, 2500);
  }

  function dataUrlToBytes(u) {
    var s = String(u || '');
    if (s.indexOf('data:image/') !== 0 || s.indexOf(',') < 0) return null;
    var bin = atob(s.split(',')[1]);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  function imageSize(u) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () { resolve({ w: img.naturalWidth, h: img.naturalHeight }); };
      img.onerror = function () { resolve(null); };
      img.src = u;
    });
  }

  async function build(p) {
    p = p || {};
    var c = [];
    var now = new Date();
    var ts = p.analyzed_at || new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().replace('T', ' ').slice(0, 19);
    c.push(para('HTP 房树人绘画分析报告', { size: 20, bold: true, color: '0F172A', center: true }));
    c.push(para('生成时间：' + ts, { size: 10, color: '64748B', center: true }));
    if (p.meta && p.meta.risk_level) c.push(para('风险等级参考：' + p.meta.risk_level, { size: 10 }));

    c.push(heading('一、原始绘画', 1));
    var bytes = dataUrlToBytes(p.image_base64);
    var sz = bytes ? await imageSize(p.image_base64) : null;
    if (bytes && sz && sz.w) {
      var w = 530; // ≈14cm
      c.push(new (D().Paragraph)({
        alignment: D().AlignmentType.CENTER,
        children: [new (D().ImageRun)({ data: bytes, transformation: { width: w, height: Math.round(w * sz.h / sz.w) } })]
      }));
    } else {
      c.push(para('（未提供原始图片）'));
    }

    c.push(heading('二、结构化摘要', 1));
    var s = p.structured;
    if (s && typeof s === 'object' && Object.keys(s).length) {
      var ov = (s.overall && typeof s.overall === 'object') ? s.overall : {};
      if (ov.headline) c.push(para('总体印象：' + ov.headline));
      if (ov.risk_level_label || ov.risk_level) c.push(para('观察等级：' + (ov.risk_level_label || ov.risk_level)));
      var dims = s.dimensions || [];
      if (dims.length) {
        c.push(heading('六维画像', 2));
        dims.forEach(function (d) { if (d && typeof d === 'object') c.push(para('- ' + (d.label || '') + '：' + (d.score != null ? d.score : '—'))); });
      }
      var st = s.strengths || [];
      if (st.length) {
        c.push(heading('积极资源', 2));
        st.forEach(function (x) { c.push(para('- ' + (typeof x === 'string' ? x : (x && (x.text || x.title)) || ''))); });
      }
      var sg = s.suggestions || [];
      if (sg.length) {
        c.push(heading('可以尝试', 2));
        sg.forEach(function (x, i) {
          var t = typeof x === 'string' ? x : (x && (x.text || [x.title, x.detail].filter(Boolean).join('：'))) || '';
          c.push(para((i + 1) + '. ' + t));
        });
      }
    } else {
      c.push(para('（无结构化摘要）'));
    }

    c.push(heading('三、各 Agent 分析结果', 1));
    var src = (p.thinking_steps && typeof p.thinking_steps === 'object' && Object.keys(p.thinking_steps).length) ? p.thinking_steps : p.stages;
    var entries = stageEntries(src);
    if (!entries.length) c.push(para('（无分阶段结果）'));
    entries.forEach(function (e) {
      c.push(heading(e[0], 2));
      var sum = stageSummary(e[1]);
      if (sum) markdown(sum, c);
    });

    c.push(heading('四、完整解读报告', 1));
    if (p.reply && String(p.reply).trim()) markdown(p.reply, c);
    else c.push(para('（无完整报告文本）'));
    c.push(para('声明：本报告由 AI 基于 HTP 绘画分析框架生成，仅供心理健康教育与筛查参考，不构成临床诊断。', { size: 9 }));

    var doc = new (D().Document)({
      sections: [{
        properties: { page: { margin: { top: 1020, bottom: 1020, left: 1134, right: 1134 } } },
        children: c
      }]
    });
    return D().Packer.toBlob(doc);
  }

  global.HTPReportDocx = { build: build };
})(window);
