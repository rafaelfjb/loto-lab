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
    const coverageMode = availableLines <= 512 ? 'cálculo exato da cobertura' : 'estimativa de cobertura por amostragem';
    summary.textContent = `${groupLabel} · ${fixedLabel} · ${quantity} jogo${quantity === 1 ? '' : 's'} · ${availableLines.toLocaleString('pt-BR')} combinações distintas possíveis. ${condition} Otimização equilibrada: 13+, 14+ e 15+ com pesos iguais; ${coverageMode}.`;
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
        Monte jogos distintos de 15 dezenas com cobertura otimizada. O algoritmo dá o mesmo peso aos cenários de 13+, 14+ e 15 pontos, mantendo a garantia condicional.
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
      <button type="button" class="btn primary" style="margin-top:9px" data-action="generate-conditional-closure">Gerar fechamento otimizado e salvar</button>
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

  function enumerateCombinations(source, count, limit = Infinity) {
    const results = [];
    const current = [];
    function visit(start) {
      if (current.length === count) {
        results.push([...current]);
        return results.length >= limit;
      }
      const stillNeeded = count - current.length;
      for (let index = start; index <= source.length - stillNeeded; index++) {
        current.push(source[index]);
        if (visit(index + 1)) return true;
        current.pop();
      }
      return false;
    }
    if (count === 0) return [[]];
    visit(0);
    return results;
  }

  function randomUniqueCombinations(source, count, target, excludedKeys = new Set()) {
    const results = [];
    const keys = new Set();
    const maxAttempts = Math.max(5000, target * 100);
    let attempts = 0;
    while (results.length < target && attempts < maxAttempts) {
      attempts++;
      const combination = randomSubset(source, count);
      const key = combination.join('-');
      if (keys.has(key) || excludedKeys.has(key)) continue;
      keys.add(key);
      results.push(combination);
    }
    return results;
  }

  function overlapCount(left, right) {
    let count = 0;
    let first = 0;
    let second = 0;
    while (first < left.length && second < right.length) {
      if (left[first] === right[second]) { count++; first++; second++; }
      else if (left[first] < right[second]) first++;
      else second++;
    }
    return count;
  }

  function optimizeBalancedCoverage(candidates, scenarios, gameCount, baseHits) {
    const scenarioCount = scenarios.length;
    const overlaps = new Uint8Array(candidates.length * scenarioCount);
    for (let candidateIndex = 0; candidateIndex < candidates.length; candidateIndex++) {
      const omittedByTicket = candidates[candidateIndex].omitted;
      const row = candidateIndex * scenarioCount;
      for (let scenarioIndex = 0; scenarioIndex < scenarioCount; scenarioIndex++) {
        overlaps[row + scenarioIndex] = overlapCount(omittedByTicket, scenarios[scenarioIndex]);
      }
    }

    const bestOverlap = new Uint8Array(scenarioCount);
    const selectedIndexes = [];
    const selectedSet = new Set();
    const thresholds = [13, 14, 15].map(score => Math.max(0, score - baseHits));
    while (selectedIndexes.length < gameCount) {
      let winner = -1;
      let winnerGain = -1;
      let tied = [];
      for (let candidateIndex = 0; candidateIndex < candidates.length; candidateIndex++) {
        if (selectedSet.has(candidateIndex)) continue;
        const row = candidateIndex * scenarioCount;
        let gain = 0;
        for (let scenarioIndex = 0; scenarioIndex < scenarioCount; scenarioIndex++) {
          const previous = bestOverlap[scenarioIndex];
          const next = overlaps[row + scenarioIndex];
          if (next <= previous) continue;
          for (const threshold of thresholds) {
            if (previous < threshold && next >= threshold) gain++;
          }
        }
        if (gain > winnerGain) { winner = candidateIndex; winnerGain = gain; tied = [candidateIndex]; }
        else if (gain === winnerGain) tied.push(candidateIndex);
      }
      if (winner < 0) break;
      if (tied.length > 1) winner = tied[Math.floor(Math.random() * tied.length)];
      selectedSet.add(winner);
      selectedIndexes.push(winner);
      const row = winner * scenarioCount;
      for (let scenarioIndex = 0; scenarioIndex < scenarioCount; scenarioIndex++) {
        if (overlaps[row + scenarioIndex] > bestOverlap[scenarioIndex]) {
          bestOverlap[scenarioIndex] = overlaps[row + scenarioIndex];
        }
      }
    }

    const coverage = [13, 14, 15].map(score => {
      const requiredOverlap = Math.max(0, score - baseHits);
      let count = 0;
      for (let index = 0; index < scenarioCount; index++) {
        if (bestOverlap[index] >= requiredOverlap) count++;
      }
      return { score, count, percent: scenarioCount ? count / scenarioCount * 100 : 0 };
    });
    return { selected: selectedIndexes.map(index => candidates[index]), coverage, scenarioCount };
  }

  function formatCoverage(coverage) {
    return coverage.map(item => `${item.score}+ ${item.percent.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}% (${item.count.toLocaleString('pt-BR')})`).join(' · ');
  }

  function generateConditionalClosure() {
    const parsed = parseCurrentInputs();
    if (!parsed.valid) { toast(parsed.error); return; }
    const { group, fixed, quantity } = parsed;
    const variablePool = group.filter(number => !fixed.includes(number));
    const omittedCount = group.length - TICKET_SIZE;
    const possibleLines = choose(variablePool.length, omittedCount);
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

    const exact = possibleLines <= 512;
    const candidateTarget = Math.min(remaining, exact ? possibleLines : Math.max(512, quantity * 8));
    const usedOmissionKeys = new Set();
    for (const key of usedEligible) {
      const lineSet = new Set(key.split('-').map(Number));
      usedOmissionKeys.add(variablePool.filter(number => !lineSet.has(number)).join('-'));
    }
    let omissions = exact
      ? enumerateCombinations(variablePool, omittedCount)
      : randomUniqueCombinations(variablePool, omittedCount, candidateTarget, usedOmissionKeys);
    if (exact) omissions = omissions.filter(item => !usedOmissionKeys.has(item.join('-')));
    if (omissions.length < quantity) {
      toast('Não foi possível montar candidatos suficientes sem repetir jogos já salvos. Nenhum jogo foi salvo.');
      return;
    }

    const candidates = omissions.map(omitted => ({
      omitted,
      dezenas: [...fixed, ...variablePool.filter(number => !omitted.includes(number))].sort((a, b) => a - b)
    }));
    const scenarioTarget = exact ? possibleLines : Math.min(possibleLines, 2048);
    const scenarios = exact
      ? enumerateCombinations(variablePool, omittedCount)
      : randomUniqueCombinations(variablePool, omittedCount, scenarioTarget);
    if (!scenarios.length) {
      toast('Não foi possível avaliar os cenários condicionais. Nenhum jogo foi salvo.');
      return;
    }

    const optimization = optimizeBalancedCoverage(candidates, scenarios, quantity, 30 - group.length);
    if (optimization.selected.length !== quantity) {
      toast('Não foi possível completar o fechamento otimizado. Nenhum jogo foi salvo.');
      return;
    }

    const stamp = new Date().toLocaleString('pt-BR');
    const groupText = group.map(number => String(number).padStart(2, '0')).join(' ');
    const fixedText = fixed.length ? fixed.map(number => String(number).padStart(2, '0')).join(' ') : 'nenhuma';
    const minimum = conditionalMinimum(group.length, fixed.length);
    const coverageLabel = exact ? 'cobertura exata' : `estimativa em amostra de ${optimization.scenarioCount.toLocaleString('pt-BR')} cenários`;
    const coverageText = formatCoverage(optimization.coverage);
    const observation = `Fechamento condicional otimizado · grupo-base (${group.length}): ${groupText} · fixas: ${fixedText} · garantia mínima condicional: ${minimum} acertos se as 15 sorteadas estiverem no grupo e todas as fixas forem sorteadas. Otimização equilibrada, pesos iguais para 13+, 14+ e 15+ · ${coverageLabel}: ${coverageText}.`;
    const generated = optimization.selected.map((candidate, index) => ({
      id: crypto.randomUUID?.() || `${Date.now()}-${index}-${Math.random()}`,
      nome: `Fechamento otimizado · ${stamp} · jogo ${String(index + 1).padStart(2, '0')}`,
      observacao: observation,
      dezenas: candidate.dezenas,
      updatedAt: new Date().toISOString()
    }));

    const previous = data.games;
    data.games = [...data.games, ...generated];
    try { saveLocal(); }
    catch {
      data.games = previous;
      toast('Não foi possível salvar os jogos neste dispositivo. Libere espaço no navegador e tente novamente.');
      return;
    }
    render();
    toast(`${generated.length} jogos otimizados e salvos. ${coverageLabel}: ${coverageText}.`);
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
