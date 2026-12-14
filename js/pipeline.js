/*
 * HTP multi-agent pipeline (browser port of backend/htp_pipeline.py + app.py analysis entry).
 * precheck → parallel analysis → adjudicator → risk → report
 *
 * Exposes: window.HTPPipeline = { run(opts), PrecheckRejected, stripInlineFieldTags }
 */
(function (global) {
  'use strict';

  // ─────────────────────────────────────────────
  // Timeouts (seconds, same defaults/clamps as the Python env vars)
  // ─────────────────────────────────────────────
  function clampInt(value, def, min, max) {
    var n = parseInt(value, 10);
    if (isNaN(n)) n = def;
    return Math.max(min, Math.min(n, max));
  }
  var DEFAULT_TIMEOUTS = { mm: 75, text: 240, report: 60 };

  var ROLE_KNOWLEDGE = {
    house: '房屋维度知识要点：重点关注边界感、安全感、家庭关系象征、开放性与防御性。' +
      '解释应温和谨慎，不做病理化定性。',
    tree: '树木维度知识要点：重点关注生命力、成长性、稳定性、内在能量与承压模式。' +
      '注意给出替代解释，避免把单一树木特征直接上升为整体人格定论。',
    person: '人物维度知识要点：重点关注自我形象、人际姿态、表达意愿、脆弱点以及画风影响。' +
      '不要根据画面直接推断绘画者真实性别或年龄。',
    spatial_form: '形式与空间层知识要点：只关注布局、比例、线条、空间使用、阴影、擦改与协调性。' +
      '该维度提供的是形式证据，不负责内容层总评。'
  };

  var DEFAULT_MANIFEST_FILES = [
    '01_precheck_system.txt', '01_precheck_user.txt',
    '02_house_system.txt', '02_house_user.txt',
    '03_tree_system.txt', '03_tree_user.txt',
    '04_person_system.txt', '04_person_user.txt',
    '05_spatial_form_system.txt', '05_spatial_form_user.txt',
    '06_adjudicator_system.txt', '06_adjudicator_user.txt',
    '07_report_system.txt', '07_report_user.txt'
  ];

  // ─────────────────────────────────────────────
  // Python-semantics helpers
  // ─────────────────────────────────────────────
  function isDict(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function isStr(v) { return typeof v === 'string'; }
  function truthy(v) {
    if (v === null || v === undefined || v === false || v === 0 || v === '') return false;
    if (typeof v === 'number' && isNaN(v)) return false;
    if (Array.isArray(v)) return v.length > 0;
    if (isDict(v)) return Object.keys(v).length > 0;
    return true;
  }
  // Python `a or b or c`
  function por() {
    var last;
    for (var i = 0; i < arguments.length; i++) {
      last = arguments[i];
      if (truthy(last)) return last;
    }
    return last;
  }
  // dict.get(k) that tolerates non-dicts
  function get(o, k) { return isDict(o) ? o[k] : undefined; }
  function has(o, k) { return isDict(o) && Object.prototype.hasOwnProperty.call(o, k); }
  // iterate like Python for-loop over list / str / dict
  function iter(v) {
    if (Array.isArray(v)) return v;
    if (isStr(v)) return Array.from(v);
    if (isDict(v)) return Object.keys(v);
    return [];
  }
  function strip(s) { return String(s).replace(/^\s+|\s+$/g, ''); }
  // code-point aware s[:n]
  function cut(s, n) {
    s = String(s);
    var arr = Array.from(s);
    return arr.length > n ? arr.slice(0, n).join('') : s;
  }
  function plen(s) { return Array.from(String(s)).length; }
  // json.dumps(v, ensure_ascii=False) default separators (", ", ": ")
  function pyDumps(v) {
    if (v === null || v === undefined) return 'null';
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    if (typeof v === 'number') return isFinite(v) ? String(v) : (isNaN(v) ? 'NaN' : (v > 0 ? 'Infinity' : '-Infinity'));
    if (isStr(v)) return JSON.stringify(v);
    if (Array.isArray(v)) return '[' + v.map(pyDumps).join(', ') + ']';
    if (isDict(v)) {
      return '{' + Object.keys(v).map(function (k) { return JSON.stringify(k) + ': ' + pyDumps(v[k]); }).join(', ') + '}';
    }
    return JSON.stringify(String(v));
  }
  // str(x) approximation (Python repr for containers is approximated by JSON)
  function pyStr(v) {
    if (v === null || v === undefined) return 'None';
    if (v === true) return 'True';
    if (v === false) return 'False';
    if (isStr(v)) return v;
    if (typeof v === 'number') return String(v);
    return pyDumps(v);
  }
  // float(v); returns null when Python would raise TypeError/ValueError
  function pyFloat(v) {
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (typeof v === 'number') return v;
    if (isStr(v)) {
      var t = strip(v).replace(/_/g, '');
      if (!/^[+-]?((\d+\.?\d*|\.\d+)(e[+-]?\d+)?|inf(inity)?|nan)$/i.test(t)) return null;
      return parseFloat(t.replace(/inf(inity)?/i, 'Infinity'));
    }
    return null;
  }
  // round() with banker's rounding
  function pyRound(x) {
    var f = Math.floor(x);
    var diff = x - f;
    if (diff > 0.5) return f + 1;
    if (diff < 0.5) return f;
    return f % 2 === 0 ? f : f + 1;
  }

  // ── llm_client.parse_json_response ──
  function parseJsonResponse(text) {
    if (text === null || text === undefined) return null;
    text = strip(text);
    if (text.indexOf('```json') === 0) text = text.slice(7);
    if (text.indexOf('```') === 0) text = text.slice(3);
    if (text.length >= 3 && text.slice(-3) === '```') text = text.slice(0, -3);
    text = strip(text);
    try { return JSON.parse(text); } catch (e) { /* fallthrough */ }
    var start = text.indexOf('{');
    var end = text.lastIndexOf('}');
    if (start !== -1 && end !== -1 && end > start) {
      try { return JSON.parse(text.slice(start, end + 1)); } catch (e2) { /* fallthrough */ }
    }
    return null;
  }

  function safeJson(value) {
    if (value === null || value === undefined) return '';
    if (isStr(value)) return value;
    return JSON.stringify(value, null, 2);
  }

  function renderPrompt(template, variables) {
    var rendered = template;
    Object.keys(variables).forEach(function (key) {
      rendered = rendered.split('{{' + key + '}}').join(safeJson(variables[key]));
    });
    return rendered;
  }

  // ─────────────────────────────────────────────
  // Prompt pack (fetched from promptBase, cached per base)
  // ─────────────────────────────────────────────
  var promptCache = {};

  function fetchText(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    });
  }

  function loadPromptPack(base) {
    if (promptCache[base]) return promptCache[base];
    var p = fetchText(base + 'manifest.json')
      .then(function (txt) {
        var data;
        try { data = JSON.parse(txt); } catch (e) { data = null; }
        if (!isDict(data)) data = { active_prompt_files: DEFAULT_MANIFEST_FILES };
        return data;
      }, function () { return { active_prompt_files: DEFAULT_MANIFEST_FILES }; })
      .then(function (manifest) {
        var files = por(manifest.active_prompt_files, []);
        var texts = {};
        var missing = [];
        return Promise.all(iter(files).map(function (name) {
          return fetchText(base + name).then(function (t) { texts[name] = t; }, function () { missing.push(name); });
        })).then(function () {
          if (missing.length) throw new Error('HTP 主链 prompt 缺失: ' + missing.join(', '));
          return texts;
        });
      });
    promptCache[base] = p;
    p.catch(function () { delete promptCache[base]; });
    return p;
  }

  function loadPrompt(ctx, name) {
    if (Object.prototype.hasOwnProperty.call(ctx.prompts, name)) return Promise.resolve(ctx.prompts[name]);
    return fetchText(ctx.promptBase + name).then(function (t) { ctx.prompts[name] = t; return t; });
  }

  // ─────────────────────────────────────────────
  // HTTP (replaces urllib)
  // ─────────────────────────────────────────────
  // Resolves to parsed JSON body; rejects with {kind:'http',code,detail} | {kind:'network'} | {kind:'timeout'}
  function postChat(baseUrl, apiKey, payload, timeoutSec) {
    var url = String(baseUrl || '').replace(/\/+$/, '') + '/chat/completions';
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutSec * 1000);
    return fetch(url, {
      method: 'POST',
      headers: (global.HTPSettings && global.HTPSettings.authHeaders)
        ? global.HTPSettings.authHeaders(baseUrl, apiKey)
        : { 'Authorization': 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (resp) {
      return resp.text().then(function (raw) {
        if (!resp.ok) {
          var err = new Error('HTTP ' + resp.status);
          err.kind = 'http'; err.code = resp.status; err.detail = raw || '';
          throw err;
        }
        return raw ? JSON.parse(raw) : {};
      });
    }, function (e) {
      var err;
      if (e && e.name === 'AbortError') {
        err = new Error('timed out after ' + timeoutSec + 's');
        err.kind = 'timeout';
      } else {
        err = new Error((e && e.message) || String(e));
        err.kind = 'network';
      }
      throw err;
    }).then(function (v) { clearTimeout(timer); return v; }, function (e) { clearTimeout(timer); throw e; });
  }

  function firstMessageContent(out) {
    var choices = get(out, 'choices');
    var c0 = Array.isArray(choices) && choices.length ? choices[0] : {};
    var msg = get(c0, 'message');
    var content = get(msg, 'content');
    return content === undefined ? '' : content;
  }

  function callHtpMultimodal(ctx, systemText, userText, imageBase64, temperature, timeout) {
    var vis = ctx.config.vision || {};
    if (!vis.apiKey) return Promise.reject(new Error('未配置 HTP_API_KEY'));
    if (temperature === undefined) temperature = 0.2;
    if (timeout === undefined || timeout === null) timeout = ctx.timeouts.mm;
    var payload = {
      model: vis.model,
      messages: [
        { role: 'system', content: systemText },
        { role: 'user', content: [
          { type: 'text', text: userText },
          { type: 'image_url', image_url: { url: imageBase64 } }
        ] }
      ],
      temperature: temperature
    };
    return postChat(vis.baseUrl, vis.apiKey, payload, timeout).then(function (out) {
      return strip(por(firstMessageContent(out), ''));
    }, function (e) {
      if (e.kind === 'http') throw new Error('HTP 上游 HTTP 错误 ' + e.code + ': ' + cut(e.detail, 500));
      if (e.kind === 'timeout') throw new Error('HTP 上游请求超时: ' + cut(e.message, 300));
      if (e.kind === 'network') throw new Error('HTP 上游网络错误: ' + cut(e.message, 300));
      throw e;
    });
  }

  function callTextRaw(ctx, systemText, userText, temperature, maxTokens, timeout) {
    var txt = ctx.config.text || {};
    if (!txt.apiKey) return Promise.reject(new Error('未配置文本模型 API'));
    if (temperature === undefined) temperature = 0.4;
    if (maxTokens === undefined) maxTokens = 4000;
    if (timeout === undefined || timeout === null) timeout = ctx.timeouts.text;
    var payload = {
      model: txt.model || 'deepseek-chat',
      messages: [
        { role: 'system', content: systemText },
        { role: 'user', content: userText }
      ],
      temperature: temperature,
      max_tokens: maxTokens
    };
    return postChat(txt.baseUrl || 'https://api.deepseek.com/v1', txt.apiKey, payload, timeout).then(function (data) {
      var content = firstMessageContent(data);
      if (Array.isArray(content)) {
        var parts = [];
        content.forEach(function (item) {
          if (isDict(item) && truthy(item.text)) parts.push(pyStr(item.text));
          else if (truthy(item)) parts.push(pyStr(item));
        });
        return strip(parts.join(''));
      }
      return strip(por(content, ''));
    }, function (e) {
      if (e.kind === 'http') throw new Error('文本模型 HTTP 错误 ' + e.code + ': ' + cut(e.detail, 500));
      if (e.kind === 'timeout') throw new Error('文本模型请求超时: ' + cut(e.message, 300));
      if (e.kind === 'network') throw new Error('文本模型网络错误: ' + cut(e.message, 300));
      throw e;
    });
  }

  async function callTextJson(ctx, systemText, userText, temperature, maxTokens, timeout) {
    if (temperature === undefined) temperature = 0.3;
    if (maxTokens === undefined) maxTokens = 4000;
    var lastRaw = '';
    for (var i = 0; i < 2; i++) {
      var raw = await callTextRaw(ctx, systemText, userText, temperature, maxTokens, timeout);
      lastRaw = raw;
      var parsed = parseJsonResponse(raw);
      if (parsed !== null) return parsed;
    }
    throw new Error('文本节点 JSON 解析失败: ' + cut(lastRaw || '', 500));
  }

  async function runMultimodalJson(ctx, systemName, userName, variables, imageBase64, attempts, timeout) {
    if (attempts === undefined) attempts = 2;
    var promptVars = Object.assign({}, variables);
    promptVars.image_base64 = '[已附图]';
    var systemText = renderPrompt(await loadPrompt(ctx, systemName), promptVars);
    var baseUserText = renderPrompt(await loadPrompt(ctx, userName), promptVars);
    var lastError = '';
    for (var attempt = 1; attempt <= Math.max(1, attempts); attempt++) {
      var userText = baseUserText;
      if (attempt > 1) {
        userText += '\n\n注意：上一次输出无法被系统解析。请只输出一个完整 JSON 对象，不要解释，不要 Markdown。';
      }
      var raw;
      try {
        raw = await callHtpMultimodal(ctx, systemText, userText, imageBase64, undefined, timeout);
      } catch (e) {
        lastError = String((e && e.message) || e);
        if (lastError.indexOf('超时') !== -1 || lastError.toLowerCase().indexOf('timed out') !== -1) break;
        continue;
      }
      var parsed = parseJsonResponse(raw);
      if (isDict(parsed)) return parsed;
      lastError = '输出不是合法 JSON: ' + cut(raw || '', 300);
    }
    throw new Error(systemName + ' ' + (lastError || '未返回有效 JSON'));
  }

  async function runTextJson(ctx, systemName, userName, variables, maxTokens, timeout) {
    var systemText = renderPrompt(await loadPrompt(ctx, systemName), variables);
    var userText = renderPrompt(await loadPrompt(ctx, userName), variables);
    return callTextJson(ctx, systemText, userText, undefined, maxTokens === undefined ? 4000 : maxTokens, timeout);
  }

  async function runTextMarkdown(ctx, systemName, userName, variables, timeout) {
    var systemText = renderPrompt(await loadPrompt(ctx, systemName), variables);
    var userText = renderPrompt(await loadPrompt(ctx, userName), variables);
    return callTextRaw(ctx, systemText, userText, 0.5, 6000, timeout || ctx.timeouts.report);
  }

  function isReportUsable(reportText) {
    var text = strip(reportText || '');
    if (plen(text) < 500) return false;
    var markers = ['整体印象', '心理画像', '优势', '建议', '重要说明'];
    var hit = markers.filter(function (m) { return text.indexOf(m) !== -1; }).length;
    return hit >= 3;
  }

  // ─────────────────────────────────────────────
  // 硬编码风险判定（不依赖 risk Agent LLM 调用）
  // ─────────────────────────────────────────────
  var DIRECT_URGENT_KEYWORDS = [
    'suicide', 'self-harm', 'self harm', 'blood',
    'injury', 'wound', 'weapon', 'knife', 'gun', 'shoot', 'kill',
    'death', 'dead', 'crossed out', 'cross-out', 'cross out',
    'cage', 'caged', 'prison', 'imprison', 'trap', 'trapped',
    'rope', 'noose', '吊绳', '绳套', '上吊', '吊起',
    '自伤', '自残', '自杀', '轻生', '血', '伤口',
    '武器', '刀', '枪', '死亡', '杀死', '划掉', '囚禁', '关在'
  ];

  function isDirectUrgentFlag(text) {
    var t = strip(text || '').toLowerCase();
    if (!t) return false;
    return DIRECT_URGENT_KEYWORDS.some(function (k) { return t.indexOf(k) !== -1; });
  }

  function determineRisk(adjudicatorResult, precheck) {
    var final = {};
    if (isDict(adjudicatorResult)) final = por(adjudicatorResult.step8_final_assessment, adjudicatorResult);

    var urgentFlags = por(get(final, 'urgent_flags'), []);
    if (!Array.isArray(urgentFlags)) urgentFlags = truthy(urgentFlags) ? [pyStr(urgentFlags)] : [];

    var finalRisk = strip(pyStr(por(get(final, 'final_risk_level'), get(final, 'risk_level'), ''))).toLowerCase();
    var baseRisk = strip(pyStr(por(get(final, 'base_risk_level'), ''))).toLowerCase();

    var precheckUrgent = [];
    if (isDict(precheck)) precheckUrgent = por(precheck.urgent_visual_flags, []);

    // list(set(...)) — order-preserving dedupe (Python set order is arbitrary)
    var allUrgent = [];
    iter(urgentFlags).concat(iter(precheckUrgent)).forEach(function (f) {
      var s = strip(pyStr(f));
      if (s && allUrgent.indexOf(s) === -1) allUrgent.push(s);
    });

    var directUrgent = allUrgent.filter(isDirectUrgentFlag);

    if (directUrgent.length) {
      return {
        risk_level: 'urgent',
        risk_flags: directUrgent,
        urgent_flags: directUrgent,
        need_human_review: true,
        safety_note: '检测到高危信号，建议尽快安排专业人员面谈评估。'
      };
    }

    var risk = finalRisk || baseRisk;
    if (['normal', 'watch', 'concern', 'urgent'].indexOf(risk) === -1) risk = 'watch';

    var riskFlags = [];
    iter(por(get(final, 'key_recommendations'), [])).forEach(function (item) {
      if (isStr(item) && strip(item)) riskFlags.push(strip(item));
    });
    allUrgent.forEach(function (flag) {
      if (riskFlags.indexOf(flag) === -1) riskFlags.push(flag);
    });

    var needReview = risk === 'concern' || risk === 'urgent';
    var safetyNote = '';
    if (risk === 'concern') safetyNote = '建议安排专业心理咨询师面谈进一步评估。';
    else if (risk === 'urgent') safetyNote = '建议尽快安排专业人员面谈评估。';

    return {
      risk_level: risk,
      risk_flags: riskFlags,
      urgent_flags: [],
      need_human_review: needReview,
      safety_note: safetyNote
    };
  }

  // ─────────────────────────────────────────────
  // 可视化结构化摘要（供前端图表渲染）
  // ─────────────────────────────────────────────
  var VIZ_RISK_LABEL = { normal: '状态良好', watch: '保持观察', concern: '需要关注', urgent: '紧急关注' };
  var VIZ_DIM_ORDER = [
    ['emotional_stability', '情绪稳定性'],
    ['social_openness', '社交开放度'],
    ['self_identity', '自我认同'],
    ['family_security', '家庭安全感'],
    ['reality_adaptation', '现实适应'],
    ['creativity', '想象与表达']
  ];
  var VIZ_FORM_ORDER = [
    ['line_pressure', '笔压强度'],
    ['line_stability', '线条稳定性'],
    ['canvas_usage', '画面占比'],
    ['detail_density', '细节密度']
  ];

  function vizClampScore(v, def) {
    if (def === undefined) def = 50;
    var f = pyFloat(v);
    if (f === null || !isFinite(f)) return def;
    var n = pyRound(f);
    return Math.max(0, Math.min(100, n));
  }

  // 模型偶发把 JSON 字段泄漏到中文里，如「…水平较低 (art_skill_estimate: low)。」
  var LLM_PAREN_INLINE = /\s*[(（]\s*[a-z][a-z0-9_.]*\s*[:：]\s*[^)）]+[)）]/gi;

  function stripInlineFieldTags(text) {
    if (text === null || text === undefined) return '';
    var s = String(text);
    for (var i = 0; i < 32; i++) {
      var t = s.replace(LLM_PAREN_INLINE, '');
      if (t === s) break;
      s = t;
    }
    s = s.replace(/[ \t\u3000]{2,}/g, ' ');
    s = s.replace(/\s+([，。；、！？])/g, '$1');
    return strip(s);
  }

  function vizSanitize(v, maxLen) {
    if (maxLen === undefined) maxLen = 200;
    var s = stripInlineFieldTags(strip(pyStr(por(v, ''))));
    if (plen(s) > maxLen) s = cut(s, maxLen).replace(/\s+$/, '');
    return s;
  }

  function spatialListToText(items) {
    if (!truthy(items) || !Array.isArray(items)) return '';
    var keys = ['text', 'observation', 'finding', 'content', 'description', 'factor', 'evidence', 'detail'];
    var parts = [];
    items.forEach(function (item) {
      if (isStr(item) && strip(item)) parts.push(strip(item));
      else if (isDict(item)) {
        for (var i = 0; i < keys.length; i++) {
          var v = item[keys[i]];
          if (isStr(v) && strip(v)) { parts.push(strip(v)); break; }
        }
      }
    });
    return parts.join(' ');
  }

  function collectSpatialCorpus(sf) {
    if (!isDict(sf)) return '';
    var blobs = ['objective_observations', 'formal_findings', 'supportable_inferences',
      'unsupported_inferences', 'formal_risk_signals'].map(function (k) { return spatialListToText(sf[k]); });
    return strip(blobs.filter(Boolean).join(' '));
  }

  function kwFormAdjust(text, ups, downs, step, cap) {
    if (step === undefined) step = 7;
    if (cap === undefined) cap = 21;
    if (!text) return 50;
    var delta = 0;
    ups.forEach(function (u) { if (text.indexOf(u) !== -1) delta += step; });
    downs.forEach(function (d) { if (text.indexOf(d) !== -1) delta -= step; });
    delta = Math.max(-cap, Math.min(cap, delta));
    return Math.max(18, Math.min(82, 50 + delta));
  }

  function inferFormScoresFromCorpus(text) {
    return {
      line_pressure: kwFormAdjust(text,
        ['笔压重', '用力', '线条粗', '墨迹', '深线', '浓线', '粗线', '顿挫', '压痕'],
        ['笔压轻', '轻描', '细线', '浅线', '淡淡', '轻触', '纤细']),
      line_stability: kwFormAdjust(text,
        ['流畅', '连贯', '平稳', '稳定', '整齐', '干净', '清晰', '肯定'],
        ['颤抖', '断续', '碎线', '凌乱', '杂乱', '反复', '涂改', '锯齿', '不确定']),
      canvas_usage: kwFormAdjust(text,
        ['占满', '铺满', '大面积', '满幅', '主体大', '充满'],
        ['极小', '角落', '一隅', '留白多', '大片空白', '偏小', '收缩']),
      detail_density: kwFormAdjust(text,
        ['细节', '丰富', '具体', '装饰', '层次', '纹理', '精细'],
        ['简略', '简单', '粗略', '单线', '少细节', '符号化', '极简'])
    };
  }

  var FORM_SOURCE_KEYS = {
    line_pressure: ['line_pressure', 'pressure', 'stroke_pressure', '笔压'],
    line_stability: ['line_stability', 'stability', 'line_quality', '线条质量'],
    canvas_usage: ['canvas_usage', 'size_usage', 'space_usage', '画面占比'],
    detail_density: ['detail_density', 'details', 'detail_level', '细节']
  };

  // Returns [numeric score or null, note]
  function parseFormScoreCell(sub) {
    if (sub === null || sub === undefined) return [null, ''];
    var sc, note;
    if (isDict(sub)) {
      sc = sub.score;
      note = strip(pyStr(por(sub.note, sub.hint, '')));
    } else {
      sc = sub;
      note = '';
    }
    if (sc === null || sc === undefined || (isStr(sc) && !strip(sc))) return [null, note];
    if (pyFloat(sc) === null) return [null, note];
    return [sc, note];
  }

  function buildFormMetricsFromSpatial(sf) {
    sf = isDict(sf) ? sf : {};
    var corpus = collectSpatialCorpus(sf);
    var inferred = false;
    var placeholder = false;
    var modelBlock = sf.form_indicator_scores;

    function extractLegacyVal(candidates) {
      for (var i = 0; i < candidates.length; i++) {
        var v = sf[candidates[i]];
        if (isDict(v)) {
          var sc = por(v.score, v.value, v.level);
          var ds = por(v.description, v.desc, v.note, '');
          if (sc !== null && sc !== undefined) return [sc, strip(pyStr(ds))];
        } else if (v !== null && v !== undefined && !Array.isArray(v)) {
          return [v, ''];
        }
      }
      return [null, ''];
    }

    var inferredCorpus = corpus ? inferFormScoresFromCorpus(corpus) : null;

    var formMetrics = VIZ_FORM_ORDER.map(function (pair) {
      var key = pair[0], label = pair[1];
      var scRaw = null;
      var note = '';
      if (isDict(modelBlock)) {
        var cell = parseFormScoreCell(modelBlock[key]);
        if (cell[0] !== null) { scRaw = cell[0]; note = cell[1]; }
      }
      if (scRaw === null) {
        var lg = extractLegacyVal(FORM_SOURCE_KEYS[key] || []);
        scRaw = lg[0];
        if (lg[1]) note = note || lg[1];
      }
      if (scRaw === null && inferredCorpus !== null) {
        scRaw = has(inferredCorpus, key) ? inferredCorpus[key] : 50;
        inferred = true;
        if (!note) note = '据形式描述推断';
      }
      if (scRaw === null) {
        scRaw = 50;
        placeholder = true;
        if (!note) note = '暂无形式分项';
      }
      return { key: key, label: label, value: vizClampScore(scRaw), desc: vizSanitize(note, 24) };
    });

    var allFifty = formMetrics.every(function (m) { return m.value === 50; });
    var allEmptyDesc = formMetrics.every(function (m) { return !strip(m.desc || ''); });
    var modelHadScores = isDict(modelBlock) && VIZ_FORM_ORDER.some(function (p) {
      return parseFormScoreCell(modelBlock[p[0]])[0] !== null;
    });
    if (corpus && allFifty && allEmptyDesc && modelHadScores && truthy(inferredCorpus)) {
      formMetrics.forEach(function (m) {
        m.value = vizClampScore(has(inferredCorpus, m.key) ? inferredCorpus[m.key] : 50);
        m.desc = vizSanitize('据形式描述推断', 24);
      });
      inferred = true;
      placeholder = false;
    }

    var meta = {};
    if (placeholder && !corpus) {
      meta.placeholder = true;
      meta.hint = '未获取到形式层分项与描述，条形图为中性占位；请以完整解读为准。';
    } else if (inferred) {
      meta.inferred = true;
      meta.hint = '分项由形式分析文字推断或与模型分项互校，仅供参考。';
    } else if (allFifty && allEmptyDesc) {
      meta.uniform_default = true;
      meta.hint = '未输出可区分的形式分项刻度，条形图为中性参考；请结合完整解读中的形式分析理解。';
    }
    return [formMetrics, meta];
  }

  function mapToVizSummary(precheck, round1Results, adjudicatorResult, riskResult) {
    var adj = isDict(adjudicatorResult) ? adjudicatorResult : {};
    var final = por(adj.step8_final_assessment, {});

    // ── overall ──
    var riskLevel = strip(pyStr(por(get(riskResult, 'risk_level'), get(final, 'final_risk_level'),
      get(final, 'risk_level_raw'), 'watch'))).toLowerCase();
    if (!has(VIZ_RISK_LABEL, riskLevel)) riskLevel = 'watch';

    var headlineRaw = por(get(final, 'overall_summary'), get(final, 'risk_reasoning'),
      '已完成 HTP 绘画分析,可查看下方详情。');
    var headline = strip(pyStr(headlineRaw)).split('。')[0];
    if (headline && headline.slice(-1) !== '。') headline += '。';

    var overall = {
      headline: vizSanitize(headline, 80),
      risk_level: riskLevel,
      risk_level_label: VIZ_RISK_LABEL[riskLevel]
    };

    // ── dimensions ──
    var dimSrc = por(adj.step7_dimensional_scores, {});
    var dimKeyMap = {
      emotional_stability: 'emotional_stability',
      social_openness: 'social_openness',
      self_identity: 'self_worth',
      family_security: 'family_security',
      reality_adaptation: 'reality_adaptation',
      creativity: 'creative_expression'
    };
    var dimensions = VIZ_DIM_ORDER.map(function (pair) {
      var key = pair[0], label = pair[1];
      var srcKey = dimKeyMap[key] || key;
      var entry = por(get(dimSrc, srcKey), {});
      var score, note;
      if (isDict(entry)) {
        score = entry.score;
        note = strip(pyStr(por(entry.key_evidence, '')));
      } else {
        score = entry;
        note = '';
      }
      return { key: key, label: label, score: vizClampScore(score), note: vizSanitize(note, 30) };
    });

    // ── form_metrics ──
    var sf = isDict(round1Results) ? round1Results.spatial_form : {};
    var fm = buildFormMetricsFromSpatial(sf);
    var formMetrics = fm[0], formMetricsMeta = fm[1];

    // ── parts ──
    var positives = iter(por(adj.step1_extract_positives, []));
    var negatives = iter(por(adj.step2_extract_negatives, []));
    var partTitles = {
      house: '房屋 · 家庭与安全感',
      tree: '树木 · 生命力与成长',
      person: '人物 · 自我与人际'
    };
    var letters = { house: 'A', tree: 'B', person: 'C' };

    function collectObs(observations, items, srcLetter, tone) {
      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        if (!isDict(item)) continue;
        if (strip(pyStr(por(item.source, ''))).toUpperCase() !== srcLetter) continue;
        var conf = pyStr(por(item.confidence, '')).toLowerCase();
        if (conf === 'low') continue;
        var text = vizSanitize(por(item.factor, item.evidence, ''), 80);
        if (text && !observations.some(function (o) { return o.text === text; })) {
          observations.push({ tone: tone, text: text });
        }
        if (observations.filter(function (o) { return o.tone === tone; }).length >= 2) break;
      }
    }

    var parts = ['house', 'tree', 'person'].map(function (key) {
      var srcLetter = letters[key];
      var observations = [];
      collectObs(observations, positives, srcLetter, 'positive');
      collectObs(observations, negatives, srcLetter, 'attention');

      var srcNode = isDict(round1Results) ? round1Results[key] : null;
      srcNode = isDict(srcNode) ? srcNode : {};
      var summary = '';
      var fields = ['summary', 'brief', 'overall_interpretation', 'conclusion'];
      for (var i = 0; i < fields.length; i++) {
        var v = srcNode[fields[i]];
        if (truthy(v) && isStr(v)) { summary = strip(v); break; }
      }
      if (!observations.length) observations.push({ tone: 'neutral', text: '已完成该部分分析,详见完整报告。' });
      return {
        key: key,
        title: partTitles[key],
        summary: vizSanitize(summary, 40),
        observations: observations.slice(0, 5)
      };
    });

    // ── feature_tags ──
    var tags = [];
    var seen = {};
    var patterns = iter(por(adj.step6_co_occurrence_patterns, []));
    outer:
    for (var pi = 0; pi < patterns.length; pi++) {
      var pat = patterns[pi];
      if (!isDict(pat)) continue;
      var matched = por(pat.matched_features, []);
      if (!Array.isArray(matched)) continue;
      var tone = truthy(pat.triggered) ? 'attention' : 'neutral';
      for (var mi = 0; mi < matched.length; mi++) {
        var feat = matched[mi];
        var label = vizSanitize(isStr(feat) ? feat : '', 12);
        if (label && !seen[label]) {
          seen[label] = true;
          tags.push({ label: label, tone: tone });
        }
        if (tags.length >= 8) break;
      }
      if (tags.length >= 8) break outer;
    }

    if (tags.length < 6) {
      var firstFour = positives.slice(0, 4);
      for (var fi = 0; fi < firstFour.length; fi++) {
        var it = firstFour[fi];
        if (!isDict(it)) continue;
        var lbl = vizSanitize(por(it.factor, ''), 12);
        if (lbl && !seen[lbl]) {
          seen[lbl] = true;
          tags.push({ label: lbl, tone: 'positive' });
        }
        if (tags.length >= 8) break;
      }
    }

    // ── strengths ──
    var strengths = [];
    for (var si = 0; si < positives.length; si++) {
      var p = positives[si];
      if (!isDict(p)) continue;
      if (pyStr(por(p.confidence, '')).toLowerCase() === 'low') continue;
      var st = vizSanitize(por(p.factor, p.evidence, ''), 40);
      if (st && strengths.indexOf(st) === -1) strengths.push(st);
      if (strengths.length >= 4) break;
    }

    // ── suggestions ──
    var suggestions = [];
    var recs = iter(por(get(final, 'key_recommendations'), [])).slice(0, 5);
    recs.forEach(function (item) {
      var title, detail;
      if (isDict(item)) {
        title = vizSanitize(por(item.title, item.action, item.text, ''), 20);
        detail = vizSanitize(por(item.detail, item.description, item.how, ''), 80);
      } else {
        var raw = strip(pyStr(item));
        var partsStr;
        var idx;
        if ((idx = raw.indexOf('：')) !== -1) partsStr = [raw.slice(0, idx), raw.slice(idx + 1)];
        else if ((idx = raw.indexOf(':')) !== -1) partsStr = [raw.slice(0, idx), raw.slice(idx + 1)];
        else if ((idx = raw.indexOf(',')) !== -1) partsStr = [raw.slice(0, idx), raw.slice(idx + 1)];
        else {
          var chars = Array.from(raw);
          partsStr = [chars.slice(0, 20).join(''), chars.length > 20 ? chars.slice(20).join('') : ''];
        }
        title = vizSanitize(partsStr[0], 20);
        detail = vizSanitize(partsStr.length > 1 ? partsStr[1] : '', 80);
      }
      if (title) suggestions.push({ title: title, detail: detail });
    });

    var out = {
      overall: overall,
      dimensions: dimensions,
      form_metrics: formMetrics,
      parts: parts,
      feature_tags: tags,
      strengths: strengths,
      suggestions: suggestions
    };
    if (truthy(formMetricsMeta)) out.form_metrics_meta = formMetricsMeta;
    return out;
  }

  function buildVizSummary(precheck, round1Results, adjudicatorResult, riskResult) {
    try {
      return mapToVizSummary(precheck, round1Results, adjudicatorResult, riskResult);
    } catch (e) {
      return null;
    }
  }

  // ─────────────────────────────────────────────
  // Precheck rejection + stage events
  // ─────────────────────────────────────────────
  function PrecheckRejected(message, precheck) {
    var err = new Error(message);
    Object.setPrototypeOf(err, PrecheckRejected.prototype);
    err.name = 'PrecheckRejected';
    err.precheck = isDict(precheck) ? precheck : {};
    return err;
  }
  PrecheckRejected.prototype = Object.create(Error.prototype);
  PrecheckRejected.prototype.constructor = PrecheckRejected;

  var STAGE_LABELS = {
    precheck: '前置检查 Agent',
    house: '房屋分析 Agent',
    tree: '树木分析 Agent',
    person: '人物分析 Agent',
    spatial_form: '空间布局 Agent',
    adjudicator: '综合裁决 Agent',
    risk: '风险规则引擎',
    report: '报告生成 Agent'
  };

  function emitStage(onStage, stage, status, data, error) {
    if (!onStage) return;
    try {
      onStage({
        stage: stage,
        status: status,
        label: STAGE_LABELS[stage] || stage,
        data: data === undefined ? null : data,
        error: error || ''
      });
    } catch (e) { /* ignore */ }
  }

  function boolDetected(value) {
    if (typeof value === 'boolean') return value;
    if (isStr(value)) return ['true', '1', 'yes', 'on'].indexOf(strip(value).toLowerCase()) !== -1;
    return truthy(value);
  }

  function confidenceLevel(precheck, key) {
    var conf = get(precheck, 'element_confidence');
    if (!isDict(conf)) return '';
    return strip(pyStr(por(conf[key], ''))).toLowerCase();
  }

  function gatePrecheck(precheck) {
    if (!isDict(precheck)) throw PrecheckRejected('前置检查未返回有效结果', precheck);

    var explicitFail = precheck.precheck_passed === false;
    var compliance = strip(pyStr(por(precheck.htp_compliance, ''))).toLowerCase();
    var rejectReason = strip(pyStr(por(precheck.reject_reason, '')));

    var missing = [];
    if (!boolDetected(precheck.house_detected)) missing.push('房屋');
    if (!boolDetected(precheck.tree_detected)) missing.push('树木');
    if (!boolDetected(precheck.person_detected)) missing.push('人物');

    var lowConf = ['house', 'tree', 'person'].filter(function (k) {
      return ['low', 'none', 'unknown', ''].indexOf(confidenceLevel(precheck, k)) !== -1;
    }).length;

    if (explicitFail || compliance === 'invalid') {
      throw PrecheckRejected(rejectReason || '画面不符合房树人测验要求，请绘制可辨认的房子、树木和人物后再提交。', precheck);
    }
    if (missing.length) {
      throw PrecheckRejected('画面中未识别到完整的房树人三要素，缺少：' + missing.join('、') + '。请按提示绘制后再提交。', precheck);
    }
    if (compliance === 'partial' && lowConf >= 2) {
      throw PrecheckRejected(rejectReason || '房/树/人要素辨识度不足，请绘制更清晰的房子、树木和人物后再提交。', precheck);
    }
    if (lowConf >= 3) {
      throw PrecheckRejected('画面中尚无法辨认清晰的房、树、人要素，请勿提交乱涂或空白画作。', precheck);
    }
    return precheck;
  }

  function textItems(items, limit, prefix) {
    if (limit === undefined) limit = 2;
    prefix = prefix || '';
    if (!Array.isArray(items)) return '';
    var keys = ['text', 'finding', 'factor', 'description', 'evidence', 'note', 'summary'];
    var parts = [];
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (isStr(item) && strip(item)) parts.push(strip(item));
      else if (isDict(item)) {
        var found = false;
        for (var k = 0; k < keys.length; k++) {
          var val = item[keys[k]];
          if (isStr(val) && strip(val)) { parts.push(strip(val)); found = true; break; }
        }
        if (!found) parts.push(cut(pyDumps(item), 120));
      }
      if (parts.length >= limit) break;
    }
    if (!parts.length) return '';
    var joined = parts.slice(0, limit).join('；');
    return prefix ? prefix + joined : joined;
  }

  function summarizeSpatialForm(payload) {
    var lines = [];
    var summary = por(payload.dimension_summary, payload.summary, payload.overall_impression, payload.brief_summary, '');
    if (truthy(summary)) lines.push(cut(pyStr(summary), 400));

    var formal = textItems(payload.formal_findings, 2, '形式发现：');
    if (formal) lines.push(formal);
    var inferences = textItems(payload.supportable_inferences, 2, '支持推断：');
    if (inferences) lines.push(inferences);
    var observations = textItems(payload.objective_observations, 2, '客观观察：');
    if (observations && !lines.length) lines.push(observations);

    var scores = payload.form_indicator_scores;
    if (isDict(scores)) {
      var scoreLabels = [
        ['line_pressure', '线条力度'], ['line_stability', '线条稳定'],
        ['canvas_usage', '空间利用'], ['detail_density', '细节密度']
      ];
      var scoreParts = [];
      scoreLabels.forEach(function (p) {
        var item = scores[p[0]];
        if (isDict(item)) {
          var note = strip(pyStr(por(item.note, '')));
          var score = item.score;
          if (note) scoreParts.push(p[1] + (score === null || score === undefined ? '' : pyStr(score)) + '：' + note);
        }
      });
      if (scoreParts.length) lines.push(scoreParts.slice(0, 4).join('；'));
    }

    var risks = textItems(payload.formal_risk_signals, 2, '形式风险：');
    if (risks) lines.push(risks);
    return lines.join('\n');
  }

  function summarizeAdjudicator(payload) {
    var lines = [];
    var mpr = payload.multi_perspective_review;
    if (isDict(mpr)) {
      var synthesis = mpr.synthesis_summary;
      if (isStr(synthesis) && strip(synthesis)) {
        lines.push(cut(strip(synthesis), 400));
      } else {
        var bits = [];
        [['observer_notes', '客观观察'], ['evidence_notes', '循证审查'],
          ['context_notes', '风格语境'], ['critic_notes', '批判质疑']].forEach(function (p) {
          var val = mpr[p[0]];
          if (isStr(val) && strip(val)) bits.push(p[1] + '：' + cut(strip(val), 100));
        });
        if (bits.length) lines.push(bits.slice(0, 2).join('\n'));
      }
    }

    var step8 = payload.step8_final_assessment;
    if (isDict(step8)) {
      var ov = step8.overall_summary;
      if (isStr(ov) && strip(ov)) {
        if (!lines.length) lines.push(cut(strip(ov), 400));
        else if (lines[0].indexOf(cut(strip(ov), 80)) === -1) lines.unshift(cut(strip(ov), 400));
      } else if (truthy(step8.risk_reasoning)) {
        lines.push(cut(pyStr(step8.risk_reasoning), 400));
      }
      var risk = por(step8.final_risk_level, step8.base_risk_level);
      if (truthy(risk)) lines.push('风险等级：' + pyStr(risk));
      var urgent = por(step8.urgent_flags, []);
      if (truthy(urgent)) lines.push('紧急标记：' + iter(urgent).slice(0, 2).map(pyStr).join('；'));
    }

    if (!lines.length) {
      var fallback = por(payload.final_synthesis, payload.summary, '');
      if (truthy(fallback)) lines.push(cut(pyStr(fallback), 400));
    }
    return lines.join('\n');
  }

  function summarizeStageData(stage, payload) {
    if (!isDict(payload)) return { summary: cut(pyStr(por(payload, '')), 500) };

    if (stage === 'precheck') {
      var mark = function (k) { return boolDetected(payload[k]) ? '✓' : '✗'; };
      var passed = has(payload, 'precheck_passed') ? payload.precheck_passed : true;
      var parts = [
        '审核：' + (truthy(passed) ? '通过' : '未通过'),
        '房屋：' + mark('house_detected') + '（' + (confidenceLevel(payload, 'house') || '—') + '）',
        '树木：' + mark('tree_detected') + '（' + (confidenceLevel(payload, 'tree') || '—') + '）',
        '人物：' + mark('person_detected') + '（' + (confidenceLevel(payload, 'person') || '—') + '）'
      ];
      var style = isDict(payload.style_detection) ? payload.style_detection : {};
      var layout = isDict(payload.global_layout) ? payload.global_layout : {};
      if (truthy(style.style_type)) parts.push('风格：' + pyStr(style.style_type));
      if (truthy(layout.canvas_usage)) parts.push('画布利用：' + pyStr(layout.canvas_usage));
      var flags = por(payload.urgent_visual_flags, []);
      if (truthy(flags)) parts.push('高关注线索：' + iter(flags).slice(0, 3).map(pyStr).join(', '));
      return { summary: por(payload.precheck_summary, parts.join('；')), detail: payload };
    }

    if (stage === 'spatial_form') {
      return { summary: summarizeSpatialForm(payload) || '已完成该维度分析', detail: payload };
    }

    if (stage === 'house' || stage === 'tree' || stage === 'person') {
      var summary = por(payload.dimension_summary, payload.summary, payload.overall_impression, payload.brief_summary, '');
      var positives = por(payload.positive_factors, payload.positives, []);
      var concerns = por(payload.concern_factors, payload.concerns, payload.attention_factors, []);
      var lines = [];
      if (truthy(summary)) lines.push(cut(pyStr(summary), 400));
      if (truthy(positives)) lines.push('积极：' + iter(positives).slice(0, 2).map(pyStr).join('；'));
      if (truthy(concerns)) lines.push('关注：' + iter(concerns).slice(0, 2).map(pyStr).join('；'));
      return { summary: lines.join('\n') || '已完成该维度分析', detail: payload };
    }

    if (stage === 'adjudicator') {
      return { summary: summarizeAdjudicator(payload) || '已完成综合审议', detail: payload };
    }

    if (stage === 'risk') {
      return {
        summary: '风险等级：' + pyStr(has(payload, 'risk_level') ? payload.risk_level : '—') +
          '；需人工复核：' + (truthy(payload.need_human_review) ? '是' : '否'),
        detail: payload
      };
    }

    if (stage === 'report') {
      var text = cut(pyStr(por(payload.preview, payload.text, '')), 300);
      return { summary: text || '报告已生成', detail: payload };
    }

    return { summary: cut(pyDumps(payload), 400), detail: payload };
  }

  // ─────────────────────────────────────────────
  // 主 Pipeline (7 LLM calls)
  // ─────────────────────────────────────────────
  function uuid4() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') return global.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  function localDate() {
    var d = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function localDateTime() {
    var d = new Date();
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return localDate() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  async function runMultiAgentPipeline(ctx, imageBase64, userPrompt, language, onStage) {
    var traceId = uuid4();
    var currentDate = ctx.reportDate || localDate();
    ctx.prompts = await loadPromptPack(ctx.promptBase); // _validate_active_prompt_pack

    // ── Step 0: precheck ──
    var shared = {
      trace_id: traceId,
      language: language || 'zh',
      image_base64: imageBase64,
      user_prompt: userPrompt || ''
    };
    emitStage(onStage, 'precheck', 'running');
    var precheck = await runMultimodalJson(ctx, '01_precheck_system.txt', '01_precheck_user.txt',
      shared, imageBase64, 2, ctx.timeouts.mm);
    try {
      gatePrecheck(precheck);
    } catch (e) {
      if (e instanceof PrecheckRejected) {
        emitStage(onStage, 'precheck', 'failed',
          summarizeStageData('precheck', truthy(e.precheck) ? e.precheck : precheck), e.message);
      }
      throw e;
    }
    emitStage(onStage, 'precheck', 'done', summarizeStageData('precheck', precheck));

    // ── Step 1: 四路并行分析 ──
    var common = { user_prompt: userPrompt || '', element_check: precheck, image_base64: imageBase64 };
    var specs = {
      house: ['02_house_system.txt', '02_house_user.txt'],
      tree: ['03_tree_system.txt', '03_tree_user.txt'],
      person: ['04_person_system.txt', '04_person_user.txt'],
      spatial_form: ['05_spatial_form_system.txt', '05_spatial_form_user.txt']
    };
    var round1Results = {};
    var round1Errors = {};
    var roles = Object.keys(specs);
    roles.forEach(function (role) { emitStage(onStage, role, 'running'); });
    await Promise.all(roles.map(function (role) {
      var vars = Object.assign({ knowledge: ROLE_KNOWLEDGE[role] }, common);
      return runMultimodalJson(ctx, specs[role][0], specs[role][1], vars, imageBase64, 2, ctx.timeouts.mm)
        .then(function (res) {
          round1Results[role] = res;
          emitStage(onStage, role, 'done', summarizeStageData(role, res));
        }, function (e) {
          var msg = cut(String((e && e.message) || e), 200);
          round1Errors[role] = msg;
          emitStage(onStage, role, 'failed', undefined, msg);
        });
    }));
    if (Object.keys(round1Errors).length) {
      throw new Error('多智能体维度节点失败: ' + pyDumps(round1Errors));
    }

    // ── Step 2: adjudicator ──
    emitStage(onStage, 'adjudicator', 'running');
    var adjudicatorResult = await runTextJson(ctx, '06_adjudicator_system.txt', '06_adjudicator_user.txt', {
      element_check: precheck,
      house_analysis: round1Results.house,
      tree_analysis: round1Results.tree,
      person_analysis: round1Results.person,
      spatial_analysis: round1Results.spatial_form
    }, 8000, 300);
    emitStage(onStage, 'adjudicator', 'done', summarizeStageData('adjudicator', adjudicatorResult));

    // ── Step 3: 硬编码 risk 判定 ──
    var riskResult = determineRisk(adjudicatorResult, precheck);
    emitStage(onStage, 'risk', 'done', summarizeStageData('risk', riskResult));

    // ── Step 4: report ──
    emitStage(onStage, 'report', 'running');
    var reportText = await runTextMarkdown(ctx, '07_report_system.txt', '07_report_user.txt', {
      current_date: currentDate,
      element_check: precheck,
      debate_result: adjudicatorResult,
      adjudicator_result: adjudicatorResult,
      risk_result: riskResult
    }, ctx.timeouts.report);
    if (!isReportUsable(reportText)) {
      throw new Error('多智能体最终报告质量不足: 长度=' + plen(strip(reportText || '')));
    }
    emitStage(onStage, 'report', 'done', summarizeStageData('report', { preview: cut(reportText || '', 280) }));

    // ── Step 4.5: viz summary（失败不阻塞主链） ──
    var vizSummary = buildVizSummary(precheck, round1Results, adjudicatorResult, riskResult);
    var replyClean = stripInlineFieldTags(strip(reportText || ''));

    var result = {
      trace_id: traceId,
      reply: replyClean,
      meta: {
        trace_id: traceId,
        risk_level: riskResult.risk_level || '',
        need_human_review: !!riskResult.need_human_review,
        pipeline: 'htp_multi_agent',
        has_structured: truthy(vizSummary)
      },
      stages: {
        precheck: precheck,
        round1: round1Results,
        round1_errors: round1Errors,
        adjudicator: adjudicatorResult,
        risk: riskResult
      }
    };
    if (truthy(vizSummary)) result.structured = vizSummary;
    return result;
  }

  // ─────────────────────────────────────────────
  // Legacy single pass (app.py _run_legacy_htp_single_pass)
  // ─────────────────────────────────────────────
  async function runLegacySinglePass(ctx, imageBase64, prompt) {
    var vis = ctx.config.vision || {};
    var systemText = '请根据这张HTP房树人绘画图片进行心理分析。请先进行形式评估，再分别对房、树、人三个部分进行内容评估，' +
      '最后给出总结、评估提示和预警观察。要求语言专业、严谨、审慎，避免使用绝对化诊断表述，并同时呈现积极因素与需关注因素。';
    var userText = prompt || ('请按以下结构输出：小结、评估提示、HTP测试意见书（含形式评估、内容评估、总结）、预警/观察。' +
      '内容应结合HTP绘画分析框架，既反映现实适应和积极特质，也指出社交、情绪、自我认同、安全感等方面可能存在的压力与冲突。');
    var payload = {
      model: vis.model,
      messages: [
        { role: 'system', content: systemText },
        { role: 'user', content: [
          { type: 'text', text: userText },
          { type: 'image_url', image_url: { url: imageBase64 } }
        ] }
      ],
      max_tokens: 4000,
      temperature: 0.4
    };
    var data;
    try {
      data = await postChat(vis.baseUrl, vis.apiKey, payload, 120);
    } catch (e) {
      var err;
      if (e.kind === 'http') { err = new Error('上游HTTP错误 ' + e.code); err.detail = cut(e.detail, 2000); }
      else if (e.kind === 'network') { err = new Error('上游网络错误'); err.detail = cut(e.message, 500); }
      else if (e.kind === 'timeout') { err = new Error('上游请求超时'); err.detail = cut(e.message, 500); }
      else err = e;
      throw err;
    }
    return strip(pyStr(por(firstMessageContent(data), '')));
  }

  // ─────────────────────────────────────────────
  // Public entry (app.py _run_htp_analysis)
  // ─────────────────────────────────────────────
  async function run(opts) {
    opts = opts || {};
    var imageBase64 = strip(opts.imageBase64 || '');
    var prompt = strip(opts.userPrompt || '');
    var cfg = opts.config || {};
    var t = opts.timeouts || {};
    var ctx = {
      config: { vision: cfg.vision || {}, text: cfg.text || {} },
      promptBase: opts.promptBase === undefined ? 'prompts/' : opts.promptBase,
      prompts: {},
      reportDate: opts.reportDate || '',
      timeouts: {
        mm: clampInt(t.mm, DEFAULT_TIMEOUTS.mm, 20, 180),
        text: clampInt(t.text, DEFAULT_TIMEOUTS.text, 20, 600),
        report: clampInt(t.report, DEFAULT_TIMEOUTS.report, 20, 180)
      }
    };
    if (ctx.promptBase && ctx.promptBase.slice(-1) !== '/') ctx.promptBase += '/';
    var multiAgent = opts.multiAgent === undefined ? true : !!opts.multiAgent;

    // request validation from the Flask routes
    if (!ctx.config.vision.apiKey) throw new Error('未配置 HTP_API_KEY');
    if (!imageBase64) throw new Error('缺少 image_base64');
    if (imageBase64.indexOf('data:image/') !== 0) throw new Error('image_base64 必须是 data:image/... 的 base64 Data URL');

    var pipelineMeta = {};
    var content = '';
    var structured = null;
    var stages = null;
    var pipelineErrorMessage = '';
    if (multiAgent) {
      try {
        var pr = await runMultiAgentPipeline(ctx, imageBase64, prompt, opts.language || 'zh', opts.onStage);
        pipelineMeta = pr.meta || {};
        content = strip(pr.reply || '');
        structured = pr.structured || null;
        stages = pr.stages || null;
        if (!content) pipelineErrorMessage = '多智能体链路未返回可用报告';
      } catch (e) {
        if (e instanceof PrecheckRejected) throw e;
        pipelineErrorMessage = String((e && e.message) || e);
        if (global.console) console.warn('[htp_multi_agent_pipeline] ' + pipelineErrorMessage);
      }
    }

    if (!content) {
      content = await runLegacySinglePass(ctx, imageBase64, prompt);
      pipelineMeta = {
        pipeline: multiAgent ? 'htp_single_agent_fallback' : 'htp_single_agent',
        degraded_to_single_agent: multiAgent,
        degrade_reason: pipelineErrorMessage ? cut(pipelineErrorMessage, 500) : ''
      };
    }
    if (!content) throw new Error('模型未返回内容');

    content = stripInlineFieldTags(content);
    return {
      content: content,
      meta: pipelineMeta,
      structured: structured,
      stages: stages,
      analyzed_at: localDateTime()
    };
  }

  global.HTPPipeline = {
    run: run,
    PrecheckRejected: PrecheckRejected,
    stripInlineFieldTags: stripInlineFieldTags,
    // exposed for testing / reuse
    _internal: {
      parseJsonResponse: parseJsonResponse,
      determineRisk: determineRisk,
      gatePrecheck: gatePrecheck,
      mapToVizSummary: mapToVizSummary,
      summarizeStageData: summarizeStageData,
      isReportUsable: isReportUsable,
      renderPrompt: renderPrompt
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
