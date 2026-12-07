(() => {
  'use strict';

  const CARD_ID = 'gamesUsageTips';
  const TARGETS = {
    manual: () => document.querySelector('#numberBoard'),
    random: () => findCard('Gerar conjunto aleatório'),
    stats: () => document.querySelector('#statsRangeCard') || findCard('Intervalo de concursos para as estatísticas'),
    closure: () => document.querySelector('#conditionalClosureCard') || findCard('Fechamento condicional'),
    saved: () => findCard('Jogos salvos neste dispositivo'),
    check: () => findCard('Conferir com concurso')
  };

  function ensureStyles() {
    if (document.querySelector('#gamesUsageTipsStyles')) return;
    const style = document.createElement('style');
    style.id = 'gamesUsageTipsStyles';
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
      #games .games-tip-target{scroll-margin-top:88px}
      @media(max-width:900px){#${CARD_ID} .tips-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:560px){#${CARD_ID}{padding:11px}#${CARD_ID} .tips-grid{grid-template-columns:1fr;gap:7px}#${CARD_ID} .tip-item{padding:10px}}
    `;
    document.head.appendChild(style);
  }

  function createGuide() {
    const games = document.querySelector('#games');
    const welcome = games?.querySelector('.welcome');
    const gamegrid = games?.querySelector('.gamegrid');
    if (!games || !welcome || !gamegrid || games.querySelector(`#${CARD_ID}`)) return;

    const guide = document.createElement('section');
    guide.className = 'card';
    guide.id = CARD_ID;
    guide.setAttribute('aria-labelledby', 'gamesUsageTipsTitle');
    guide.innerHTML = `
      <div class="card-head"><h3 id="gamesUsageTipsTitle">Dicas para aproveitar melhor Meus jogos</h3><span>Guia rápido de montagem e conferência</span></div>
      <p class="tips-intro">Use estas orientações para organizar a montagem, entender as configurações e comparar os jogos salvos.</p>
      <nav class="tips-grid" aria-label="Dicas e atalhos de Meus jogos">
        <button type="button" class="tip-item" data-games-tip="manual">
          <span class="tip-title">1. Defina o objetivo antes de montar</span>
          <span class="tip-copy">Monte manualmente no volante, gere um conjunto com filtros estatísticos ou configure um fechamento condicional — cada opção tem controles próprios.</span>
          <span class="tip-action">Abrir o volante →</span>
        </button>
        <button type="button" class="tip-item" data-games-tip="stats">
          <span class="tip-title">2. Comece com poucos filtros</span>
          <span class="tip-copy">Ajuste um critério por vez e revise os limites selecionados. Se a combinação ficar restritiva, relaxe algum filtro antes de gerar.</span>
          <span class="tip-action">Ver filtros estatísticos →</span>
        </button>
        <button type="button" class="tip-item" data-games-tip="closure">
          <span class="tip-title">3. Confira grupo-base e fixas</span>
          <span class="tip-copy">No fechamento, confirme que as dezenas fixas pertencem ao grupo-base e escolha a quantidade de jogos desejada antes de iniciar.</span>
          <span class="tip-action">Ver fechamento condicional →</span>
        </button>
        <button type="button" class="tip-item" data-games-tip="closure">
          <span class="tip-title">4. Leia as condições da cobertura</span>
          <span class="tip-copy">Compare os indicadores de 13+, 14+ e 15 pontos. A garantia informada vale somente quando as condições mostradas no resumo forem atendidas.</span>
          <span class="tip-action">Revisar resumo do fechamento →</span>
        </button>
        <button type="button" class="tip-item" data-games-tip="saved">
          <span class="tip-title">5. Revise os jogos salvos</span>
          <span class="tip-copy">Confira as dezenas e as observações de cada jogo para lembrar como foi montado; use os indicadores exibidos para comparar os perfis.</span>
          <span class="tip-action">Ir aos jogos salvos →</span>
        </button>
        <button type="button" class="tip-item" data-games-tip="saved">
          <span class="tip-title">6. Compare uma configuração por vez</span>
          <span class="tip-copy">Gere conjuntos separados para cada estratégia. As observações registradas ajudam a identificar os critérios usados em cada jogo.</span>
          <span class="tip-action">Comparar jogos salvos →</span>
        </button>
        <button type="button" class="tip-item" data-games-tip="check">
          <span class="tip-title">7. Use a conferência para revisar suas escolhas</span>
          <span class="tip-copy">Selecione um concurso carregado e confira os jogos. Os resultados ajudam a acompanhar como cada configuração se comportou no histórico.</span>
          <span class="tip-action">Abrir conferência →</span>
        </button>
      </nav>
      <p class="tips-foot">As dicas ajudam a navegar pelas ferramentas e interpretar os registros. Os atalhos levam diretamente à área relacionada.</p>
      <span class="tips-status" id="gamesUsageTipsStatus" aria-live="polite"></span>`;
    welcome.insertAdjacentElement('afterend', guide);
  }

  function normalize(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  function findCard(title) {
    const expected = normalize(title);
    return [...document.querySelectorAll('#games section.card')]
      .find(card => normalize(card.querySelector('.card-head h3')?.textContent) === expected) || null;
  }

  function handleClick(event) {
    const button = event.target.closest?.(`#${CARD_ID} [data-games-tip]`);
    if (!button) return;
    const target = TARGETS[button.dataset.gamesTip]?.();
    const status = document.querySelector('#gamesUsageTipsStatus');
    if (!target) {
      if (status) status.textContent = 'Esta área ainda não está disponível nesta visualização.';
      return;
    }
    target.classList.add('games-tip-target');
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (status) status.textContent = `Abrindo: ${target.querySelector('.card-head h3')?.textContent || 'montagem do jogo'}.`;
  }

  function reconcile() {
    const games = document.querySelector('#games');
    if (!games) return;
    ensureStyles();
    createGuide();
  }

  document.addEventListener('click', handleClick);
  const gamesRoot = document.querySelector('#games');
  if (gamesRoot) {
    const observer = new MutationObserver(reconcile);
    observer.observe(gamesRoot, { childList: true, subtree: true });
  }
  reconcile();
})();
