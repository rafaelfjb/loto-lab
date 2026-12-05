(() => {
  'use strict';

  const CARD_ID = 'numberTemperatureCard';
  const MIN_DRAWS = 24;
  const DEFAULT_WINDOW = 24;
  const BASE_RATE = rules.drawCount / rules.universe;
  let observer = null;

  function validDraws() {
    return [...data.draws]
      .filter(draw => Array.isArray(draw.dezenas)
        && draw.dezenas.length === rules.drawCount
        && new Set(draw.dezenas.map(Number)).size === rules.drawCount
        && draw.dezenas.every(value => Number.isInteger(Number(value))
          && Number(value) >= 1 && Number(value) <= rules.universe))
      .sort((left, right) => Number(left.numero) - Number(right.numero));
  }

  function ensureStyles() {
    if (document.querySelector('#numberTemperatureStyles')) return;
    const style = document.createElement('style');
    style.id = 'numberTemperatureStyles';
    style.textContent = `
      .temperature-controls{display:flex;align-items:end;gap:10px;flex-wrap:wrap;margin:12px 0}
      .temperature-controls .filter-label{flex:0 1 240px}
      .temperature-summary{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}
      .temperature-summary span{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--line);border-radius:8px;padding:6px 9px;font-size:9px;color:var(--muted)}
      .temperature-summary b{color:var(--ink);font-variant-numeric:tabular-nums}
      .temperature-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:8px;margin-top:10px}
      .temperature-tile{min-width:0;border:1px solid var(--line);border-radius:11px;padding:10px;background:#fff}
      .temperature-tile.hot{background:#fff5f4;border-color:#f0d6d3}
      .temperature-tile.cold{background:#f3f7fc;border-color:#dbe5f1}
      .temperature-tile.neutral{background:#fbf8fb}
      .temperature-top{display:flex;align-items:center;justify-content:space-between;gap:6px}
      .temperature-number{font-size:20px;line-height:1.1;font-weight:900;font-variant-numeric:tabular-nums}
      .temperature-badge{border-radius:999px;padding:3px 6px;font-size:8px;font-weight:800;white-space:nowrap}
      .temperature-tile.hot .temperature-badge{background:#fbe1de;color:#a73c36}
      .temperature-tile.cold .temperature-badge{background:#e3edf9;color:#365b8a}
      .temperature-tile.neutral .temperature-badge{background:#eee8ef;color:#716675}
      .temperature-index{height:5px;border-radius:5px;background:#eee9ef;margin:8px 0 7px;overflow:hidden}
      .temperature-index i{display:block;height:100%;border-radius:inherit;background:#8c6b91}
      .temperature-tile.hot .temperature-index i{background:#ca5c52}
      .temperature-tile.cold .temperature-index i{background:#5684bc}
      .temperature-details{display:grid;gap:3px;font-size:8px;line-height:1.35;color:var(--muted);font-variant-numeric:tabular-nums}
      .temperature-details b{color:var(--ink);font-weight:750}
      .temperature-note{font-size:9px;color:var(--muted);margin:10px 0 0;line-height:1.5}
      @media(max-width:700px){.temperature-controls .filter-label{flex:1 1 100%}.temperature-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.temperature-tile{padding:8px}.temperature-number{font-size:18px}.temperature-badge{font-size:7px;padding:3px 5px}}
    `;
    document.head.appendChild(style);
  }

  function createCard() {
    const chart = document.querySelector('#stats .chartgrid');
    if (!chart || document.querySelector(`#${CARD_ID}`)) return;
    const frequencyCard = [...chart.querySelectorAll('section.card')]
      .find(card => card.querySelector('.card-head h3')?.textContent.trim() === 'Frequência por dezena');
    if (!frequencyCard) return;

    const card = document.createElement('section');
    card.className = 'card wide';
    card.id = CARD_ID;
    card.innerHTML = `
      <div class="card-head">
        <h3>Classificação histórica das dezenas</h3>
        <span>Índice térmico relativo</span>
      </div>
      <p class="combo-intro">Classifique as dezenas em quentes, neutras ou frias a partir da frequência no histórico completo, na janela recente e da mudança entre janelas.</p>
      <div class="temperature-controls">
        <label class="filter-label">Janela recente
          <select id="numberTemperatureWindow" class="field" aria-label="Janela recente da classificação das dezenas">
            <option value="24" selected>Últimos 24 concursos</option>
            <option value="50">Últimos 50 concursos</option>
            <option value="100">Últimos 100 concursos</option>
          </select>
        </label>
        <label class="filter-label">Ordenar por
          <select id="numberTemperatureSort" class="field" aria-label="Ordenar dezenas por">
            <option value="number-asc" selected>Dezena crescente (01–25)</option>
            <option value="index-desc">Índice térmico: maior primeiro</option>
            <option value="index-asc">Índice térmico: menor primeiro</option>
            <option value="history-desc">Frequência histórica: maior primeiro</option>
            <option value="recent-desc">Frequência recente: maior primeiro</option>
            <option value="gap-desc">Maior atraso primeiro</option>
          </select>
        </label>
        <span id="numberTemperatureRange" class="game-set-note" aria-live="polite"></span>
      </div>
      <div id="numberTemperatureSummary" class="temperature-summary" aria-live="polite"></div>
      <div id="numberTemperatureGrid" class="temperature-grid"></div>
      <p class="temperature-note">Índice composto: 40% frequência histórica, 40% frequência recente e 20% variação recente. Quente: índice ≥ 60; frio: ≤ 40; demais: neutra. O intervalo atual sem ocorrência é mostrado separadamente e não aumenta o índice. É uma classificação descritiva do histórico: em um sorteio uniforme, cada dezena tem a mesma probabilidade teórica de 15/25 (60%).</p>`;
    frequencyCard.insertAdjacentElement('afterend', card);
    renderCard();
  }

  function countOccurrences(draws) {
    const counts = Array(rules.universe).fill(0);
    for (const draw of draws) {
      for (const raw of draw.dezenas) counts[Number(raw) - 1]++;
    }
    return counts;
  }

  function rateZ(count, total) {
    if (!total) return 0;
    return (count / total - BASE_RATE) / Math.sqrt(BASE_RATE * (1 - BASE_RATE) / total);
  }

  function computeTemperature(draws, windowSize) {
    const allCounts = countOccurrences(draws);
    const recentCount = Math.min(windowSize, draws.length);
    const recentDraws = draws.slice(-recentCount);
    const previousCount = Math.min(recentCount, draws.length - recentCount);
    const previousDraws = previousCount ? draws.slice(-recentCount - previousCount, -recentCount) : [];
    const recentCounts = countOccurrences(recentDraws);
    const previousCounts = previousCount ? countOccurrences(previousDraws) : null;
    const gaps = Array(rules.universe).fill(0);
    for (const draw of [...draws].reverse()) {
      for (let number = 1; number <= rules.universe; number++) {
        if (gaps[number - 1] >= 0 && draw.dezenas.some(value => Number(value) === number)) gaps[number - 1] = -1;
        else if (gaps[number - 1] >= 0) gaps[number - 1]++;
      }
    }
    return allCounts.map((totalHits, index) => {
      const recentHits = recentCounts[index];
      const allZ = rateZ(totalHits, draws.length);
      const recentZ = rateZ(recentHits, recentCount);
      let trendZ = 0;
      if (previousCount) {
        const difference = recentHits / recentCount - previousCounts[index] / previousCount;
        const deviation = Math.sqrt(BASE_RATE * (1 - BASE_RATE) / recentCount
          + BASE_RATE * (1 - BASE_RATE) / previousCount);
        trendZ = deviation ? difference / deviation : 0;
      }
      const composite = previousCount
        ? allZ * 0.4 + recentZ * 0.4 + trendZ * 0.2
        : allZ * 0.5 + recentZ * 0.5;
      const indexValue = Math.max(0, Math.min(100, 50 + composite * 12));
      const status = draws.length < MIN_DRAWS ? 'neutral'
        : indexValue >= 60 ? 'hot'
          : indexValue <= 40 ? 'cold' : 'neutral';
      return {
        number: index + 1,
        totalHits,
        totalRate: totalHits / draws.length * 100,
        recentHits,
        recentRate: recentHits / recentCount * 100,
        gap: gaps[index],
        index: indexValue,
        status
      };
    });
  }

  function sortTemperature(items, sortMode) {
    const comparators = {
      'number-asc': (left, right) => left.number - right.number,
      'index-desc': (left, right) => right.index - left.index,
      'index-asc': (left, right) => left.index - right.index,
      'history-desc': (left, right) => right.totalHits - left.totalHits,
      'recent-desc': (left, right) => right.recentHits - left.recentHits,
      'gap-desc': (left, right) => right.gap - left.gap
    };
    const compare = comparators[sortMode] || comparators['number-asc'];
    return [...items].sort((left, right) => compare(left, right) || left.number - right.number);
  }

  function renderCard() {
    const card = document.querySelector(`#${CARD_ID}`);
    if (!card) return;
    const range = card.querySelector('#numberTemperatureRange');
    const summary = card.querySelector('#numberTemperatureSummary');
    const grid = card.querySelector('#numberTemperatureGrid');
    const draws = validDraws();
    if (!draws.length) {
      if (range) range.textContent = 'Não há concursos válidos para esta análise.';
      if (summary) summary.innerHTML = '';
      if (grid) grid.innerHTML = '<div class="empty">Carregue resultados com 15 dezenas válidas para classificar.</div>';
      return;
    }

    const windowInput = card.querySelector('#numberTemperatureWindow');
    const windowSize = Number(windowInput?.value) || DEFAULT_WINDOW;
    const recentSize = Math.min(windowSize, draws.length);
    const recentFirst = draws[draws.length - recentSize];
    if (range) range.textContent = `Histórico completo: #${draws[0].numero}–#${draws.at(-1).numero} · janela recente: #${recentFirst.numero}–#${draws.at(-1).numero}.`;

    const sortMode = card.querySelector('#numberTemperatureSort')?.value || 'number-asc';
    const items = sortTemperature(computeTemperature(draws, windowSize), sortMode);
    const hot = items.filter(item => item.status === 'hot').length;
    const cold = items.filter(item => item.status === 'cold').length;
    const neutral = items.length - hot - cold;
    if (summary) summary.innerHTML = `<span>Quentes <b>${hot}</b></span><span>Neutras <b>${neutral}</b></span><span>Frias <b>${cold}</b></span><span>Concursos válidos <b>${draws.length.toLocaleString('pt-BR')}</b></span>`;
    if (grid) grid.innerHTML = items.map(item => {
      const label = item.status === 'hot' ? 'Quente' : item.status === 'cold' ? 'Fria' : 'Neutra';
      return `<article class="temperature-tile ${item.status}" title="Dezena ${String(item.number).padStart(2, '0')}: ${label}; índice ${item.index.toFixed(1)}">
        <div class="temperature-top"><strong class="temperature-number">${String(item.number).padStart(2, '0')}</strong><span class="temperature-badge">${label}</span></div>
        <div class="temperature-index" aria-label="Índice térmico ${item.index.toFixed(1)} de 100"><i style="width:${item.index.toFixed(1)}%"></i></div>
        <div class="temperature-details"><span>Histórico <b>${item.totalHits} (${item.totalRate.toFixed(1)}%)</b></span><span>Janela <b>${item.recentHits}/${recentSize} (${item.recentRate.toFixed(1)}%)</b></span><span>Sem ocorrência <b>${item.gap} concurso(s)</b></span></div>
      </article>`;
    }).join('');
  }

  function reconcile() {
    if (data.view !== 'stats') return;
    ensureStyles();
    createCard();
  }

  document.addEventListener('change', event => {
    if (['numberTemperatureWindow', 'numberTemperatureSort'].includes(event.target?.id)) renderCard();
  });

  const statsRoot = document.querySelector('#stats');
  if (statsRoot) {
    observer = new MutationObserver(reconcile);
    observer.observe(statsRoot, { childList: true, subtree: true });
  }
  reconcile();
})();
