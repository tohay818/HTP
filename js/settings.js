/* HTP 静态版：模型 API 设置（仅保存在本机浏览器 localStorage） */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'htp_api_settings_v1';

  // 站点级配置：贡献接收地址（Cloudflare Worker）。留空则隐藏贡献按钮。
  var SITE_CONFIG = global.HTP_SITE_CONFIG || {};

  var DEFAULTS = {
    vision: { baseUrl: 'https://api.openai.com/v1', apiKey: '', model: 'gpt-4o' },
    text: { baseUrl: 'https://api.deepseek.com/v1', apiKey: '', model: 'deepseek-chat' },
    sameKey: false
  };

  function load() {
    var s = JSON.parse(JSON.stringify(DEFAULTS));
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var v = JSON.parse(raw);
        ['vision', 'text'].forEach(function (k) {
          if (v[k]) Object.keys(s[k]).forEach(function (f) { if (typeof v[k][f] === 'string') s[k][f] = v[k][f]; });
        });
        s.sameKey = !!v.sameKey;
      }
    } catch (e) {}
    return s;
  }

  // Anthropic 只在带上这个请求头时允许浏览器直连
  function authHeaders(baseUrl, apiKey) {
    var h = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey };
    if (/anthropic\.com/i.test(String(baseUrl || ''))) {
      h['x-api-key'] = apiKey;
      h['anthropic-version'] = '2023-06-01';
      h['anthropic-dangerous-direct-browser-access'] = 'true';
    }
    return h;
  }

  function save(s) { global.localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); }
  function clear() { global.localStorage.removeItem(STORAGE_KEY); }

  function getRuntimeConfig() {
    var s = load();
    var vision = { baseUrl: s.vision.baseUrl.replace(/\/+$/, ''), apiKey: s.vision.apiKey.trim(), model: s.vision.model.trim() };
    var text = s.sameKey
      ? vision
      : { baseUrl: s.text.baseUrl.replace(/\/+$/, ''), apiKey: s.text.apiKey.trim(), model: s.text.model.trim() };
    return { vision: vision, text: text };
  }

  function isConfigured() {
    var c = getRuntimeConfig();
    return !!(c.vision.apiKey && c.vision.baseUrl && c.vision.model && c.text.apiKey && c.text.baseUrl && c.text.model);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function field(id, label, value, type, placeholder) {
    return '<label class="block text-xs text-slate-600 mb-2">' + label +
      '<input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(value) + '" placeholder="' + esc(placeholder || '') +
      '" autocomplete="off" spellcheck="false" class="mt-1 w-full px-3 py-2 border border-slate-200 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-200"></label>';
  }

  function open(onSaved) {
    var s = load();
    var old = document.getElementById('htpSettingsModal');
    if (old) old.remove();
    var m = document.createElement('div');
    m.id = 'htpSettingsModal';
    m.className = 'fixed inset-0 bg-black bg-opacity-50 z-[90] flex items-center justify-center p-3';
    m.innerHTML =
      '<div class="bg-white rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl p-5">' +
      '<div class="flex justify-between items-center mb-3"><h3 class="text-lg font-semibold text-slate-900">模型 API 设置</h3>' +
      '<button type="button" data-act="close"' + (isConfigured() ? '' : ' style="display:none"') + ' class="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200"><i class="fa fa-times text-slate-600"></i></button></div>' +
      '<p class="text-xs text-slate-500 mb-4 leading-relaxed">本站为纯静态页面，浏览器会用你填写的 Key 直接请求模型服务商。Key 只保存在本机浏览器（localStorage），不会发送给本站。接口需兼容 OpenAI Chat Completions，并允许浏览器跨域（CORS）访问。</p>' +
      '<h4 class="text-sm font-semibold text-slate-800 mb-2">视觉模型（需支持图片输入）</h4>' +
      field('htpSetVBase', 'Base URL', s.vision.baseUrl, 'text', 'https://api.openai.com/v1') +
      field('htpSetVKey', 'API Key', s.vision.apiKey, 'password', 'sk-...') +
      field('htpSetVModel', '模型名', s.vision.model, 'text', 'gpt-4o') +
      '<label class="flex items-center gap-2 text-sm text-slate-700 my-3"><input id="htpSetSame" type="checkbox"' + (s.sameKey ? ' checked' : '') + '>文本模型与视觉模型使用同一配置</label>' +
      '<div id="htpSetTextBox"' + (s.sameKey ? ' class="hidden"' : '') + '>' +
      '<h4 class="text-sm font-semibold text-slate-800 mb-2">文本模型（综合裁决与报告）</h4>' +
      field('htpSetTBase', 'Base URL', s.text.baseUrl, 'text', 'https://api.deepseek.com/v1') +
      field('htpSetTKey', 'API Key', s.text.apiKey, 'password', 'sk-...') +
      field('htpSetTModel', '模型名', s.text.model, 'text', 'deepseek-chat') +
      '</div>' +
      '<p id="htpSetMsg" class="text-xs min-h-[1rem] mb-2"></p>' +
      '<div class="grid grid-cols-3 gap-2">' +
      '<button type="button" data-act="clear" class="py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm">清除</button>' +
      '<button type="button" data-act="test" class="py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm">测试连接</button>' +
      '<button type="button" data-act="save" class="py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm">保存</button>' +
      '</div></div>';
    document.body.appendChild(m);

    function $(id) { return document.getElementById(id); }
    function msg(t, err) { var el = $('htpSetMsg'); el.textContent = t; el.className = 'text-xs min-h-[1rem] mb-2 ' + (err ? 'text-rose-600' : 'text-emerald-600'); }
    function read() {
      return {
        vision: { baseUrl: $('htpSetVBase').value.trim(), apiKey: $('htpSetVKey').value.trim(), model: $('htpSetVModel').value.trim() },
        text: { baseUrl: $('htpSetTBase').value.trim(), apiKey: $('htpSetTKey').value.trim(), model: $('htpSetTModel').value.trim() },
        sameKey: $('htpSetSame').checked
      };
    }
    $('htpSetSame').addEventListener('change', function () { $('htpSetTextBox').classList.toggle('hidden', this.checked); });

    // 只有当前填写的配置测试通过后才能保存；任何改动都需要重新测试
    var passedSig = '';
    function sig() {
      var v = read();
      return JSON.stringify(v.sameKey ? [v.vision, true] : [v.vision, v.text, false]);
    }
    function setSaveEnabled(on) {
      var sb = m.querySelector('[data-act="save"]');
      sb.classList.toggle('opacity-50', !on);
      sb.classList.toggle('cursor-not-allowed', !on);
    }
    setSaveEnabled(false);
    m.addEventListener('input', function () {
      if (passedSig && passedSig !== sig()) { passedSig = ''; setSaveEnabled(false); msg('配置已改动，请重新测试连接', true); }
    });
    m.addEventListener('change', function () {
      if (passedSig && passedSig !== sig()) { passedSig = ''; setSaveEnabled(false); msg('配置已改动，请重新测试连接', true); }
    });

    async function ping(c) {
      var r = await fetch(c.baseUrl.replace(/\/+$/, '') + '/chat/completions', {
        method: 'POST',
        headers: authHeaders(c.baseUrl, c.apiKey),
        body: JSON.stringify({ model: c.model, messages: [{ role: 'user', content: 'ping' }], max_tokens: 1 })
      });
      if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + (await r.text()).slice(0, 160));
    }

    m.addEventListener('click', async function (e) {
      if (e.target === m) { if (isConfigured()) m.remove(); return; }
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'close') { if (isConfigured()) m.remove(); else msg('请先填写并保存 API 配置', true); }
      else if (act === 'clear') { clear(); m.remove(); open(onSaved); }
      else if (act === 'save') {
        if (!passedSig || passedSig !== sig()) { msg('请先点「测试连接」，通过后才能保存', true); return; }
        save(read()); m.remove(); if (onSaved) onSaved();
      }
      else if (act === 'test') {
        var v = read();
        var need = [v.vision.baseUrl, v.vision.apiKey, v.vision.model];
        if (!v.sameKey) need.push(v.text.baseUrl, v.text.apiKey, v.text.model);
        if (need.some(function (x) { return !x; })) { msg('请填写所有 Base URL、API Key 和模型名', true); return; }
        var s0 = sig();
        b.disabled = true;
        msg('测试中…');
        try {
          await ping(v.vision);
          if (!v.sameKey) await ping(v.text);
          if (s0 === sig()) { passedSig = s0; setSaveEnabled(true); msg('连接正常，可以保存'); }
          else msg('测试期间配置有改动，请重新测试', true);
        } catch (err) {
          msg('连接失败：' + (/Failed to fetch|NetworkError|Load failed/i.test(err.message) ? '网络错误或该服务不允许浏览器跨域访问' : err.message), true);
        } finally {
          b.disabled = false;
        }
      }
    });
  }

  global.HTPSettings = {
    load: load, save: save, authHeaders: authHeaders, clear: clear, open: open,
    getRuntimeConfig: getRuntimeConfig, isConfigured: isConfigured,
    contributeEndpoint: function () { return String(SITE_CONFIG.contributeEndpoint || '').trim(); }
  };
})(window);
