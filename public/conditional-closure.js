(() => {
  'use strict';

  const STORAGE_KEY = 'lotolab.conditional-closure.v1';
  const TICKET_SIZE = 15;
  const CARD_ID = 'conditionalClosureCard';

  function readSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      return {
        group: typeof saved?.group === 'string' ? saved.group : '',
        fixed: typeof saved?.fixed === 'string' ? saved.fixed : '',
        quantity: Number.isInteger(saved?.quantity) && saved.quantity >= 1 && saved.quantity <= 100
          ? saved.quantity : 10
      };
    } catch {
      return { group: '', fixed: '', quantity: 10 };
    }
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function parseNumberList(raw, label) {
    const text = String(raw || '').trim();
    if (!text) return { valid: true, numbers: [] };
    const tokens = text.split(/[\s,;]+/).filter(Boolean);
    if (tokens.some(token => !/^\d{1,2}$/.test(token))) {
      return { valid: false, error: `Use dezenas individuais em ${label}, separadas por espaço, vírgula ou ponto e vírgula.` };
    }
    const numbers = tokens.map(Number);
    if (numbers.some(number => number < 1 || number > rules.universe)) {
      return { valid: false, error: `As dezenas de ${label} devem estar entre 01 e ${String(rules.universe).padStart(2, '0')}.` };
    }
    if (new Set(numbers).size !== numbers.length) {
      return { valid: false, error: `Há dezenas repetidas em ${label}. Informe cada uma apenas uma vez.` };
    }
    return { valid: true, numbers: numbers.sort((a, b) => a - b) };
  }

  function choose(n, k) {
    if (!Number.isInteger(n) || !Number.isInteger(k) || k < 0 || k > n) return 0;
    const count = Math.min(k, n - k);
    let result = 1;
    for (let index = 1; index <= count; index++) result = result * (n - count + index) / index;
    return Math.round(result);
  }

  function conditionalMinimum(groupSize, fixedCount) {
    // Sob as condições declaradas, o mínimo é max(fixas acertadas, 30 - tamanho do grupo).
    return Math.max(fixedCount, TICKET_SIZE * 2 - groupSize);
  }

  function getInputs() {
    return {
      groupInput: document.querySelector('#closureGroupNumbers'),
      fixedInput: document.querySelector('#closureFixedNumbers'),
      quantityInput: document.querySelector('#closureGameCount')
    };
  }

  function parseCurrentInputs() {
    const { groupInput, fixedInput, quantityInput } = getInputs();
    const groupResult = parseNumberList(groupInput?.value, 'grupo-base');
    if (!groupResult.valid) return { valid: false, error: groupResult.error };
    const fixedResult = parseNumberList(fixedInput?.value, 'dezenas fixas');
    if (!fixedResult.valid) return { valid: false, error: fixedResult.error };
    const quantity = Number(quantityInput?.value);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      return { valid: false, error: 'Informe uma quantidade inteira de jogos entre 1 e 100.' };
    }
    const group = groupResult.numbers;
    const fixed = fixedResult.numbers;
    if (group.length < TICKET_SIZE || group.length > rules.universe) {
      return { valid: false, error: `O grupo-base precisa ter de ${TICKET_SIZE} a ${rules.universe} dezenas distintas.` };
    }
    if (fixed.length > TICKET_SIZE) {
      return { valid: false, error: `Escolha no máximo ${TICKET_SIZE} dezenas fixas.` };
    }
    if (fixed.some(number => !group.includes(number))) {
      return { valid: false, error: 'Todas as dezenas fixas precisam fazer parte do grupo-base.' };
    }
    return { valid: true, group, fixed, quantity };
  }

  function updateSummary() {
    const summary = document.querySelector('#conditionalClosureSummary');
    if (!summary) return;
    const { groupInput, fixedInput } = getInputs();
    if (!String(groupInput?.value || '').trim()) {
      summary.textContent = 'Informe o grupo-base e, se desejar, as dezenas fixas para ver a condição e a garantia mínima.';
      return;
    }
    const parsed = parseCurrentInputs();
    if (!parsed.valid) {
      summary.textContent = parsed.error;
      return;
    }
    const { group, fixed, quantity } = parsed;
    const availableLines = choose(group.length - fixed.length, TICKET_SIZE - fixed.length);
    const minimum = conditionalMinimum(group.length, fixed.length);
    const groupLabel = `${group.length} dezenas no grupo-base`;
    const fixedLabel = fixed.length ? `${fixed.length} fixa${fixed.length === 1 ? '' : 's'}` : 'sem fixas';
    const condition = `Piso condicional: ${minimum} acertos por jogo, se as 15 dezenas sorteadas estiverem no grupo-base e todas as fixas forem sorteadas.`;
    summary.textContent = `${groupLabel} · ${fixedLabel} · ${quantity} jogo${quantity === 1 ? '' : 's'} · ${availableLines.toLocaleString('pt-BR')} combinações distintas possíveis. ${condition} A quantidade de jogos não altera esse piso.`;
  }

  function ensureCard() {
    if (document.querySelector(`#${CARD_ID}`)) return;
    const randomCard = [...document.querySelectorAll('#games .gamegrid section.card')]
      .find(card => card.querySelector('h3')?.textContent.trim() === 'Gerar conjunto aleatório');
    if (!randomCard) return;
    const settings = readSettings();
    const card = document.createElement('section');
    card.className = 'card';
    card.id = CARD_ID;
    card.innerHTML = `
      <div class="card-head">
        <h3>Fechamento condicional</h3>
        <span>Grupo-base + fixas</span>
      </div>
      <p class="muted" style="font-size:10px;margin:0">
        Monte jogos de 15 dezenas usando somente o grupo-base. As dezenas fixas entram em todos os jogos; as demais são selecionadas do restante do grupo.
      </p>
      <div class="game-set-controls" style="grid-template-columns:1fr;margin-top:10px">
        <label class="filter-label" style="max-width:none">Dezenas do grupo-base (15–25)
          <input id="closureGroupNumbers" class="field" type="text" inputmode="numeric" autocomplete="off"
            placeholder="Ex.: 01, 02, 03, …" aria-label="Dezenas do grupo-base" value="${escapeHtml(settings.group)}">
        </label>
        <label class="filter-label" style="max-width:none">Dezenas fixas (0–15; todas devem estar no grupo)
          <input id="closureFixedNumbers" class="field" type="text" inputmode="numeric" autocomplete="off"
            placeholder="Ex.: 01, 02, 03, 04, 05" aria-label="Dezenas fixas" value="${escapeHtml(settings.fixed)}">
        </label>
        <label class="filter-label">Quantidade de jogos
          <input id="closureGameCount" class="field" type="number" min="1" max="100" step="1"
            value="${settings.quantity}" aria-label="Quantidade de jogos do fechamento">
        </label>
      </div>
      <p class="game-set-note">Separe as dezenas por espaço, vírgula ou ponto e vírgula. Exemplo: grupo com 18 dezenas e 5 fixas produz jogos de 15 dezenas dentro do grupo.</p>
      <p id="conditionalClosureSummary" class="game-set-note" aria-live="polite"></p>
      <button type="button" class="btn primary" style="margin-top:9px" data-action="generate-conditional-closure">Gerar fechamento e salvar</button>
      <p class="game-set-note">A condição da garantia é explícita: todas as dezenas sorteadas precisam estar no grupo-base, e todas as fixas precisam sair. Cada jogo é salvo individualmente em “Jogos salvos neste dispositivo”.</p>`;
    randomCard.insertAdjacentElement('beforebegin', card);
    updateSummary();
  }

  function randomSubset(source, count) {
    const pool = [...source];
    for (let index = 0; index < count; index++) {
      const selected = index + Math.floor(Math.random() * (pool.length - index));
      [pool[index], pool[selected]] = [pool[selected], pool[index]];
    }
    return pool.slice(0, count).sort((a, b) => a - b);
  }

  function generateConditionalClosure() {
    const parsed = parseCurrentInputs();
    if (!parsed.valid) { toast(parsed.error); return; }
    const { group, fixed, quantity } = parsed;
    const variablePool = group.filter(number => !fixed.includes(number));
    const variablePicks = TICKET_SIZE - fixed.length;
    const possibleLines = choose(variablePool.length, variablePicks);
    if (!possibleLines) {
      toast('Não há combinações válidas para essa configuração de grupo e fixas.');
      return;
    }

    const used = new Set(data.games
      .filter(game => Array.isArray(game.dezenas) && game.dezenas.length === TICKET_SIZE)
      .map(game => game.dezenas.map(Number).sort((a, b) => a - b).join('-')));
    const usedEligible = new Set([...used].filter(key => {
      const line = key.split('-').map(Number);
      return line.length === TICKET_SIZE && line.every(number => group.includes(number))
        && fixed.every(number => line.includes(number));
    }));
    const remaining = possibleLines - usedEligible.size;
    if (quantity > remaining) {
      toast(`Esta configuração permite ${possibleLines.toLocaleString('pt-BR')} combinações; ${usedEligible.size.toLocaleString('pt-BR')} já estão salvas. Reduza a quantidade para no máximo ${remaining.toLocaleString('pt-BR')}.`);
      return;
    }

    const generated = [];
    const stamp = new Date().toLocaleString('pt-BR');
    const groupText = group.map(number => String(number).padStart(2, '0')).join(' ');
    const fixedText = fixed.length ? fixed.map(number => String(number).padStart(2, '0')).join(' ') : 'nenhuma';
    const minimum = conditionalMinimum(group.length, fixed.length);
    const observation = `Fechamento condicional · grupo-base (${group.length}): ${groupText} · fixas: ${fixedText} · garantia mínima condicional: ${minimum} acertos se as 15 sorteadas estiverem no grupo e todas as fixas forem sorteadas.`;
    let attempts = 0;
    const maxAttempts = Math.max(2000, Math.min(500000, quantity * Math.max(100, Math.min(5000, remaining))));
    while (generated.length < quantity && attempts < maxAttempts) {
      attempts++;
      const dezenas = [...fixed, ...randomSubset(variablePool, variablePicks)].sort((a, b) => a - b);
      const key = dezenas.join('-');
      if (used.has(key)) continue;
      used.add(key);
      generated.push({
        id: crypto.randomUUID?.() || `${Date.now()}-${generated.length}-${Math.random()}`,
        nome: `Fechamento condicional · ${stamp} · jogo ${String(generated.length + 1).padStart(2, '0')}`,
        observacao: observation,
        dezenas,
        updatedAt: new Date().toISOString()
      });
    }
    if (generated.length !== quantity) {
      toast('Não foi possível completar o fechamento sem repetir jogos. Nenhum jogo foi salvo.');
      return;
    }

    const previous = data.games;
    data.games = [...data.games, ...generated];
    try { saveLocal(); }
    catch {
      data.games = previous;
      toast('Não foi possível salvar os jogos neste dispositivo. Libere espaço no navegador e tente novamente.');
      return;
    }
    render();
    toast(`${generated.length} jogos do fechamento condicional foram gerados e salvos individualmente.`);
  }

  document.addEventListener('input', event => {
    if (!['closureGroupNumbers', 'closureFixedNumbers', 'closureGameCount'].includes(event.target.id)) return;
    const { groupInput, fixedInput, quantityInput } = getInputs();
    const quantity = Number(quantityInput?.value);
    const settings = {
      group: groupInput?.value || '',
      fixed: fixedInput?.value || '',
      quantity: Number.isInteger(quantity) && quantity >= 1 && quantity <= 100 ? quantity : 10
    };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch {}
    updateSummary();
  });

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-action="generate-conditional-closure"]');
    if (!button) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    generateConditionalClosure();
  }, true);

  const games = document.querySelector('#games');
  if (games) {
    const observer = new MutationObserver(ensureCard);
    observer.observe(games, { childList: true, subtree: true });
    ensureCard();
  }
})();
