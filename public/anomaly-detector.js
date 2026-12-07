(() => {
  'use strict';

  const CARD_ID = 'anomalyDetectorCard';
  const MIN_VALID_DRAWS = 30;
  const DEFAULT_THRESHOLD = 2.5;
  const DISPLAY_LIMIT = 50;
  let cachedSource = null;
  let cachedResult = null;

  const METRICS = [
    ['sum', 'Soma'], ['evens', 'Dezenas pares'], ['border', 'Dezenas na borda'],
    ...Array.from({ length: 5 }, (_, column) => [`column${column + 1}`, `Faixa vertical ${column + 1}`]),
    ['isolated', 'Blocos isolados'], ['pairs', 'Blocos de 2 (duplas)'],
    ['triples', 'Blocos de 3 (ternos)'], ['quads', 'Blocos de 4 (quadras)'],
    ['quints', 'Blocos de 5 (quinas)'], ['longRuns', 'Blocos de 6 ou mais'],
    ['longest', 'Maior sequência consecutiva']
  ];

  function validDraws() {
    return [...(Array.isArray(data.draws) ? data.draws : [])]
      .filter(draw => Array.isArray(draw.dezenas)
        && draw.dezenas.length === rules.drawCount
        && new Set(draw.dezenas.map(Number)).size === rules.drawCount
        && draw.dezenas.every(value => Number.isInteger(Number(value))
          && Number(value) >= 1 && Number(value) <= rules.universe))
      .sort((left, right) => Number(left.numero) - Number(right.numero));
  }

  function ensureStyles() {
    if (document.querySelector('#anomalyDetectorStyles')) return;
    const style = document.createElement('style');
    style.id = 'anomalyDetectorStyles';
    style.textContent = `
      .anomaly-controls{display:flex;align-items:end;gap:10px;flex-wrap:wrap;margin:12px 0}
      .anomaly-controls .filter-label{flex:0 1 230px}
      .anomaly-summary{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
      .anomaly-summary span{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--line);border-radius:8px;padding:6px 9px;font-size:9px;color:var(--muted)}
      .anomaly-summary b{color:var(--ink);font-variant-numeric:tabular-nums}
      .anomaly-result-list{display:grid;gap:8px;margin-top:10px}
      .anomaly-result{border:1px solid #f0eaf0;border-radius:10px;padding:10px;min-width:0}
      .anomaly-result-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
      .anomaly-result-head strong{font-size:11px}.anomaly-result-head span{font-size:9px;color:var(--muted)}
      .anomaly-score{display:inline-flex;border-radius:999px;padding:3px 7px;background:#fff3df;color:#815c16;font-size:8px;font-weight:800}
      .anomaly-findings{display:flex;gap:5px;flex-wrap:wrap;margin-top:7px}
      .anomaly-finding{display:inline-flex;align-items:center;gap:4px;background:#fbf6fa;border:1px solid #f0eaf0;border-radius:7px;padding:4px 7px;color:var(--muted);font-size:8px;line-height:1.4}
      .anomaly-finding b{color:var(--ink);font-variant-numeric:tabular-nums}
      .anomaly-note{font-size:9px;color:var(--muted);margin:10px 0 0;line-height:1.5}
      .anomaly-empty{padding:18px 10px;text-align:center;color:var(--muted);font-size:10px}
      @media(max-width:700px){.anomaly-controls .filter-label{flex:1 1 100%}.anomaly-result{padding:8px}}
    `;
    document.head.appendChild(style);
  }

  function createCard() {
    const chart = document.querySelector('#stats .chartgrid');
    if (!chart || document.querySelector(`#${CARD_ID}`)) return;
    const anchor = chart.querySelector('#numberTemperatureCard')
      || [...chart.querySelectorAll('section.card')].find(card =>
        card.querySelector('.card-head h3')?.textContent.trim() === 'Frequência por dezena');
    if (!anchor) return;
    const card = document.createElement('section');
    card.className = 'card wide';
    card.id = CARD_ID;
    card.innerHTML = `
      <div class="card-head"><h3>Detector de anomalias históricas</h3><span>Desvios em relação ao próprio histórico</span></div>
      <p class="combo-intro">Sinaliza concursos cujas características se afastam do padrão observado no histórico carregado. Cada alerta identifica o indicador e o tamanho do desvio.</p>
      <div class="anomaly-controls"><label class="filter-label">Sensibilidade do alerta
        <select id="anomalyThreshold" class="field" aria-label="Sensibilidade do detector de anomalias">
          <option value="2">Mais sensível · 2,0 desvios</option>
          <option value="2.5" selected>Equilibrada · 2,5 desvios</option>
          <option value="3">Mais restritiva · 3,0 desvios</option>
        </select></label><span id="anomalyRange" class="game-set-note" aria-live="polite"></span></div>
      <div id="anomalySummary" class="anomaly-summary" aria-live="polite"></div><div id="anomalyOutput" aria-live="polite"></div>
      <p class="anomaly-note">Critério exploratório: cada indicador é comparado com a distribuição do restante do histórico válido, usando escore-z e exibindo alertas a partir do limite escolhido. Indicadores: soma, pares, borda/centro, faixas verticais e perfil de blocos consecutivos máximos. Um alerta significa desvio estatístico nesta amostra, não erro, fraude nem informação sobre concursos futuros. Resultados com menos de 30 concursos válidos não são classificados.</p>`;
    anchor.insertAdjacentElement('afterend', card);
    renderCard();
  }

  function drawMetrics(draw) {
    const numbers = draw.dezenas.map(Number).sort((a, b) => a - b);
    const values = {
      sum: numbers.reduce((total, number) => total + number, 0),
      evens: numbers.filter(number => number % 2 === 0).length,
      border: numbers.filter(number => number <= 5 || number > 20
        || (number - 1) % 5 === 0 || number % 5 === 0).length
    };
    for (let column = 0; column < 5; column++) {
      values[`column${column + 1}`] = numbers.filter(number => (number - 1) % 5 === column).length;
    }
    let run = 0;
    let longest = 0;
    const runs = [];
    for (let index = 0; index < numbers.length; index++) {
      if (index === 0 || numbers[index] === numbers[index - 1] + 1) run++;
      else { runs.push(run); run = 1; }
      longest = Math.max(longest, run);
    }
    if (numbers.length) runs.push(run);
    values.isolated = runs.filter(length => length === 1).length;
    values.pairs = runs.filter(length => length === 2).length;
    values.triples = runs.filter(length => length === 3).length;
    values.quads = runs.filter(length => length === 4).length;
    values.quints = runs.filter(length => length === 5).length;
    values.longRuns = runs.filter(length => length >= 6).length;
    values.longest = longest;
    return values;
  }

  function analyze(draws) {
    if (cachedSource === data.draws && cachedResult) return cachedResult;
    const rows = draws.map(draw => ({ draw, values: drawMetrics(draw) }));
    const distributions = new Map();
    for (const [key] of METRICS) {
      let sum = 0;
      let sumSquares = 0;
      for (const row of rows) {
        const value = row.values[key];
        sum += value;
        sumSquares += value * value;
      }
      distributions.set(key, { sum, sumSquares });
    }
    const scored = rows.map(row => {
      const findings = [];
      let maxAbsZ = 0;
      for (const [key, label] of METRICS) {
        const distribution = distributions.get(key);
        const referenceCount = rows.length - 1;
        if (referenceCount < MIN_VALID_DRAWS - 1) continue;
        const mean = (distribution.sum - row.values[key]) / referenceCount;
        const variance = (distribution.sumSquares - row.values[key] * row.values[key]) / referenceCount - mean * mean;
        if (!(variance > 1e-12)) continue;
        const z = (row.values[key] - mean) / Math.sqrt(variance);
        maxAbsZ = Math.max(maxAbsZ, Math.abs(z));
        findings.push({ key, label, value: row.values[key], mean, z });
      }
      return { draw: row.draw, findings, maxAbsZ };
    });
    cachedSource = data.draws;
    cachedResult = { rows: scored, validCount: rows.length };
    return cachedResult;
  }

  function formatValue(value) {
    return Number.isInteger(value) ? String(value) : value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>\"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function renderCard() {
    const card = document.querySelector(`#${CARD_ID}`);
    if (!card) return;
    const range = card.querySelector('#anomalyRange');
    const summary = card.querySelector('#anomalySummary');
    const output = card.querySelector('#anomalyOutput');
    const draws = validDraws();
    if (!draws.length) {
      if (range) range.textContent = 'Não há concursos válidos para esta análise.';
      if (summary) summary.innerHTML = '';
      if (output) output.innerHTML = '<div class="anomaly-empty">Carregue resultados válidos para iniciar a análise.</div>';
      return;
    }
    if (range) range.textContent = `Histórico analisado: concursos #${draws[0].numero}–#${draws.at(-1).numero} · ${draws.length.toLocaleString('pt-BR')} registros válidos.`;
    if (draws.length < MIN_VALID_DRAWS) {
      if (summary) summary.innerHTML = `<span>Concursos válidos <b>${draws.length.toLocaleString('pt-BR')}</b></span><span>Mínimo necessário <b>${MIN_VALID_DRAWS}</b></span>`;
      if (output) output.innerHTML = `<div class="anomaly-empty">Ainda não há histórico suficiente para aplicar o critério: são necessários pelo menos ${MIN_VALID_DRAWS} concursos válidos.</div>`;
      return;
    }
    const threshold = Number(card.querySelector('#anomalyThreshold')?.value) || DEFAULT_THRESHOLD;
    const result = analyze(draws);
    const flagged = result.rows.map(row => ({ ...row,
      activeFindings: row.findings.filter(item => Math.abs(item.z) >= threshold)
    })).filter(row => row.activeFindings.length)
      .sort((left, right) => right.maxAbsZ - left.maxAbsZ || Number(right.draw.numero) - Number(left.draw.numero));
    const rendered = [...flagged].sort((left, right) => Number(right.draw.numero) - Number(left.draw.numero));
    const shown = rendered.slice(0, DISPLAY_LIMIT);
    if (summary) summary.innerHTML = `<span>Concursos analisados <b>${result.validCount.toLocaleString('pt-BR')}</b></span><span>Com alerta <b>${flagged.length.toLocaleString('pt-BR')}</b></span><span>Limite aplicado <b>${threshold.toLocaleString('pt-BR')} desvios</b></span><span>Exibidos <b>${shown.length.toLocaleString('pt-BR')}</b></span>`;
    if (!shown.length) {
      output.innerHTML = `<div class="anomaly-empty">Nenhum indicador ultrapassou ${threshold.toLocaleString('pt-BR')} desvios no histórico analisado.</div>`;
      return;
    }
    const cards = shown.map(row => {
      const findings = row.activeFindings.sort((left, right) => Math.abs(right.z) - Math.abs(left.z)).map(item => {
        const direction = item.z > 0 ? 'acima' : 'abaixo';
        return `<span class="anomaly-finding"><b>${item.label}:</b> ${formatValue(item.value)} (${direction} da média ${formatValue(item.mean)}; z=${item.z.toFixed(2)})</span>`;
      }).join('');
      return `<article class="anomaly-result"><div class="anomaly-result-head"><strong>Concurso #${escapeHtml(row.draw.numero)}</strong><span>${escapeHtml(row.draw.data || 'Data não informada')}</span><span class="anomaly-score">Maior desvio: ${row.maxAbsZ.toFixed(2)}</span></div><div class="anomaly-findings">${findings}</div></article>`;
    }).join('');
    output.innerHTML = `<div class="anomaly-result-list">${cards}</div>${flagged.length > DISPLAY_LIMIT ? `<p class="anomaly-note">Exibindo os ${DISPLAY_LIMIT} concursos mais recentes; ${flagged.length.toLocaleString('pt-BR')} concursos ultrapassaram o limite no total.</p>` : ''}`;
  }

  function reconcile() {
    if (data.view !== 'stats') return;
    ensureStyles();
    createCard();
  }

  document.addEventListener('change', event => {
    if (event.target?.id === 'anomalyThreshold') renderCard();
  });

  const statsRoot = document.querySelector('#stats');
  if (statsRoot) {
    const observer = new MutationObserver(reconcile);
    observer.observe(statsRoot, { childList: true, subtree: true });
  }
  reconcile();
})();
