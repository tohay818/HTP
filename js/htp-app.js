/**
 * HTP Multi-Agent Workflow — canvas drawing, API analysis, results UI.
 */
(function (global) {
  'use strict';

  function mount(container) {
    if (!container) return;
    container.innerHTML = [
      '<div class="hub-htp-inline-wrap">',
      '  <div class="hub-htp-workspace">',
      '    <div class="hub-htp-main">',
      '      <div class="hub-htp-board-layout flex flex-row gap-3 items-start w-full">',
      '        <aside class="hub-htp-draw-sidebar flex flex-col gap-3 shrink-0 rounded-2xl border border-white/25 bg-white/12 backdrop-blur-md px-3 py-3 shadow-lg">',
      '        <button id="hubHtpBrushTypeBtn" type="button" class="apple-btn py-1.5 px-2.5 text-xs w-full whitespace-nowrap ring-2 ring-sky-300 bg-sky-50 text-sky-700" data-type="pencil" title="点击切换：铅笔 → 马克笔 → 水彩">笔触 · 铅笔 <i class="fa fa-exchange ml-1 opacity-70"></i></button>',
      '        <div class="flex gap-1 w-[7rem] max-w-full">',
      '          <button id="hubHtpToolDraw" type="button" class="apple-btn py-1.5 px-1 text-base flex-1 min-w-0 flex items-center justify-center ring-2 ring-sky-300 bg-sky-50 text-sky-700" title="画笔" aria-label="画笔"><i class="fa fa-pencil"></i></button>',
      '          <button id="hubHtpToolEraser" type="button" class="apple-btn py-1.5 px-1 text-base flex-1 min-w-0 flex items-center justify-center" title="橡皮：沿笔迹擦除（粗细同上）" aria-label="橡皮"><i class="fa fa-eraser"></i></button>',
      '        </div>',
      '        <div class="flex gap-1.5 w-[7rem] max-w-full">',
      '          <button id="hubHtpUndo" type="button" class="apple-btn py-1.5 flex-1 text-xs min-h-[2rem]" title="撤销（Ctrl+Z）"><i class="fa fa-undo"></i></button>',
      '          <button id="hubHtpRedo" type="button" class="apple-btn py-1.5 flex-1 text-xs min-h-[2rem]" title="重做（Ctrl+Y 或 Ctrl+Shift+Z）"><i class="fa fa-repeat"></i></button>',
      '        </div>',
      '        <div class="flex flex-col gap-1 w-[7rem] max-w-full">',
      '          <span class="hub-htp-toolbar-label text-xs font-medium whitespace-nowrap">粗细</span>',
      '          <input type="range" id="hubHtpBrushSize" min="1" max="10" value="2" class="w-full accent-blue-500 min-h-[1.25rem]">',
      '        </div>',
      '        <div class="hub-htp-color-grid flex flex-wrap gap-1.5 w-[7rem] max-w-full justify-start">',
      '          <button type="button" class="hub-color-dot w-6 h-6 rounded-full bg-black border-2 border-white hover:border-gray-300 ring-2 ring-gray-400" data-color="#000000"></button>',
      '          <button type="button" class="hub-color-dot w-6 h-6 rounded-full bg-red-500 border-2 border-white hover:border-gray-300" data-color="#ef4444"></button>',
      '          <button type="button" class="hub-color-dot w-6 h-6 rounded-full bg-blue-500 border-2 border-white hover:border-gray-300" data-color="#3b82f6"></button>',
      '          <button type="button" class="hub-color-dot w-6 h-6 rounded-full bg-green-500 border-2 border-white hover:border-gray-300" data-color="#22c55e"></button>',
      '          <button type="button" class="hub-color-dot w-6 h-6 rounded-full bg-yellow-400 border-2 border-white hover:border-gray-300" data-color="#facc15"></button>',
      '          <button type="button" class="hub-color-dot w-6 h-6 rounded-full bg-purple-500 border-2 border-white hover:border-gray-300" data-color="#a855f7"></button>',
      '          <button type="button" class="hub-color-dot w-6 h-6 rounded-full bg-orange-500 border-2 border-white hover:border-gray-300" data-color="#f97316"></button>',
      '          <button type="button" class="hub-color-dot w-6 h-6 rounded-full bg-gray-700 border-2 border-white hover:border-gray-300" data-color="#374151"></button>',
      '        </div>',
      '      </aside>',
      '      <div class="hub-htp-board-frame flex-1 min-w-0 w-full">',
      '      <div class="hub-htp-board-inner">',
      '        <div class="hub-htp-board-surface relative">',
      '          <canvas id="hubHtpCanvas" class="hub-htp-board-canvas hub-htp-canvas-h touch-none"></canvas>',
      '          <div id="hubHtpAnalyzingOverlay" class="hidden absolute inset-0 z-20 bg-slate-900/45 backdrop-blur-sm flex items-center justify-center p-2 sm:p-3">',
      '            <div class="bg-white rounded-2xl shadow-2xl border border-slate-200 w-[min(98%,56rem)] max-w-[calc(100%-0.5rem)] px-5 py-6 sm:px-8 sm:py-8 hub-htp-analyze-panel">',
      '              <div class="text-center mb-5 sm:mb-6">',
      '                <div class="text-base sm:text-lg font-bold text-slate-800 tracking-tight">AI 多维分析进行中</div>',
      '                <p id="hubHtpAnalyzingProgress" class="mt-2 text-xs sm:text-sm text-slate-600 min-h-[3em] px-2 leading-relaxed"></p>',
      '              </div>',
      '              <div id="hubHtpAnalyzingStepper" class="relative flex justify-between items-start w-full gap-0 pt-1"></div>',
      '            </div>',
      '          </div>',
      '        </div>',
      '      </div>',
      '      </div>',
      '      </div>',
      '      <div class="hub-htp-toolbar-row flex flex-nowrap items-center justify-center gap-2 mb-2 overflow-x-auto pb-0.5">',
      '        <button id="hubHtpClear" type="button" class="apple-btn py-1.5 px-3 text-sm shrink-0"><i class="fa fa-trash mr-1.5"></i> 清除</button>',
      '        <button id="hubHtpPickPhoto" type="button" class="apple-btn apple-btn-primary py-1.5 px-3 text-sm shrink-0"><i class="fa fa-upload mr-1.5"></i> 上传并分析</button>',
      '        <button id="hubHtpSubmit" type="button" class="apple-btn apple-btn-strong font-semibold py-1.5 px-4 text-sm transition-all duration-200 shrink-0"><i class="fa fa-paper-plane mr-1.5"></i> 提交绘画</button>',
      '        <input type="file" id="hubHtpPhotoInput" accept="image/jpeg,image/png,image/webp,image/gif" class="hidden" />',
      '        <button id="hubHtpTipsBtn" type="button" class="w-10 h-10 shrink-0 flex items-center justify-center apple-icon-btn" title="绘画提示"><i class="fa fa-lightbulb-o text-yellow-500 text-lg"></i></button>',
      '      </div>',
      '    </div>',
      '    <aside id="hubHtpThinkingPanel" class="hub-htp-thinking-panel" aria-live="polite">',
      '      <div class="hub-htp-thinking-head"><i class="fa fa-sitemap mr-2"></i>Agent 协作过程</div>',
      '      <div id="hubHtpThinkingList" class="hub-htp-thinking-list hub-htp-scrollbar"></div>',
      '    </aside>',
      '  </div>',
      '</div>',
      '<div id="hubHtpTipsModal" class="fixed inset-0 bg-black bg-opacity-50 z-[60] flex items-center justify-center hidden">',
      '  <div class="bg-white rounded-2xl p-6 max-w-md mx-4">',
      '    <div class="flex justify-between items-center mb-4">',
      '      <h3 class="text-lg font-semibold text-slate-900 flex items-center"><i class="fa fa-lightbulb-o text-yellow-500 mr-2"></i> 绘画提示</h3>',
      '      <button id="hubHtpTipsClose" type="button" class="w-8 h-8 flex items-center justify-center apple-icon-btn transition-colors"><i class="fa fa-times text-gray-600"></i></button>',
      '    </div>',
      '    <ul class="text-slate-600 space-y-3 text-sm">',
      '      <li class="flex items-start"><i class="fa fa-check-circle text-green-500 mr-2 mt-0.5"></i><span>请绘制房子、树和人物</span></li>',
      '      <li class="flex items-start"><i class="fa fa-check-circle text-green-500 mr-2 mt-0.5"></i><span>按照您的第一直觉绘制，不要过于思考</span></li>',
      '      <li class="flex items-start"><i class="fa fa-check-circle text-green-500 mr-2 mt-0.5"></i><span>可以使用不同颜色表达您的情绪</span></li>',
      '      <li class="flex items-start"><i class="fa fa-check-circle text-green-500 mr-2 mt-0.5"></i><span>绘制完成后点击提交按钮进行分析</span></li>',
      '    </ul>',
      '  </div>',
      '</div>'
    ].join('');

    var drawingCanvas = document.getElementById('hubHtpCanvas');
    var ctx = drawingCanvas && drawingCanvas.getContext('2d');
    if (!drawingCanvas || !ctx) return;

    var analyzingOverlay = document.getElementById('hubHtpAnalyzingOverlay');
    var analyzingProgressText = document.getElementById('hubHtpAnalyzingProgress');
    var analyzingStepperHost = document.getElementById('hubHtpAnalyzingStepper');
    var thinkingList = document.getElementById('hubHtpThinkingList');
    var htpBrushColor = '#000000';
    var isDrawing = false;
    var isAnalyzing = false;
    var brushType = 'pencil';
    var toolMode = 'draw';
    var HISTORY_CAP = 36;
    var analyzeStepperForceComplete = false;
    var lastAnalysisBundle = null;
    var lastX = 0;
    var lastY = 0;
    var drawingHistory = [];
    var historyIndex = -1;
    var PIPELINE_TRACKED_STAGES = [
      'precheck',
      'spatial_form',
      'house',
      'tree',
      'person',
      'adjudicator',
      'risk',
      'report'
    ];

    var PARALLEL_ANALYSIS_STAGES = ['spatial_form', 'house', 'tree', 'person'];

    var thinkingSteps = {};

    function resetThinkingPanel() {
      thinkingSteps = {};
      renderThinkingEmptyState();
    }

    function renderThinkingEmptyState() {
      if (!thinkingList) return;
      thinkingList.innerHTML =
        '<div class="hub-htp-thinking-empty">' +
        '<i class="fa fa-info-circle mb-2 opacity-60"></i>' +
        '<p>提交绘画后，各 Agent 的分析过程将显示于此</p>' +
        '</div>';
    }

    function thinkingStatusIcon(status) {
      if (status === 'done') return '<i class="fa fa-check-circle text-emerald-500"></i>';
      if (status === 'failed') return '<i class="fa fa-times-circle text-rose-500"></i>';
      if (status === 'running') return '<i class="fa fa-spinner fa-spin text-sky-500"></i>';
      return '<i class="fa fa-circle-o text-slate-300"></i>';
    }

    function upsertThinkingStep(evt) {
      if (!thinkingList || !evt) return;
      var stage = evt.stage || 'unknown';
      var status = evt.status || 'running';
      var label = evt.label || stage;
      var summary = '';
      if (evt.data && evt.data.summary) summary = String(evt.data.summary);
      if (evt.error) summary = String(evt.error);
      thinkingSteps[stage] = { stage: stage, status: status, label: label, summary: summary };

      var order = ['precheck', 'spatial_form', 'house', 'tree', 'person', 'adjudicator', 'risk', 'report'];
      var items = order.filter(function (k) { return thinkingSteps[k]; });
      if (!items.length) {
        renderThinkingEmptyState();
        return;
      }
      thinkingList.innerHTML = items
        .map(function (k) {
          var it = thinkingSteps[k];
          return (
            '<div class="hub-htp-thinking-item hub-htp-thinking-item--' + _escHtml(it.status) + '">' +
            '<div class="hub-htp-thinking-item-head">' +
            thinkingStatusIcon(it.status) +
            '<span class="hub-htp-thinking-item-title">' + _escHtml(it.label) + '</span>' +
            '</div>' +
            (it.summary
              ? '<div class="hub-htp-thinking-item-body">' + _escHtml(it.summary).replace(/\n/g, '<br>') + '</div>'
              : (it.status === 'running'
                ? '<div class="hub-htp-thinking-item-body hub-htp-thinking-item-body--pending">分析中，等待模型返回…</div>'
                : '')) +
            '</div>'
          );
        })
        .join('');
      thinkingList.scrollTop = thinkingList.scrollHeight;
      updateAnalyzeProgressFromStage(evt);
      syncAnalyzingStepper();
    }

    function updateAnalyzeProgressFromStage(evt) {
      if (!analyzingProgressText || !evt) return;
      var label = evt.label || STAGE_LABELS[evt.stage] || evt.stage;
      var status = evt.status || 'running';
      var summary = '';
      if (evt.data && evt.data.summary) summary = String(evt.data.summary);
      if (evt.error) summary = String(evt.error);
      if (status === 'running') {
        analyzingProgressText.textContent = label + '：分析中…';
      } else if (status === 'done' && summary) {
        analyzingProgressText.textContent = label + '：' + summary.slice(0, 120);
      } else if (status === 'failed') {
        analyzingProgressText.textContent = label + '：' + (summary || '失败').slice(0, 120);
      } else {
        analyzingProgressText.textContent = label + '：完成';
      }
    }

    function handleStreamStageEvent(evt) {
      if (!evt || evt.type !== 'stage') return;
      upsertThinkingStep(evt);
    }

    var STAGE_LABELS = {
      precheck: '前置检查 Agent',
      spatial_form: '空间布局 Agent',
      house: '房屋分析 Agent',
      tree: '树木分析 Agent',
      person: '人物分析 Agent',
      adjudicator: '综合裁决 Agent',
      risk: '风险规则引擎',
      report: '报告生成 Agent'
    };

    function showAnalysisFailure(err) {
      var msg = (err && err.message) ? String(err.message) : String(err || '分析失败');
      var stage = 'precheck';
      var label = STAGE_LABELS.precheck;

      if (err && err.errorType === 'precheck_rejected') {
        stage = 'precheck';
        label = STAGE_LABELS.precheck;
      } else {
        var order = ['report', 'adjudicator', 'risk', 'person', 'tree', 'house', 'spatial_form', 'precheck'];
        for (var i = 0; i < order.length; i++) {
          var k = order[i];
          var st = thinkingSteps[k];
          if (st && st.status === 'failed' && st.summary) {
            stage = k;
            label = st.label;
            msg = st.summary;
            break;
          }
          if (st && st.status === 'running') {
            stage = k;
            label = st.label;
            break;
          }
        }
      }

      var existing = thinkingSteps[stage];
      if (!(existing && existing.status === 'failed' && existing.summary)) {
        upsertThinkingStep({ stage: stage, status: 'failed', label: label, error: msg });
      }

      if (analyzingProgressText) {
        analyzingProgressText.textContent = '分析已终止：' + msg.slice(0, 160);
      }
      syncAnalyzingStepper();
    }

    function pipeNodeShell() {
      var node = document.createElement('div');
      node.className =
        'hub-htp-pipe-node relative w-10 h-10 sm:w-[3.25rem] sm:h-[3.25rem] rounded-full flex items-center justify-center border-[3px] transition-all duration-500 ease-out';
      var ic = document.createElement('i');
      ic.className = 'fa pipe-ico text-[15px] sm:text-[17px]';
      var ld = document.createElement('i');
      ld.className = 'fa fa-spinner fa-spin pipe-loading hidden absolute text-[16px] sm:text-[18px] text-blue-600';
      var ck = document.createElement('i');
      ck.className = 'fa fa-check pipe-check hidden absolute text-[16px] sm:text-[18px] text-white drop-shadow-sm';
      node.appendChild(ic);
      node.appendChild(ld);
      node.appendChild(ck);
      return { node: node, ic: ic, ld: ld, ck: ck };
    }

    function initAnalyzingStepper() {
      var host = analyzingStepperHost;
      if (!host || host.getAttribute('data-built-v6') === '1') return;
      host.setAttribute('data-built-v6', '1');
      host.innerHTML = '';
      host.classList.add('relative', 'flex', 'flex-row', 'items-start', 'justify-between', 'gap-1', 'sm:gap-2');

      var track = document.createElement('div');
      track.className =
        'hub-htp-pipe-track absolute left-[4%] right-[4%] top-[19px] sm:top-[24px] h-[5px] rounded-full bg-slate-200/95 overflow-hidden z-0 pointer-events-none';
      track.setAttribute('aria-hidden', 'true');
      var fill = document.createElement('div');
      fill.id = 'hubHtpPipeLineFill';
      fill.className =
        'h-full rounded-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-500 transition-[width] duration-700 ease-out';
      fill.style.width = '0%';
      track.appendChild(fill);
      host.appendChild(track);

      function segColumn(label, iconClass, stageKey) {
        var col = document.createElement('div');
        col.className =
          'hub-htp-pipe-seg flex flex-col items-center min-w-0 flex-[0.85] sm:flex-[0.75] relative z-[1]';
        col.setAttribute('data-stage', stageKey);
        var sh = pipeNodeShell();
        sh.ic.classList.add(iconClass);
        var lb = document.createElement('span');
        lb.className =
          'pipe-lbl mt-2 text-[10px] sm:text-[12px] text-center leading-snug px-0.5 font-semibold transition-colors duration-300';
        lb.textContent = label;
        col.appendChild(sh.node);
        col.appendChild(lb);
        col._pipe = sh;
        return col;
      }

      host.appendChild(segColumn('前置检查', 'fa-picture-o', 'precheck'));

      var parallel = document.createElement('div');
      parallel.className =
        'hub-htp-pipe-parallel flex flex-col items-center flex-[1.35] sm:flex-[1.45] min-w-0 relative z-[1] px-0.5';
      var parTitle = document.createElement('div');
      parTitle.className =
        'hub-htp-pipe-parallel-title text-[9px] sm:text-[10px] font-semibold text-slate-500 mb-1.5 text-center leading-tight';
      parTitle.textContent = '并行分析';
      var parInner = document.createElement('div');
      parInner.className =
        'hub-htp-pipe-parallel-inner hub-htp-pipe-parallel-grid w-full max-w-[13rem] sm:max-w-[15rem]';
      var trip = [
        { label: '空间布局', icon: 'fa-th-large', stage: 'spatial_form' },
        { label: '房屋', icon: 'fa-home', stage: 'house' },
        { label: '树木', icon: 'fa-tree', stage: 'tree' },
        { label: '人物', icon: 'fa-user', stage: 'person' }
      ];
      trip.forEach(function (t) {
        var pc = document.createElement('div');
        pc.className = 'hub-htp-pipe-trip hub-htp-pipe-trip-grid flex flex-col items-center gap-1 w-full shrink-0';
        pc.setAttribute('data-stage', t.stage);
        var sh = pipeNodeShell();
        sh.ic.classList.add(t.icon);
        sh.node.classList.remove('w-10', 'h-10', 'sm:w-[3.25rem]', 'sm:h-[3.25rem]');
        sh.node.classList.add('w-9', 'h-9', 'sm:w-10', 'sm:h-10', 'flex-shrink-0');
        var plb = document.createElement('span');
        plb.className =
          'pipe-lbl text-[9px] sm:text-[10px] leading-snug font-semibold transition-colors duration-300 text-center w-full min-w-0';
        plb.textContent = t.label;
        pc.appendChild(sh.node);
        pc.appendChild(plb);
        pc._pipe = sh;
        parInner.appendChild(pc);
      });
      parallel.appendChild(parTitle);
      parallel.appendChild(parInner);
      host.appendChild(parallel);

      host.appendChild(segColumn('综合裁决', 'fa-comments', 'adjudicator'));
      host.appendChild(segColumn('生成报告', 'fa-file-text-o', 'report'));
    }

    function getStageVisualState(stageKey) {
      if (analyzeStepperForceComplete) return 'done';
      if (stageKey === 'adjudicator') {
        var risk = thinkingSteps.risk;
        if (risk && risk.status === 'done') return 'done';
        var adj = thinkingSteps.adjudicator;
        if (adj && adj.status === 'failed') return 'failed';
        if (adj && (adj.status === 'running' || adj.status === 'done')) return 'active';
        return 'pending';
      }
      var step = thinkingSteps[stageKey];
      if (!step) return 'pending';
      if (step.status === 'done') return 'done';
      if (step.status === 'failed') return 'failed';
      if (step.status === 'running') return 'active';
      return 'pending';
    }

    function computeProgressRatio() {
      if (analyzeStepperForceComplete) return 1;
      var score = 0;
      PIPELINE_TRACKED_STAGES.forEach(function (k) {
        var step = thinkingSteps[k];
        if (!step) return;
        if (step.status === 'done' || step.status === 'failed') score += 1;
        else if (step.status === 'running') score += 0.35;
      });
      return Math.min(1, score / PIPELINE_TRACKED_STAGES.length);
    }

    function parallelGroupVisualState() {
      var states = PARALLEL_ANALYSIS_STAGES.map(getStageVisualState);
      if (states.indexOf('failed') >= 0) return 'failed';
      if (states.every(function (s) { return s === 'done'; })) return 'done';
      if (states.indexOf('active') >= 0) return 'active';
      if (states.some(function (s) { return s === 'done'; })) return 'active';
      return 'pending';
    }

    function applyPipeNodeState(sh, state) {
      var node = sh.node;
      var ic = sh.ic;
      var ld = sh.ld;
      var ck = sh.ck;
      var lb = node.nextElementSibling || node.parentElement.querySelector('.pipe-lbl');
      ic.classList.remove('hidden');
      ld.classList.add('hidden');
      ld.classList.remove('fa-times-circle', 'text-rose-500');
      ld.classList.add('fa-spinner', 'fa-spin', 'text-blue-600');
      ck.classList.add('hidden');
      node.classList.remove(
        'border-slate-200',
        'bg-slate-50',
        'border-blue-500',
        'bg-blue-50',
        'border-rose-500',
        'bg-rose-50',
        'ring-4',
        'ring-blue-100',
        'ring-rose-100',
        'shadow-lg',
        'shadow-blue-500/15',
        'shadow-rose-500/15',
        'scale-105',
        'hub-htp-pipe-pulse',
        'border-emerald-500',
        'bg-emerald-500',
        'shadow-md',
        'shadow-emerald-500/30'
      );
      ic.classList.remove('text-slate-400');
      if (lb) {
        lb.classList.remove('text-slate-400', 'text-blue-600', 'text-emerald-600', 'text-rose-600');
      }
      if (state === 'done') {
        ic.classList.add('hidden');
        ck.classList.remove('hidden');
        node.classList.add('border-emerald-500', 'bg-emerald-500', 'shadow-md', 'shadow-emerald-500/30');
        if (lb) lb.classList.add('text-emerald-600');
      } else if (state === 'failed') {
        ic.classList.add('hidden');
        ld.classList.remove('hidden');
        ld.classList.remove('fa-spinner', 'fa-spin', 'text-blue-600');
        ld.classList.add('fa-times-circle', 'text-rose-500');
        node.classList.add(
          'border-rose-500',
          'bg-rose-50',
          'ring-4',
          'ring-rose-100',
          'shadow-lg',
          'shadow-rose-500/15',
          'scale-105'
        );
        if (lb) lb.classList.add('text-rose-600');
      } else if (state === 'active') {
        ic.classList.add('hidden');
        ld.classList.remove('hidden');
        node.classList.add(
          'border-blue-500',
          'bg-blue-50',
          'ring-4',
          'ring-blue-100',
          'shadow-lg',
          'shadow-blue-500/15',
          'scale-105',
          'hub-htp-pipe-pulse'
        );
        if (lb) lb.classList.add('text-blue-600');
      } else {
        node.classList.add('border-slate-200', 'bg-slate-50');
        ic.classList.add('text-slate-400');
        if (lb) lb.classList.add('text-slate-400');
      }
    }

    function syncAnalyzingStepper() {
      initAnalyzingStepper();
      var host = analyzingStepperHost;
      if (!host) return;
      var segs = host.querySelectorAll('.hub-htp-pipe-seg');
      var parallel = host.querySelector('.hub-htp-pipe-parallel');
      var fill = document.getElementById('hubHtpPipeLineFill');

      segs.forEach(function (col) {
        var stageKey = col.getAttribute('data-stage');
        if (!col._pipe || !stageKey) return;
        applyPipeNodeState(col._pipe, getStageVisualState(stageKey));
      });

      if (parallel) {
        parallel.querySelectorAll('.hub-htp-pipe-trip').forEach(function (pc) {
          var stageKey = pc.getAttribute('data-stage');
          if (!pc._pipe || !stageKey) return;
          applyPipeNodeState(pc._pipe, getStageVisualState(stageKey));
        });
        var parTitle = parallel.querySelector('.hub-htp-pipe-parallel-title');
        if (parTitle) {
          var groupState = parallelGroupVisualState();
          parTitle.classList.remove('text-slate-500', 'text-blue-600', 'text-emerald-700', 'text-rose-600');
          if (groupState === 'done') parTitle.classList.add('text-emerald-700');
          else if (groupState === 'active') parTitle.classList.add('text-blue-600');
          else if (groupState === 'failed') parTitle.classList.add('text-rose-600');
          else parTitle.classList.add('text-slate-500');
        }
      }

      if (fill) {
        fill.style.width = Math.round(computeProgressRatio() * 100) + '%';
      }
    }

    function setAnalyzeProgressText(text) {
      if (analyzingProgressText) analyzingProgressText.textContent = text || '';
      syncAnalyzingStepper();
    }

    function resetAnalyzeStepper() {
      analyzeStepperForceComplete = false;
      if (analyzingProgressText) {
        analyzingProgressText.textContent = '正在上传画作并启动多 Agent 分析…';
      }
      syncAnalyzingStepper();
    }

    function stopAnalyzeStepper() {
      analyzeStepperForceComplete = false;
    }

    function setAnalyzingUi(on) {
      isAnalyzing = !!on;
      if (isAnalyzing) {
        resetThinkingPanel();
      }
      if (isAnalyzing) isDrawing = false;
      if (analyzingOverlay) analyzingOverlay.classList.toggle('hidden', !isAnalyzing);
      drawingCanvas.style.pointerEvents = isAnalyzing ? 'none' : 'auto';
      var controlIds = ['hubHtpClear', 'hubHtpPickPhoto', 'hubHtpSubmit', 'hubHtpBrushSize', 'hubHtpBrushTypeBtn', 'hubHtpTipsBtn'];
      controlIds.forEach(function (id) {
        var el = document.getElementById(id);
        if (!el) return;
        el.disabled = isAnalyzing;
        el.classList.toggle('opacity-60', isAnalyzing);
      });
      container.querySelectorAll('.hub-color-dot').forEach(function (btn) {
        btn.disabled = isAnalyzing;
        btn.classList.toggle('opacity-60', isAnalyzing);
        btn.classList.toggle('cursor-not-allowed', isAnalyzing);
      });
      if (isAnalyzing) resetAnalyzeStepper();
      else stopAnalyzeStepper();
    }

    function scheduleResizeCanvas() {
      requestAnimationFrame(function () {
        resizeCanvas();
      });
    }

    function resizeCanvas() {
      var surf = drawingCanvas.parentElement;
      var newW = Math.max(0, Math.floor(surf.clientWidth));
      var newH = Math.max(0, Math.floor(surf.clientHeight));
      if (newW < 2 || newH < 2) return;
      var prevW = drawingCanvas.width;
      var prevH = drawingCanvas.height;
      var snap = null;
      if (prevW > 0 && prevH > 0) {
        snap = document.createElement('canvas');
        snap.width = prevW;
        snap.height = prevH;
        snap.getContext('2d').drawImage(drawingCanvas, 0, 0);
      }
      drawingCanvas.width = newW;
      drawingCanvas.height = newH;
      applyBrushBase();
      if (snap) {
        ctx.clearRect(0, 0, newW, newH);
        ctx.drawImage(snap, 0, 0, newW, newH);
      }
      resetHistoryToCurrent();
    }

    function syncUndoRedoButtons() {
      var u = document.getElementById('hubHtpUndo');
      var r = document.getElementById('hubHtpRedo');
      if (u) {
        u.disabled = historyIndex <= 0;
        u.classList.toggle('opacity-40', historyIndex <= 0);
        u.classList.toggle('pointer-events-none', historyIndex <= 0);
      }
      if (r) {
        var noRedo = historyIndex >= drawingHistory.length - 1;
        r.disabled = noRedo;
        r.classList.toggle('opacity-40', noRedo);
        r.classList.toggle('pointer-events-none', noRedo);
      }
    }

    function syncToolModeButtons() {
      var d = document.getElementById('hubHtpToolDraw');
      var er = document.getElementById('hubHtpToolEraser');
      var brushBtn = document.getElementById('hubHtpBrushTypeBtn');
      if (d) {
        d.classList.toggle('ring-2', toolMode === 'draw');
        d.classList.toggle('ring-sky-300', toolMode === 'draw');
        d.classList.toggle('bg-sky-50', toolMode === 'draw');
        d.classList.toggle('text-sky-700', toolMode === 'draw');
      }
      if (er) {
        er.classList.toggle('ring-2', toolMode === 'eraser');
        er.classList.toggle('ring-amber-300', toolMode === 'eraser');
        er.classList.toggle('bg-amber-50', toolMode === 'eraser');
        er.classList.toggle('text-amber-800', toolMode === 'eraser');
      }
      var grid = container.querySelector('.hub-htp-color-grid');
      if (grid) grid.classList.toggle('opacity-50', toolMode === 'eraser');
      if (brushBtn) brushBtn.classList.toggle('opacity-50', toolMode === 'eraser');
    }

    function resetHistoryToCurrent() {
      try {
        var w = drawingCanvas.width;
        var h = drawingCanvas.height;
        if (w < 1 || h < 1) return;
        var imageData = ctx.getImageData(0, 0, w, h);
        drawingHistory = [imageData];
        historyIndex = 0;
        syncUndoRedoButtons();
      } catch (e) {}
    }

    function commitStrokeHistory() {
      try {
        var imageData = ctx.getImageData(0, 0, drawingCanvas.width, drawingCanvas.height);
        drawingHistory = drawingHistory.slice(0, historyIndex + 1);
        drawingHistory.push(imageData);
        historyIndex++;
        while (drawingHistory.length > HISTORY_CAP) {
          drawingHistory.shift();
          historyIndex--;
        }
        syncUndoRedoButtons();
      } catch (e) {}
    }

    function undoHtp() {
      if (isAnalyzing || historyIndex <= 0) return;
      historyIndex--;
      try {
        ctx.putImageData(drawingHistory[historyIndex], 0, 0);
      } catch (e) {}
      syncUndoRedoButtons();
    }

    function redoHtp() {
      if (isAnalyzing || historyIndex >= drawingHistory.length - 1) return;
      historyIndex++;
      try {
        ctx.putImageData(drawingHistory[historyIndex], 0, 0);
      } catch (e) {}
      syncUndoRedoButtons();
    }

    var brushSizeInput = document.getElementById('hubHtpBrushSize');
    if (brushSizeInput) brushSizeInput.addEventListener('input', function () {
      applyBrushBase();
    });

    var tipsBtn = document.getElementById('hubHtpTipsBtn');
    var tipsModal = document.getElementById('hubHtpTipsModal');
    var tipsClose = document.getElementById('hubHtpTipsClose');

    if (tipsBtn && tipsModal) tipsBtn.addEventListener('click', function () {
      tipsModal.classList.remove('hidden');
    });
    if (tipsClose && tipsModal) tipsClose.addEventListener('click', function () {
      tipsModal.classList.add('hidden');
    });
    if (tipsModal) tipsModal.addEventListener('click', function (e) {
      if (e.target === tipsModal) tipsModal.classList.add('hidden');
    });

    async function analyzeProvidedDataUrl(dataUrl) {
      if (isAnalyzing) return;
      setAnalyzingUi(true);
      try {
        if (typeof dataUrl !== 'string' || dataUrl.indexOf('data:image/') !== 0) {
          throw new Error('请选择有效的图片文件');
        }
        await drawDataUrlToCanvas(dataUrl);
        var analysisResult = await callAIAnalysisAPI(dataUrl);
        analyzeStepperForceComplete = true;
        setAnalyzeProgressText('分析完成，正在展示报告…');
        analysisResult.image_base64 = dataUrl;
        analysisResult.thinking_steps = thinkingSteps;
        analysisResult.analyzed_at = analysisResult.analyzed_at ||
          new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().replace('T', ' ').slice(0, 19);
        lastAnalysisBundle = analysisResult;
        showRealAnalysisResult(analysisResult);
      } catch (err) {
        console.error(err);
        clearCanvas(true);
        showAnalysisFailure(err);
      } finally {
        setAnalyzingUi(false);
      }
    }

    function getBrushSize() {
      var sizeEl = document.getElementById('hubHtpBrushSize');
      return Math.max(1, Number(sizeEl && sizeEl.value) || 2);
    }

    function applyBrushBase() {
      var baseSize = getBrushSize();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (toolMode === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
        ctx.fillStyle = 'rgba(0,0,0,1)';
        ctx.globalAlpha = 1;
        ctx.lineWidth = Math.max(2, baseSize * 2);
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';
        return;
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = htpBrushColor;
      ctx.fillStyle = htpBrushColor;
      ctx.shadowBlur = 0;
      ctx.shadowColor = 'transparent';
      if (brushType === 'pencil') {
        ctx.globalAlpha = 0.65;
        ctx.lineWidth = Math.max(1, baseSize * 0.75);
      } else if (brushType === 'marker') {
        ctx.globalAlpha = 0.82;
        ctx.lineWidth = Math.max(1.5, baseSize * 1.45);
        ctx.shadowColor = htpBrushColor;
        ctx.shadowBlur = 0.4 * baseSize;
      } else if (brushType === 'watercolor') {
        ctx.globalAlpha = 0.2;
        ctx.lineWidth = Math.max(2, baseSize * 2.1);
        ctx.shadowColor = htpBrushColor;
        ctx.shadowBlur = 2 + baseSize * 0.8;
      }
    }

    function strokeSegment(x1, y1, x2, y2) {
      var baseSize = getBrushSize();
      if (toolMode === 'eraser') {
        ctx.save();
        applyBrushBase();
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
        return;
      }
      if (brushType === 'pencil') {
        ctx.save();
        applyBrushBase();
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        var jitter = Math.max(0.18, baseSize * 0.12);
        ctx.globalAlpha = 0.32;
        ctx.beginPath();
        ctx.moveTo(x1 + (Math.random() - 0.5) * jitter, y1 + (Math.random() - 0.5) * jitter);
        ctx.lineTo(x2 + (Math.random() - 0.5) * jitter, y2 + (Math.random() - 0.5) * jitter);
        ctx.stroke();
        ctx.restore();
        return;
      }
      if (brushType === 'watercolor') {
        ctx.save();
        applyBrushBase();
        var dx = x2 - x1;
        var dy = y2 - y1;
        var dist = Math.hypot(dx, dy);
        var steps = Math.max(1, Math.ceil(dist / Math.max(2, baseSize * 0.8)));
        for (var i = 0; i <= steps; i++) {
          var t = i / steps;
          var px = x1 + dx * t + (Math.random() - 0.5) * baseSize * 0.22;
          var py = y1 + dy * t + (Math.random() - 0.5) * baseSize * 0.22;
          var radius = Math.max(0.8, baseSize * (0.6 + Math.random() * 0.9));
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        return;
      }
      ctx.save();
      applyBrushBase();
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }

    function startDrawing(e) {
      if (isAnalyzing) return;
      isDrawing = true;
      var rect = drawingCanvas.getBoundingClientRect();
      var scaleX = drawingCanvas.width / rect.width;
      var scaleY = drawingCanvas.height / rect.height;
      var clientX = e.type.indexOf('touch') >= 0 ? e.touches[0].clientX : e.clientX;
      var clientY = e.type.indexOf('touch') >= 0 ? e.touches[0].clientY : e.clientY;
      lastX = (clientX - rect.left) * scaleX;
      lastY = (clientY - rect.top) * scaleY;
      strokeSegment(lastX, lastY, lastX + 0.01, lastY + 0.01);
    }

    function draw(e) {
      if (isAnalyzing || !isDrawing) return;
      e.preventDefault();
      var rect = drawingCanvas.getBoundingClientRect();
      var scaleX = drawingCanvas.width / rect.width;
      var scaleY = drawingCanvas.height / rect.height;
      var clientX = e.type.indexOf('touch') >= 0 ? e.touches[0].clientX : e.clientX;
      var clientY = e.type.indexOf('touch') >= 0 ? e.touches[0].clientY : e.clientY;
      var x = (clientX - rect.left) * scaleX;
      var y = (clientY - rect.top) * scaleY;
      strokeSegment(lastX, lastY, x, y);
      lastX = x;
      lastY = y;
    }

    function stopDrawing() {
      if (!isDrawing) return;
      isDrawing = false;
      commitStrokeHistory();
    }

    function clearCanvas(force) {
      if (isAnalyzing && !force) return;
      ctx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
      if (force) {
        resetHistoryToCurrent();
      } else {
        commitStrokeHistory();
      }
    }

    function imageFileToAnalysisDataUrl(file) {
      return new Promise(function (resolve, reject) {
        if (!file || !/^image\//.test(file.type || '')) {
          reject(new Error('请选择有效的图片文件'));
          return;
        }
        var img = new Image();
        var objectUrl = URL.createObjectURL(file);
        img.onload = function () {
          URL.revokeObjectURL(objectUrl);
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          if (!w || !h) {
            reject(new Error('图片尺寸异常'));
            return;
          }
          var maxSide = 1600;
          var scale = Math.min(1, maxSide / Math.max(w, h));
          var cnv = document.createElement('canvas');
          cnv.width = Math.max(1, Math.round(w * scale));
          cnv.height = Math.max(1, Math.round(h * scale));
          var c = cnv.getContext('2d');
          c.fillStyle = '#ffffff';
          c.fillRect(0, 0, cnv.width, cnv.height);
          c.drawImage(img, 0, 0, cnv.width, cnv.height);
          resolve(cnv.toDataURL('image/jpeg', 0.88));
        };
        img.onerror = function () {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('读取图片失败'));
        };
        img.src = objectUrl;
      });
    }

    function canvasToAnalysisDataUrl() {
      var exportCanvas = document.createElement('canvas');
      exportCanvas.width = drawingCanvas.width;
      exportCanvas.height = drawingCanvas.height;
      var exportCtx = exportCanvas.getContext('2d');
      exportCtx.fillStyle = '#ffffff';
      exportCtx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
      exportCtx.drawImage(drawingCanvas, 0, 0);
      return exportCanvas.toDataURL('image/png');
    }

    function drawDataUrlToCanvas(dataUrl) {
      return new Promise(function (resolve, reject) {
        if (!dataUrl || typeof dataUrl !== 'string' || dataUrl.indexOf('data:image/') !== 0) {
          reject(new Error('图片数据无效'));
          return;
        }
        var img = new Image();
        img.onload = function () {
          var cw = drawingCanvas.width;
          var ch = drawingCanvas.height;
          var iw = img.naturalWidth || img.width;
          var ih = img.naturalHeight || img.height;
          if (!cw || !ch || !iw || !ih) {
            reject(new Error('图片尺寸异常'));
            return;
          }
          var scale = Math.min(cw / iw, ch / ih);
          var dw = Math.max(1, Math.round(iw * scale));
          var dh = Math.max(1, Math.round(ih * scale));
          var dx = Math.round((cw - dw) / 2);
          var dy = Math.round((ch - dh) / 2);
          ctx.clearRect(0, 0, cw, ch);
          ctx.drawImage(img, dx, dy, dw, dh);
          commitStrokeHistory();
          resolve();
        };
        img.onerror = function () {
          reject(new Error('图片加载失败'));
        };
        img.src = dataUrl;
      });
    }

    async function onPhotoFileSelected(e) {
      var file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        var dataUrl = await imageFileToAnalysisDataUrl(file);
        await analyzeProvidedDataUrl(dataUrl);
      } catch (err) {
        clearCanvas(true);
        showAnalysisFailure(err);
      }
    }

    async function submitDrawing() {
      if (isAnalyzing) return;
      var imageData = ctx.getImageData(0, 0, drawingCanvas.width, drawingCanvas.height);
      var data = imageData.data;
      var hasDrawing = false;
      for (var i = 0; i < data.length; i += 4) {
        if (data[i + 3] > 32) {
          hasDrawing = true;
          break;
        }
      }
      if (!hasDrawing) {
        alert('请先绘制房子、树和人');
        return;
      }
      var base64Data = canvasToAnalysisDataUrl();
      await analyzeProvidedDataUrl(base64Data);
    }

    async function callAIAnalysisAPI(imageBase64) {
      var payload = {
        image_base64: imageBase64,
        prompt: '请按以下结构输出：小结、评估提示、HTP测试意见书（含形式评估、内容评估、总结）、预警/观察。内容应结合HTP绘画分析框架，既反映现实适应和积极特质，也指出社交、情绪、自我认同、安全感等方面可能存在的压力与冲突。'
      };

      if (!global.HTPSettings || !global.HTPSettings.isConfigured()) {
        if (global.HTPSettings) global.HTPSettings.open();
        throw new Error('请先在「API 设置」中填写模型 Base URL、API Key 和模型名');
      }
      var finalData;
      try {
        var analysis = await global.HTPPipeline.run({
          imageBase64: imageBase64,
          userPrompt: payload.prompt,
          language: 'zh',
          config: global.HTPSettings.getRuntimeConfig(),
          onStage: function (evt) {
            var e = { type: 'stage' };
            for (var k in evt) e[k] = evt[k];
            handleStreamStageEvent(e);
          }
        });
        finalData = { success: true, reply: analysis.content, meta: analysis.meta, structured: analysis.structured, stages: analysis.stages };
      } catch (pipeErr) {
        var wrapped = new Error((pipeErr && pipeErr.message) || '分析失败');
        if (pipeErr && (pipeErr.name === 'HtpPrecheckRejected' || pipeErr instanceof global.HTPPipeline.PrecheckRejected)) {
          wrapped.errorType = 'precheck_rejected';
          wrapped.precheck = pipeErr.precheck || null;
        } else if (/Failed to fetch|NetworkError|Load failed/i.test(wrapped.message)) {
          wrapped.message = '无法连接模型服务：请检查网络、Base URL，或该服务商是否允许浏览器跨域（CORS）访问';
        }
        throw wrapped;
      }
      var rawReply = String(finalData.reply || '');
      var reply = rawReply
        .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
        .replace(/\\"/g, '"').replace(/\\n/g, '\n')
        .replace(/^"|"$/g, '').trim();
      var structured = (finalData.structured && typeof finalData.structured === 'object') ? finalData.structured : null;
      return {
        reply: reply,
        structured: structured,
        stages: finalData.stages || null,
        meta: finalData.meta || null,
        analyzed_at: finalData.analyzed_at || ''
      };
    }

    function _escHtml(str) {
      if (str == null) return '';
      return String(str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    /** 去掉模型泄漏的 (english_key: value) 片段，避免报告正文出现字段名 */
    function stripHtpLeakedFieldTags(str) {
      if (str == null || str === '') return '';
      var s = String(str);
      var re = /\s*[\(（]\s*[a-z][a-z0-9_.]*\s*[:：]\s*[^)）]+[\)）]/gi;
      for (var i = 0; i < 32; i++) {
        var t = s.replace(re, '');
        if (t === s) break;
        s = t;
      }
      return s.replace(/[ \t\u3000]{2,}/g, ' ').replace(/[ \t\u3000]+([，。；、！？])/g, '$1').trim();
    }

    function markdownToHtml(text) {
      return String(text || '')
        .replace(/^### (.*$)/gim, '<h3 class="text-base font-semibold text-slate-800 mt-4 mb-2">$1</h3>')
        .replace(/^## (.*$)/gim, '<h2 class="text-lg font-semibold text-slate-800 mt-5 mb-2">$1</h2>')
        .replace(/^# (.*$)/gim, '<h1 class="text-xl font-bold text-slate-900 mt-5 mb-3">$1</h1>')
        .replace(/\*\*(.*?)\*\*/g, '<strong class="text-slate-800">$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/^\s*[-*]\s(.*$)/gim, '<li class="list-disc ml-6 mb-1 text-slate-700">$1</li>')
        .replace(/^\s*\d+\.\s(.*$)/gim, '<li class="list-decimal ml-6 mb-1 text-slate-700">$1</li>')
        .replace(/^\s*[-*_]{3,}\s*$/gim, '<hr class="my-4 border-slate-200">')
        .replace(/\n/g, '<br>');
    }

    var _RISK_STYLE = {
      normal: { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500', ring: 'ring-emerald-200' },
      watch: { bg: 'bg-blue-50', text: 'text-blue-700', dot: 'bg-blue-500', ring: 'ring-blue-200' },
      concern: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500', ring: 'ring-amber-200' },
      urgent: { bg: 'bg-rose-50', text: 'text-rose-700', dot: 'bg-rose-500', ring: 'ring-rose-200' }
    };

    var _TONE_STYLE = {
      positive: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', icon: 'fa-check-circle' },
      neutral: { bg: 'bg-slate-50', text: 'text-slate-700', border: 'border-slate-200', icon: 'fa-info-circle' },
      attention: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', icon: 'fa-exclamation-circle' }
    };

    var _PART_ICONS = { house: 'fa-home', tree: 'fa-tree', person: 'fa-user' };

    function buildRadarSVG(dimensions) {
      var n = dimensions.length;
      if (!n) return '';
      var size = 360;
      var cx = size / 2;
      var cy = size / 2;
      var rMax = 120;
      var levels = 5;
      function axisPoint(i, ratio) {
        var a = (Math.PI * 2 / n) * i - Math.PI / 2;
        return { x: cx + rMax * ratio * Math.cos(a), y: cy + rMax * ratio * Math.sin(a) };
      }
      var svg = '<svg viewBox="0 0 ' + size + ' ' + size + '" xmlns="http://www.w3.org/2000/svg" class="w-full max-w-xs mx-auto" role="img" aria-label="六维心理画像雷达图">';
      for (var l = 1; l <= levels; l++) {
        var pts = [];
        for (var i = 0; i < n; i++) {
          var p = axisPoint(i, l / levels);
          pts.push(p.x.toFixed(1) + ',' + p.y.toFixed(1));
        }
        svg += '<polygon points="' + pts.join(' ') + '" fill="' + (l === levels ? '#F8FAFC' : 'none') + '" stroke="#DBEAFE" stroke-width="1"/>';
      }
      for (var j = 0; j < n; j++) {
        var p2 = axisPoint(j, 1);
        svg += '<line x1="' + cx + '" y1="' + cy + '" x2="' + p2.x.toFixed(1) + '" y2="' + p2.y.toFixed(1) + '" stroke="#DBEAFE" stroke-width="1"/>';
      }
      var dataPts = [];
      var dots = '';
      for (var k = 0; k < n; k++) {
        var score = Math.max(0, Math.min(100, Number(dimensions[k].score) || 0));
        var pk = axisPoint(k, score / 100);
        dataPts.push(pk.x.toFixed(1) + ',' + pk.y.toFixed(1));
        dots += '<circle cx="' + pk.x.toFixed(1) + '" cy="' + pk.y.toFixed(1) + '" r="3.5" fill="#3B82F6"/>';
      }
      svg += '<polygon points="' + dataPts.join(' ') + '" fill="#3B82F6" fill-opacity="0.22" stroke="#3B82F6" stroke-width="2" stroke-linejoin="round"/>' + dots;
      for (var m = 0; m < n; m++) {
        var pl = axisPoint(m, 1.2);
        var anchor = pl.x < cx - 6 ? 'end' : (pl.x > cx + 6 ? 'start' : 'middle');
        svg += '<text x="' + pl.x.toFixed(1) + '" y="' + pl.y.toFixed(1) + '" font-size="12" fill="#334155" text-anchor="' + anchor + '" dominant-baseline="middle">' + _escHtml(dimensions[m].label) + '</text>';
        svg += '<text x="' + pl.x.toFixed(1) + '" y="' + (pl.y + 15).toFixed(1) + '" font-size="11" fill="#3B82F6" font-weight="600" text-anchor="' + anchor + '" dominant-baseline="middle">' + dimensions[m].score + '</text>';
      }
      svg += '</svg>';
      return svg;
    }

    function buildFormBar(mm) {
      var v = Math.max(0, Math.min(100, Number(mm.value) || 0));
      return (
        '<div class="space-y-1">' +
        '<div class="flex justify-between items-baseline text-xs">' +
        '<span class="text-slate-700 font-medium">' + _escHtml(mm.label) + '</span>' +
        '<span class="text-slate-500">' + v + '<span class="text-slate-400">/100</span>' + (mm.desc ? ' · ' + _escHtml(mm.desc) : '') + '</span>' +
        '</div>' +
        '<div class="h-2 bg-slate-100 rounded-full overflow-hidden">' +
        '<div class="h-full rounded-full" style="width:' + v + '%;background:linear-gradient(90deg,#60A5FA,#3B82F6)"></div>' +
        '</div></div>'
      );
    }

    function buildObservationPill(obs) {
      var st = _TONE_STYLE[obs.tone] || _TONE_STYLE.neutral;
      return (
        '<div class="flex items-start gap-2 px-3 py-2 rounded-lg border ' + st.bg + ' ' + st.border + '">' +
        '<i class="fa ' + st.icon + ' ' + st.text + ' mt-0.5 flex-shrink-0"></i>' +
        '<span class="' + st.text + ' text-sm leading-relaxed">' + _escHtml(obs.text) + '</span></div>'
      );
    }

    function buildPartCard(part) {
      var icon = _PART_ICONS[part.key] || 'fa-leaf';
      var obsHtml = (part.observations || []).map(buildObservationPill).join('');
      return (
        '<div class="bg-white rounded-xl p-4 border border-slate-200 hub-htp-card-shadow">' +
        '<div class="flex items-center gap-2 mb-2">' +
        '<div class="w-8 h-8 rounded-full bg-blue-50 flex items-center justify-center">' +
        '<i class="fa ' + icon + ' text-blue-600"></i></div>' +
        '<h4 class="font-semibold text-slate-800">' + _escHtml(part.title) + '</h4></div>' +
        (part.summary ? '<p class="text-xs text-slate-500 mb-3 pl-10">' + _escHtml(part.summary) + '</p>' : '') +
        '<div class="space-y-2">' + obsHtml + '</div></div>'
      );
    }

    function buildFeatureTagsHtml(tags) {
      if (!tags || !tags.length) return '';
      var items = tags.map(function (t) {
        var st = _TONE_STYLE[t.tone] || _TONE_STYLE.neutral;
        return '<span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ' + st.bg + ' ' + st.text + ' border ' + st.border + '">' + _escHtml(t.label) + '</span>';
      }).join('');
      return (
        '<div class="bg-white rounded-xl p-4 border border-slate-200 hub-htp-card-shadow">' +
        '<h4 class="text-sm font-semibold text-slate-800 mb-3 flex items-center gap-2">' +
        '<i class="fa fa-tags text-blue-600"></i>画面特征</h4>' +
        '<div class="flex flex-wrap gap-2">' + items + '</div></div>'
      );
    }

    function buildStrengthsHtml(list) {
      if (!list || !list.length) return '';
      var items = list.map(function (s) {
        return '<li class="flex items-start gap-2 text-sm text-slate-700">' +
          '<i class="fa fa-star text-yellow-500 mt-1 flex-shrink-0"></i><span>' + _escHtml(s) + '</span></li>';
      }).join('');
      return (
        '<div class="bg-white rounded-xl p-4 border border-slate-200 hub-htp-card-shadow">' +
        '<h4 class="text-sm font-semibold text-slate-800 mb-3 flex items-center gap-2">' +
        '<i class="fa fa-heart text-rose-400"></i>积极资源</h4>' +
        '<ul class="space-y-2">' + items + '</ul></div>'
      );
    }

    function buildSuggestionsHtml(list) {
      if (!list || !list.length) return '';
      var items = list.map(function (s, i) {
        return '<li class="flex gap-3 items-start">' +
          '<span class="w-6 h-6 rounded-full bg-blue-50 text-blue-600 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">' + (i + 1) + '</span>' +
          '<div class="flex-1">' +
          '<div class="text-sm font-medium text-slate-800">' + _escHtml(s.title) + '</div>' +
          (s.detail ? '<div class="text-xs text-slate-500 mt-0.5 leading-relaxed">' + _escHtml(s.detail) + '</div>' : '') +
          '</div></li>';
      }).join('');
      return (
        '<div class="bg-white rounded-xl p-4 border border-slate-200 hub-htp-card-shadow">' +
        '<h4 class="text-sm font-semibold text-slate-800 mb-3 flex items-center gap-2">' +
        '<i class="fa fa-lightbulb-o text-blue-600"></i>可以尝试</h4>' +
        '<ul class="space-y-3">' + items + '</ul></div>'
      );
    }

    function buildStructuredView(s, replyMarkdown) {
      var risk = s.overall && s.overall.risk_level ? s.overall.risk_level : 'watch';
      var rs = _RISK_STYLE[risk] || _RISK_STYLE.watch;
      var headline = stripHtpLeakedFieldTags((s.overall && s.overall.headline) || '');
      var riskLabel = (s.overall && s.overall.risk_level_label) || '保持观察';
      return (
        '<div class="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-xl ' + rs.bg + ' ring-1 ' + rs.ring + '">' +
        '<div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/80 ' + rs.text + ' font-semibold text-sm self-start">' +
        '<span class="w-2 h-2 rounded-full ' + rs.dot + '"></span>' + _escHtml(riskLabel) + '</div>' +
        '<p class="' + rs.text + ' text-sm leading-relaxed flex-1">' + _escHtml(headline) + '</p></div>' +
        '<div class="grid grid-cols-1 md:grid-cols-2 gap-4">' +
        '<div class="bg-white rounded-xl p-4 border border-slate-200 hub-htp-card-shadow">' +
        '<h4 class="text-sm font-semibold text-slate-800 mb-3 flex items-center gap-2">' +
        '<i class="fa fa-bullseye text-blue-600"></i>六维心理画像</h4>' +
        buildRadarSVG(s.dimensions || []) +
        '<div class="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">' +
        (s.dimensions || []).map(function (d) {
          return '<div class="flex justify-between items-baseline">' +
            '<span class="text-slate-600">' + _escHtml(d.label) + '</span>' +
            '<span class="text-blue-600 font-semibold">' + d.score + '</span></div>';
        }).join('') + '</div></div>' +
        '<div class="bg-white rounded-xl p-4 border border-slate-200 hub-htp-card-shadow">' +
        '<h4 class="text-sm font-semibold text-slate-800 mb-1 flex items-center gap-2">' +
        '<i class="fa fa-pencil text-blue-600"></i>绘画形式指标</h4>' +
        (s.form_metrics_meta && s.form_metrics_meta.hint
          ? '<p class="text-[11px] text-slate-500 mb-3 leading-relaxed">' + _escHtml(s.form_metrics_meta.hint) + '</p>'
          : '<p class="text-[11px] text-slate-400 mb-3 leading-relaxed">分项来自形式与空间分析节点；数值为 0–100 的参考刻度，需结合画面与全文解读理解。</p>') +
        '<div class="space-y-4">' + (s.form_metrics || []).map(buildFormBar).join('') + '</div></div></div>' +
        '<div class="grid grid-cols-1 md:grid-cols-3 gap-4">' + (s.parts || []).map(buildPartCard).join('') + '</div>' +
        buildFeatureTagsHtml(s.feature_tags) +
        '<div class="grid grid-cols-1 md:grid-cols-2 gap-4">' +
        buildStrengthsHtml(s.strengths) + buildSuggestionsHtml(s.suggestions) + '</div>' +
        (replyMarkdown ? (
          '<details class="bg-white rounded-xl border border-slate-200 hub-htp-card-shadow group">' +
          '<summary class="cursor-pointer px-4 py-3 text-sm font-semibold text-slate-700 flex items-center justify-between hover:bg-slate-50 rounded-xl">' +
          '<span class="flex items-center gap-2"><i class="fa fa-book text-blue-600"></i>查看完整解读</span>' +
          '<i class="fa fa-chevron-down text-slate-400 transition-transform group-open:rotate-180"></i></summary>' +
          '<div class="px-4 pb-4 pt-1 text-sm leading-relaxed text-slate-700 border-t border-slate-100">' +
          markdownToHtml(replyMarkdown) + '</div></details>'
        ) : '') +
        '<div class="text-xs text-slate-400 text-center px-4">' +
        '本结果由 AI 基于 HTP 绘画分析框架生成，仅供心理健康教育参考，不用于临床诊断。如有持续困扰，建议联系专业心理咨询师。</div>'
      );
    }

    function buildLegacyView(replyMarkdown) {
      return '<div class="prose max-w-none text-slate-800 leading-relaxed">' + markdownToHtml(replyMarkdown || '') + '</div>';
    }

    function showRealAnalysisResult(payload, modalOpts) {
      modalOpts = modalOpts || {};
      var reply = '';
      var structured = null;
      if (typeof payload === 'string') reply = stripHtpLeakedFieldTags(payload);
      else if (payload && typeof payload === 'object') {
        reply = stripHtpLeakedFieldTags(payload.reply || '');
        structured = payload.structured || null;
        if (!lastAnalysisBundle) lastAnalysisBundle = payload;
      }
      var modal = document.createElement('div');
      modal.className = 'hub-htp-result-modal fixed inset-0 bg-black bg-opacity-50 z-[80] flex items-center justify-center p-2 sm:p-4';
      modal.id = 'hubHtpAnalysisModal';
      var body = structured ? buildStructuredView(structured, reply) : buildLegacyView(reply);
      modal.innerHTML =
        '<div class="bg-slate-50 rounded-2xl w-full max-w-4xl mx-auto max-h-[92vh] overflow-hidden shadow-2xl flex flex-col">' +
        '<div class="bg-white px-5 py-4 border-b border-slate-200 flex justify-between items-center flex-shrink-0">' +
        '<div><h3 class="text-lg font-semibold text-slate-900">HTP 绘画分析结果</h3>' +
        '<p class="text-xs text-slate-500 mt-0.5">房树人 · 多维心理画像</p></div>' +
        '<button type="button" id="hubHtpModalCloseX" class="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center hover:bg-slate-200 transition">' +
        '<i class="fa fa-times text-slate-600"></i></button></div>' +
        '<div class="flex-1 overflow-y-auto hub-htp-scrollbar px-4 sm:px-5 py-4 space-y-4">' + body + '</div>' +
        '<div class="bg-white px-5 py-3 border-t border-slate-200 flex-shrink-0 space-y-2">' +
        '<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">' +
        '<button type="button" id="hubHtpDownloadBtn" class="w-full py-2.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-200 rounded-xl font-medium transition">' +
        '<i class="fa fa-download mr-1.5"></i>下载报告</button>' +
        '<button type="button" id="hubHtpContributeBtn" class="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition">' +
        '公开贡献此数据用于研究</button>' +
        '</div>' +
        '<p id="hubHtpModalActionMsg" class="text-xs text-slate-500 text-center min-h-[1.25rem]"></p>' +
        '</div></div>';
      document.body.appendChild(modal);
      function closeAnalysisModal() {
        var m = document.getElementById('hubHtpAnalysisModal');
        if (m) m.remove();
        if (!modalOpts.skipClearCanvas) clearCanvas();
      }
      function setActionMsg(text, isErr) {
        var el = document.getElementById('hubHtpModalActionMsg');
        if (!el) return;
        el.textContent = text || '';
        el.className = 'text-xs text-center min-h-[1.25rem] ' + (isErr ? 'text-rose-600' : 'text-slate-500');
      }
      function buildReportPayload() {
        var bundle = lastAnalysisBundle || payload || {};
        return {
          image_base64: bundle.image_base64 || '',
          reply: bundle.reply || reply || '',
          structured: bundle.structured || structured || null,
          stages: bundle.stages || null,
          thinking_steps: bundle.thinking_steps || thinkingSteps || null,
          meta: bundle.meta || null,
          analyzed_at: bundle.analyzed_at || ''
        };
      }
      async function downloadReportDoc() {
        var btn = document.getElementById('hubHtpDownloadBtn');
        if (btn) { btn.disabled = true; btn.classList.add('opacity-60'); }
        setActionMsg('正在生成 Word 文档…');
        try {
          var blob = await global.HTPReportDocx.build(buildReportPayload());
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url;
          a.download = 'HTP分析报告_' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.docx';
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
          setActionMsg('报告已开始下载');
        } catch (e) {
          setActionMsg('下载失败：' + (e && e.message ? e.message : String(e)), true);
        } finally {
          if (btn) { btn.disabled = false; btn.classList.remove('opacity-60'); }
        }
      }
      async function contributeReport() {
        var btn = document.getElementById('hubHtpContributeBtn');
        if (!global.confirm(
          '你的绘画和分析结果将公开展示在 GitHub 仓库 tohay818/HTP 的 contributions 目录中，任何人都能查看。\n\n确定公开贡献吗？'
        )) return;
        if (btn) { btn.disabled = true; btn.classList.add('opacity-60'); }
        setActionMsg('正在提交贡献…');
        try {
          var endpoint = global.HTPSettings.contributeEndpoint();
          if (!endpoint) throw new Error('站点未配置贡献接收地址');
          var res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(buildReportPayload())
          });
          var data = {};
          try { data = await res.json(); } catch (e) {}
          if (!res.ok || !data.success) {
            throw new Error((data && data.error) || ('HTTP ' + res.status));
          }
          setActionMsg(data.message || '感谢贡献，报告已发送');
          if (btn) {
            btn.textContent = '已提交贡献';
            btn.classList.remove('bg-blue-600', 'hover:bg-blue-700');
            btn.classList.add('bg-emerald-600');
          }
        } catch (e) {
          setActionMsg('提交失败：' + (e && e.message ? e.message : String(e)), true);
          if (btn) { btn.disabled = false; btn.classList.remove('opacity-60'); }
        }
      }
      modal.addEventListener('click', function (e) {
        if (e.target === modal) closeAnalysisModal();
      });
      var bx = document.getElementById('hubHtpModalCloseX');
      if (bx) bx.addEventListener('click', closeAnalysisModal);
      var dl = document.getElementById('hubHtpDownloadBtn');
      var ct = document.getElementById('hubHtpContributeBtn');
      if (dl) dl.addEventListener('click', downloadReportDoc);
      if (ct) {
        if (global.HTPSettings && global.HTPSettings.contributeEndpoint()) ct.addEventListener('click', contributeReport);
        else ct.remove();
      }
    }

    drawingCanvas.addEventListener('mousedown', startDrawing);
    drawingCanvas.addEventListener('mousemove', draw);
    drawingCanvas.addEventListener('mouseup', stopDrawing);
    drawingCanvas.addEventListener('mouseout', stopDrawing);
    drawingCanvas.addEventListener('touchstart', startDrawing, { passive: false });
    drawingCanvas.addEventListener('touchmove', draw, { passive: false });
    drawingCanvas.addEventListener('touchend', stopDrawing);

    document.getElementById('hubHtpClear').addEventListener('click', clearCanvas);
    document.getElementById('hubHtpPickPhoto').addEventListener('click', function () {
      document.getElementById('hubHtpPhotoInput').click();
    });
    document.getElementById('hubHtpPhotoInput').addEventListener('change', onPhotoFileSelected);
    document.getElementById('hubHtpSubmit').addEventListener('click', submitDrawing);

    var BRUSH_CYCLE = ['pencil', 'marker', 'watercolor'];
    var BRUSH_LABEL = { pencil: '铅笔', marker: '马克笔', watercolor: '水彩' };
    var brushTypeBtn = document.getElementById('hubHtpBrushTypeBtn');
    function syncBrushTypeButton() {
      if (!brushTypeBtn) return;
      brushTypeBtn.setAttribute('data-type', brushType);
      brushTypeBtn.innerHTML =
        '笔触 · ' + (BRUSH_LABEL[brushType] || brushType) + ' <i class="fa fa-exchange ml-1 opacity-70"></i>';
    }
    if (brushTypeBtn) {
      brushTypeBtn.addEventListener('click', function () {
        toolMode = 'draw';
        syncToolModeButtons();
        var idx = BRUSH_CYCLE.indexOf(brushType);
        if (idx < 0) idx = 0;
        brushType = BRUSH_CYCLE[(idx + 1) % BRUSH_CYCLE.length];
        syncBrushTypeButton();
        applyBrushBase();
      });
      syncBrushTypeButton();
    }

    var toolDrawBtn = document.getElementById('hubHtpToolDraw');
    var toolEraserBtn = document.getElementById('hubHtpToolEraser');
    if (toolDrawBtn) {
      toolDrawBtn.addEventListener('click', function () {
        toolMode = 'draw';
        syncToolModeButtons();
        applyBrushBase();
      });
    }
    if (toolEraserBtn) {
      toolEraserBtn.addEventListener('click', function () {
        toolMode = 'eraser';
        syncToolModeButtons();
        applyBrushBase();
      });
    }
    var undoBtn = document.getElementById('hubHtpUndo');
    var redoBtn = document.getElementById('hubHtpRedo');
    if (undoBtn) undoBtn.addEventListener('click', function () { undoHtp(); });
    if (redoBtn) redoBtn.addEventListener('click', function () { redoHtp(); });

    function onHtpHubKeyDown(e) {
      if (isAnalyzing || !container.isConnected) return;
      var ae = document.activeElement;
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT')) return;
      if (!e.ctrlKey && !e.metaKey) return;
      var k = e.key;
      if (k === 'z' || k === 'Z') {
        e.preventDefault();
        if (e.shiftKey) redoHtp();
        else undoHtp();
        return;
      }
      if (k === 'y' || k === 'Y') {
        e.preventDefault();
        redoHtp();
      }
    }
    document.addEventListener('keydown', onHtpHubKeyDown);

    container.querySelectorAll('.hub-color-dot').forEach(function (dot) {
      dot.addEventListener('click', function () {
        toolMode = 'draw';
        syncToolModeButtons();
        htpBrushColor = dot.getAttribute('data-color') || '#000000';
        applyBrushBase();
        container.querySelectorAll('.hub-color-dot').forEach(function (d) {
          d.classList.remove('ring-2', 'ring-gray-400');
        });
        dot.classList.add('ring-2', 'ring-gray-400');
      });
    });

    syncToolModeButtons();

    renderThinkingEmptyState();

    drawingCanvas.classList.add('hub-htp-canvas-h');
    resizeCanvas();
    window.addEventListener('resize', scheduleResizeCanvas);
  }

  global.HtpApp = { mount: mount };
})(typeof window !== 'undefined' ? window : this);
