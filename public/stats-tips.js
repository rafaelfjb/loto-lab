(() => {
  'use strict';

  const CARD_ID = 'statsUsageTips';
  const TARGETS = {
    frequency: ['Frequência por dezena'],
    distribution: [
      'Distribuição por faixas',
      'Distribuição: borda e centro',
      'Distribuição por faixa vertical',
      'Soma por concurso'
    ],
    combinations: ['Combinações mais frequentes'],
    sequences: [
      'Blocos consecutivos máximos',
      'Sequências consecutivas mais frequentes',
      'Composição média'
    ]
  };

  function ensureStyles() {
    if (document.querySelector('#statsUsageTipsStyles')) return;
    const style = document.createElement('style');
    style.id = 'statsUsageTipsStyles';
    style.textContent = `
      #${CARD_ID}{margin:0 0 14px;padding:15px}
      #${CARD_ID} .tips-intro{margin:0 0 12px;color:var(--muted);font-size:10px;line-height:1.55}
      #${CARD_ID} .tips-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
      #${CARD_ID} .tip-item{display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-width:0;padding:11px;text-align:left;color:var(--ink);background:#fff;border:1px solid var(--line);border-radius:10px;transition:border-color .15s,transform .15s,box-shadow .15s}
      #${CARD_ID} .tip-item:hover{border-color:#c99ac3;box-shadow:0 5px 16px #38203b0d;transform:translateY(-1px)}
      #${CARD_ID} .tip-item:focus-visible{outline:3px solid #d9a0cf;outline-offset:2px}
      #${CARD_ID} .tip-title{font-size:10px;font-weight:800;line-height:1.35}
      #${CARD_ID} .tip-copy{font-size:9px;line-height:1.5;color:var(--muted)}
      #${CARD_ID} .tip-action{margin-top:auto;padding-top:2px;color:#7c3f79;font-size:9px;font-weight:800}
      #${CARD_ID} .tips-foot{margin:10px 0 0;color:var(--muted);font-size:9px;line-height:1.45}
      #${CARD_ID} .tips-status{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
      .stats-tip-target{scroll-margin-top:88px}
      @media(max-width:900px){#${CARD_ID} .tips-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:560px){#${CARD_ID}{padding:11px}#${CARD_ID} .tips-grid{grid-template-columns:1fr;gap:7px}#${CARD_ID} .tip-item{padding:10px}}
    `;
    document.head.appendChild(style);
  }

  function createGuide() {
    const stats = document.querySelector('#stats');
    const chart = stats?.querySelector('.chartgrid');
    if (!chart || stats.querySelector(`#${CARD_ID}`)) return;

    const guide = document.createElement('section');
    guide.className = 'card wide';
    guide.id = CARD_ID;
    guide.setAttribute('aria-labelledby', 'statsUsageTipsTitle');
    guide.innerHTML = `
      <div class="card-head"><h3 id="statsUsageTipsTitle">Dicas para aproveitar as estatísticas</h3><span>Guia rápido de exploração</span></div>
      <p class="tips-intro">Use os atalhos para explorar cada análise. Uma boa forma de começar é comparar os dados por etapas e só depois levar um critério para a montagem dos jogos.</p>
      <nav class="tips-grid" aria-label="Dicas e atalhos das estatísticas">
        <button type="button" class="tip-item" data-tip-target="distribution">
          <span class="tip-title">1. Comece pelo panorama</span>
          <span class="tip-copy">Compare soma, pares e ímpares, borda e centro e distribuição por faixas antes de escolher filtros.</span>
          <span class="tip-action">Ver distribuições →</span>
        </button>
        <button type="button" class="tip-item" data-tip-target="frequency">
          <span class="tip-title">2. Observe frequências e grupos</span>
          <span class="tip-copy">Veja as ocorrências por dezena e quais grupos de números mais apareceram no histórico carregado.</span>
          <span class="tip-action">Ver frequências →</span>
        </button>
        <button type="button" class="tip-item" data-tip-target="combinations">
          <span class="tip-title">3. Explore combinações</span>
          <span class="tip-copy">Use as combinações mais frequentes como uma leitura descritiva e compare o período disponível.</span>
          <span class="tip-action">Ver combinações →</span>
        </button>
        <button type="button" class="tip-item" data-tip-target="sequences">
          <span class="tip-title">4. Leia sequências e blocos</span>
          <span class="tip-copy">Observe o tamanho dos blocos máximos e a composição média por concurso; compare perfis completos.</span>
          <span class="tip-action">Ver sequências e blocos →</span>
        </button>
        <button type="button" class="tip-item" data-tip-target="temperature">
          <span class="tip-title">5. Compare quentes, neutras e frias</span>
          <span class="tip-copy">Experimente as janelas e ordenações para ver como a classificação muda conforme o recorte histórico.</span>
          <span class="tip-action">Abrir classificação →</span>
        </button>
        <button type="button" class="tip-item" data-tip-target="anomalies">
          <span class="tip-title">6. Investigue os alertas</span>
          <span class="tip-copy">Abra cada desvio e confira qual indicador se afastou da distribuição observada no histórico.</span>
          <span class="tip-action">Abrir detector →</span>
        </button>
        <button type="button" class="tip-item" data-tip-target="games">
          <span class="tip-title">7. Leve um critério por vez aos jogos</span>
          <span class="tip-copy">Na montagem, teste um filtro, compare os jogos resultantes e revise as condições do fechamento antes de salvar.</span>
          <span class="tip-action">Abrir Meus jogos →</span>
        </button>
      </nav>
      <p class="tips-foot">O painel reúne métricas do histórico carregado. Use os atalhos para comparar critérios e navegar entre as análises.</p>
      <span class="tips-status" id="statsUsageTipsStatus" aria-live="polite"></span>`;
    chart.insertAdjacentElement('beforebegin', guide);
  }

  function normalize(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  function findTarget(key) {
    if (key === 'temperature') return document.querySelector('#numberTemperatureCard');
    if (key === 'anomalies') return document.querySelector('#anomalyDetectorCard');
    const titles = TARGETS[key] || [];
    const cards = [...document.querySelectorAll('#stats .chartgrid section.card')];
    for (const title of titles) {
      const exact = normalize(title);
      const match = cards.find(card => normalize(card.querySelector('.card-head h3')?.textContent) === exact);
      if (match) return match;
    }
    return null;
  }

  function openGames() {
    const button = document.querySelector('button[data-view="games"]');
    if (button) button.click();
  }

  function handleClick(event) {
    const button = event.target.closest?.(`#${CARD_ID} [data-tip-target]`);
    if (!button) return;
    const key = button.dataset.tipTarget;
    if (key === 'games') {
      openGames();
      return;
    }
    const target = findTarget(key);
    const status = document.querySelector('#statsUsageTipsStatus');
    if (!target) {
      if (status) status.textContent = 'Esta análise ainda não está disponível nesta visualização.';
      return;
    }
    target.classList.add('stats-tip-target');
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (status) status.textContent = `Abrindo a análise: ${target.querySelector('.card-head h3')?.textContent || 'estatística'}.`;
  }

  function reconcile() {
    const stats = document.querySelector('#stats');
    if (!stats || data.view !== 'stats') return;
    ensureStyles();
    createGuide();
  }

  document.addEventListener('click', handleClick);
  const statsRoot = document.querySelector('#stats');
  if (statsRoot) {
    const observer = new MutationObserver(reconcile);
    observer.observe(statsRoot, { childList: true, subtree: true });
  }
  reconcile();
})();
