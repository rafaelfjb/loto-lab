(() => {
  'use strict';

  const STORAGE_KEY = 'lotolab.stats-range.v1';
  let rangeState = null;
  let sumFilterState = null;
  let parityFilterState = null;
  let borderCenterFilterState = null;
  let verticalFilterState = null;
  let blockRunFilterState = null;

  function availableDraws() {
    const select = document.querySelector('#games #drawSelect');
    if (!select) return [];
    return [...select.options]
      .map(option => Number(option.value))
      .filter(number => Number.isInteger(number) && number > 0)
      .filter((number, index, all) => all.indexOf(number) === index)
      .sort((a, b) => a - b);
  }

  function savedRange(min, max) {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (Number.isInteger(value?.start) && Number.isInteger(value?.end)) {
        return {
          start: Math.min(max, Math.max(min, value.start)),
          end: Math.min(max, Math.max(min, value.end))
        };
      }
    } catch {}
    return { start: min, end: max };
  }

  function ensureCard() {
    const existing = document.querySelector('#statsRangeCard');
    if (existing) return existing;
    const randomCard = [...document.querySelectorAll('#games .gamegrid section.card')]
      .find(card => card.querySelector('h3')?.textContent.trim() === 'Gerar conjunto aleatório');
    if (!randomCard) return null;
    const card = document.createElement('section');
    card.className = 'card';
    card.id = 'statsRangeCard';
    card.innerHTML = `
      <div class="card-head">
        <h3>Intervalo de concursos para as estatísticas</h3>
        <span id="statsRangeCount">—</span>
      </div>
      <p class="muted" style="font-size:10px;margin:0">
        Defina o período histórico que será usado pelos filtros estatísticos da geração.
        O concurso final começa no último resultado disponível. Só entram no cálculo os concursos carregados dentro do intervalo.
      </p>
      <div class="game-set-controls" style="grid-template-columns:repeat(2,minmax(0,1fr))">
        <label class="filter-label">Concurso inicial
          <input id="statsRangeStart" class="field" type="number" inputmode="numeric" step="1" aria-label="Concurso inicial do intervalo estatístico">
        </label>
        <label class="filter-label">Concurso final
          <input id="statsRangeEnd" class="field" type="number" inputmode="numeric" step="1" aria-label="Concurso final do intervalo estatístico">
        </label>
      </div>
      <label class="filter-label" style="max-width:320px;margin-top:10px">Estratégia de geração
        <select id="statsRangePreset" class="field" aria-label="Estratégia de geração de jogos">
          <option value="random">Aleatório, sem filtros estatísticos</option>
          <option value="balanced">Equilibrado · perfil histórico</option>
          <option value="typical-sum">Soma típica · faixa histórica</option>
          <option value="overdue">Atrasadas · maior tempo sem sair</option>
          <option value="frequency-delay">Frequência + atraso · perfil do período</option>
        </select>
      </label>
      <p id="statsRangePresetNote" class="game-set-note">Equilibrado aplica filtros de soma, pares, borda/centro e faixas verticais conforme o perfil histórico. Soma típica filtra apenas pela faixa histórica de soma. Jogos com mais de 15 dezenas têm as faixas ajustadas proporcionalmente.</p>
      <label class="filter-label" style="max-width:320px;margin-top:10px">Dezenas mantidas do último sorteio
        <input id="statsLastDrawBaseCount" class="field" type="number" min="0" max="15" step="1" inputmode="numeric" aria-label="Quantidade de dezenas a manter do último sorteio">
      </label>
      <p id="statsLastDrawBaseSummary" class="game-set-note" aria-live="polite">0 desativa esta opção. Quando ativa, mantém exatamente a quantidade escolhida do último sorteio e completa com dezenas de fora dele conforme a estratégia selecionada.</p>
      <div class="game-set-controls" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:10px">
        <label class="filter-label" style="grid-column:1/-1">Filtro de soma adicional
          <select id="statsSumFilterMode" class="field" aria-label="Modo do filtro de soma">
            <option value="off">Desativado</option>
            <option value="typical">Faixa típica do período · percentis 5–95%</option>
            <option value="manual">Faixa manual</option>
          </select>
        </label>
        <div id="statsSumManualFields" style="display:none;grid-column:1/-1;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
          <label class="filter-label">Soma mínima
            <input id="statsSumMin" class="field" type="number" step="1" inputmode="numeric" aria-label="Soma mínima permitida">
          </label>
          <label class="filter-label">Soma máxima
            <input id="statsSumMax" class="field" type="number" step="1" inputmode="numeric" aria-label="Soma máxima permitida">
          </label>
        </div>
      </div>
      <p id="statsSumFilterSummary" class="game-set-note" aria-live="polite">O filtro adicional pode ser combinado com qualquer estratégia.</p>
      <div class="game-set-controls" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:10px">
        <label class="filter-label" style="grid-column:1/-1">Filtro de pares e ímpares
          <select id="statsParityFilterMode" class="field" aria-label="Modo do filtro de pares e ímpares">
            <option value="off">Desativado</option>
            <option value="typical">Faixa típica do período · percentis 5–95%</option>
            <option value="manual">Faixa manual de pares</option>
          </select>
        </label>
        <div id="statsParityManualFields" style="display:none;grid-column:1/-1;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
          <label class="filter-label">Mínimo de pares
            <input id="statsParityMin" class="field" type="number" step="1" inputmode="numeric" aria-label="Quantidade mínima de pares">
          </label>
          <label class="filter-label">Máximo de pares
            <input id="statsParityMax" class="field" type="number" step="1" inputmode="numeric" aria-label="Quantidade máxima de pares">
          </label>
        </div>
      </div>
      <p id="statsParityFilterSummary" class="game-set-note" aria-live="polite">O filtro pode ser combinado com qualquer estratégia; ímpares são complementares ao total de dezenas. Ele descreve o histórico e não aumenta a probabilidade de acerto.</p>
      <div class="game-set-controls" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:10px">
        <label class="filter-label" style="grid-column:1/-1">Filtro de borda e centro
          <select id="statsBorderCenterFilterMode" class="field" aria-label="Modo do filtro de borda e centro">
            <option value="off">Desativado</option>
            <option value="typical">Faixa típica do período · percentis 5–95%</option>
            <option value="manual">Faixa manual de dezenas na borda</option>
          </select>
        </label>
        <div id="statsBorderCenterManualFields" style="display:none;grid-column:1/-1;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">
          <label class="filter-label">Mínimo na borda
            <input id="statsBorderCenterMin" class="field" type="number" step="1" inputmode="numeric" aria-label="Quantidade mínima de dezenas na borda">
          </label>
          <label class="filter-label">Máximo na borda
            <input id="statsBorderCenterMax" class="field" type="number" step="1" inputmode="numeric" aria-label="Quantidade máxima de dezenas na borda">
          </label>
        </div>
      </div>
      <p id="statsBorderCenterFilterSummary" class="game-set-note" aria-live="polite">As dezenas no centro são complementares às dezenas na borda. Este filtro descreve o histórico e não aumenta a probabilidade de acerto.</p>
      <div class="game-set-controls" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:10px">
        <label class="filter-label" style="grid-column:1/-1">Filtro de faixas verticais
          <select id="statsVerticalFilterMode" class="field" aria-label="Modo do filtro de faixas verticais">
            <option value="off">Desativado</option>
            <option value="typical">Faixa típica do período · percentis 5–95%</option>
            <option value="manual">Faixas manuais por coluna</option>
          </select>
        </label>
        <div id="statsVerticalManualFields" style="display:none;grid-column:1/-1;gap:8px"></div>
      </div>
      <p id="statsVerticalFilterSummary" class="game-set-note" aria-live="polite">Defina a quantidade permitida em cada coluna vertical. Este filtro descreve o histórico e não aumenta a probabilidade de acerto.</p>
      <div class="game-set-controls" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-top:10px">
        <label class="filter-label" style="grid-column:1/-1">Filtro de blocos consecutivos máximos
          <select id="statsBlockRunFilterMode" class="field" aria-label="Modo do filtro de blocos consecutivos máximos">
            <option value="off">Desativado</option>
            <option value="typical">Faixa típica do período · percentis 5–95%</option>
            <option value="manual">Faixas manuais por tamanho do bloco</option>
          </select>
        </label>
        <div id="statsBlockRunManualFields" style="display:none;grid-column:1/-1;gap:6px"></div>
      </div>
      <p id="statsBlockRunFilterSummary" class="game-set-note" aria-live="polite">Filtre cada jogo pelo número de blocos máximos: isolados, duplas, ternos, quadras, quinas e blocos maiores. Um bloco não é desmembrado.</p>
      <p id="statsRangeSummary" class="game-set-note" aria-live="polite"></p>`;
    randomCard.insertAdjacentElement('beforebegin', card);
    return card;
  }

  function refresh() {
    const card = ensureCard();
    if (!card) return;
    const startInput = card.querySelector('#statsRangeStart');
    const endInput = card.querySelector('#statsRangeEnd');
    const countLabel = card.querySelector('#statsRangeCount');
    const summary = card.querySelector('#statsRangeSummary');
    const draws = availableDraws();

    if (!draws.length) {
      startInput.disabled = true;
      endInput.disabled = true;
      card.querySelector('#statsRangePreset').disabled = true;
      startInput.value = '';
      endInput.value = '';
      startInput.removeAttribute('min');
      startInput.removeAttribute('max');
      endInput.removeAttribute('min');
      endInput.removeAttribute('max');
      if (countLabel.textContent !== '0 concursos') countLabel.textContent = '0 concursos';
      if (summary.textContent !== 'Carregue resultados para escolher um intervalo.') {
        summary.textContent = 'Carregue resultados para escolher um intervalo.';
      }
      refreshSumFilter();
      refreshParityFilter();
      refreshBorderCenterFilter();
      refreshVerticalFilter();
      refreshBlockRunFilter();
      refreshLatestDrawBase();
      return;
    }

    const min = draws[0];
    const max = draws.at(-1);
    startInput.min = endInput.min = String(min);
    startInput.max = endInput.max = String(max);
    startInput.disabled = endInput.disabled = false;
    const preset = card.querySelector('#statsRangePreset');
    preset.disabled = false;
    preset.value = savedPreset();
    refreshPresetNote();

    if (!rangeState || rangeState.start < min || rangeState.start > max || rangeState.end < min || rangeState.end > max) {
      rangeState = savedRange(min, max);
    }
    if (rangeState.start > rangeState.end) rangeState = { start: min, end: max };
    startInput.value = String(rangeState.start);
    endInput.value = String(rangeState.end);

    const count = draws.filter(number => number >= rangeState.start && number <= rangeState.end).length;
    const label = `${count} ${count === 1 ? 'concurso disponível' : 'concursos disponíveis'}`;
    const text = `Intervalo selecionado: #${rangeState.start}–#${rangeState.end} · ${count} concursos carregados.`;
    if (countLabel.textContent !== label) countLabel.textContent = label;
    if (summary.textContent !== text) summary.textContent = text;
    refreshSumFilter();
    refreshParityFilter();
    refreshBorderCenterFilter();
    refreshVerticalFilter();
    refreshBlockRunFilter();
    refreshLatestDrawBase();
  }

  const PRESET_STORAGE_KEY = 'lotolab.stats-preset.v1';

  const SUM_FILTER_STORAGE_KEY = 'lotolab.stats-sum-filter.v1';

  function savedSumFilter() {
    try {
      const value = JSON.parse(localStorage.getItem(SUM_FILTER_STORAGE_KEY) || 'null');
      const mode = ['typical', 'manual'].includes(value?.mode) ? value.mode : 'off';
      return {
        mode,
        min: Number.isInteger(value?.min) ? value.min : null,
        max: Number.isInteger(value?.max) ? value.max : null
      };
    } catch { return { mode: 'off', min: null, max: null }; }
  }

  function sumFilterSettings() {
    if (!sumFilterState) sumFilterState = savedSumFilter();
    return sumFilterState;
  }

  function sumBoundsForSize(size) {
    return {
      min: size * (size + 1) / 2,
      max: size * (2 * rules.universe - size + 1) / 2
    };
  }

  function refreshSumFilter() {
    const modeInput = document.querySelector('#statsSumFilterMode');
    const minInput = document.querySelector('#statsSumMin');
    const maxInput = document.querySelector('#statsSumMax');
    const fields = document.querySelector('#statsSumManualFields');
    const summary = document.querySelector('#statsSumFilterSummary');
    if (!modeInput || !summary) return;
    const settings = sumFilterSettings();
    const size = Number(document.querySelector('#gameSetSize')?.value) || rules.drawCount;
    const possible = sumBoundsForSize(size);
    modeInput.value = settings.mode;
    if (fields) fields.style.display = settings.mode === 'manual' ? 'grid' : 'none';
    if (minInput && maxInput) {
      minInput.min = maxInput.min = String(possible.min);
      minInput.max = maxInput.max = String(possible.max);
      const min = Math.min(possible.max, Math.max(possible.min, settings.min ?? possible.min));
      const max = Math.min(possible.max, Math.max(possible.min, settings.max ?? possible.max));
      minInput.value = String(min);
      maxInput.value = String(Math.max(min, max));
    }
    let text;
    if (settings.mode === 'manual') {
      const minimum = minInput?.value || possible.min;
      const maximum = maxInput?.value || possible.max;
      text = `Faixa manual: soma ${minimum}–${maximum}. Para ${size} dezenas, os limites possíveis são ${possible.min}–${possible.max}.`;
    } else if (settings.mode === 'typical') {
      const draws = selectedIntervalDraws();
      if (!draws.length) text = 'Selecione um intervalo com concursos carregados para calcular a faixa típica de soma.';
      else {
        const scale = size / rules.drawCount;
        const sums = draws.map(draw => draw.dezenas.reduce((total, n) => total + Number(n), 0));
        const bounds = profileBounds(sums, scale, possible.min, possible.max);
        text = `Faixa típica aplicada: soma ${bounds.min}–${bounds.max} (percentis 5–95% dos concursos #${draws[0].numero}–#${draws.at(-1).numero}).`;
      }
    } else {
      text = 'Filtro adicional desativado. Presets estatísticos ainda aplicam seus próprios critérios.';
    }
    if (summary.textContent !== text) summary.textContent = text;
  }

  function resolveSumFilter(draws, size) {
    const mode = sumFilterSettings().mode;
    if (mode === 'off') return { valid: true, mode, bounds: null };
    const possible = sumBoundsForSize(size);
    if (mode === 'manual') {
      const minInput = document.querySelector('#statsSumMin');
      const maxInput = document.querySelector('#statsSumMax');
      const minText = minInput ? minInput.value : sumFilterSettings().min;
      const maxText = maxInput ? maxInput.value : sumFilterSettings().max;
      const min = minText === '' || minText == null ? NaN : Number(minText);
      const max = maxText === '' || maxText == null ? NaN : Number(maxText);
      if (!Number.isInteger(min) || !Number.isInteger(max) || min < possible.min || max > possible.max || min > max) {
        return { valid: false, error: `Informe uma faixa de soma inteira entre ${possible.min} e ${possible.max}, com mínimo menor ou igual ao máximo.` };
      }
      return { valid: true, mode, bounds: { min, max } };
    }
    if (!draws.length) return { valid: false, error: 'Não há concursos válidos carregados no intervalo para calcular a faixa típica de soma.' };
    const scale = size / rules.drawCount;
    const sums = draws.map(draw => draw.dezenas.reduce((total, n) => total + Number(n), 0));
    return { valid: true, mode, bounds: profileBounds(sums, scale, possible.min, possible.max) };
  }

  function sumFilterMatches(total, filter) {
    return !filter?.bounds || (total >= filter.bounds.min && total <= filter.bounds.max);
  }

  function sumFilterAnnotation(filter) {
    if (!filter || filter.mode === 'off' || !filter.bounds) return '';
    const label = filter.mode === 'manual' ? 'manual' : 'típica do período (percentis 5–95%)';
    return `Filtro adicional de soma ${label}: ${filter.bounds.min}–${filter.bounds.max}.`;
  }

  function appendSumFilterAnnotation(observation, filter) {
    const annotation = sumFilterAnnotation(filter);
    return annotation ? `${observation} ${annotation}` : observation;
  }

  function saveSumFilterFromInputs() {
    const mode = document.querySelector('#statsSumFilterMode')?.value;
    const minText = document.querySelector('#statsSumMin')?.value;
    const maxText = document.querySelector('#statsSumMax')?.value;
    sumFilterState = {
      mode: ['typical', 'manual'].includes(mode) ? mode : 'off',
      min: minText !== '' && Number.isInteger(Number(minText)) ? Number(minText) : null,
      max: maxText !== '' && Number.isInteger(Number(maxText)) ? Number(maxText) : null
    };
    try { localStorage.setItem(SUM_FILTER_STORAGE_KEY, JSON.stringify(sumFilterState)); } catch {}
    refreshSumFilter();
  }


  const PARITY_FILTER_STORAGE_KEY = 'lotolab.stats-parity-filter.v1';

  function savedParityFilter() {
    try {
      const value = JSON.parse(localStorage.getItem(PARITY_FILTER_STORAGE_KEY) || 'null');
      const mode = ['typical', 'manual'].includes(value?.mode) ? value.mode : 'off';
      return {
        mode,
        min: Number.isInteger(value?.min) ? value.min : null,
        max: Number.isInteger(value?.max) ? value.max : null
      };
    } catch { return { mode: 'off', min: null, max: null }; }
  }

  function parityFilterSettings() {
    if (!parityFilterState) parityFilterState = savedParityFilter();
    return parityFilterState;
  }

  function parityBoundsForSize(size) {
    const evenNumbers = Math.floor(rules.universe / 2);
    const oddNumbers = rules.universe - evenNumbers;
    return { min: Math.max(0, size - oddNumbers), max: Math.min(size, evenNumbers) };
  }

  function refreshParityFilter() {
    const modeInput = document.querySelector('#statsParityFilterMode');
    const minInput = document.querySelector('#statsParityMin');
    const maxInput = document.querySelector('#statsParityMax');
    const fields = document.querySelector('#statsParityManualFields');
    const summary = document.querySelector('#statsParityFilterSummary');
    if (!modeInput || !summary) return;
    const settings = parityFilterSettings();
    const size = Number(document.querySelector('#gameSetSize')?.value) || rules.drawCount;
    const possible = parityBoundsForSize(size);
    modeInput.value = settings.mode;
    if (fields) fields.style.display = settings.mode === 'manual' ? 'grid' : 'none';
    if (minInput && maxInput) {
      minInput.min = maxInput.min = String(possible.min);
      minInput.max = maxInput.max = String(possible.max);
      const min = Math.min(possible.max, Math.max(possible.min, settings.min ?? possible.min));
      const max = Math.min(possible.max, Math.max(possible.min, settings.max ?? possible.max));
      minInput.value = String(min);
      maxInput.value = String(Math.max(min, max));
    }
    let text;
    if (settings.mode === 'manual') {
      const minimum = Number(minInput?.value ?? possible.min);
      const maximum = Number(maxInput?.value ?? possible.max);
      text = `Faixa manual: ${minimum}–${maximum} pares (equivale a ${size - maximum}–${size - minimum} ímpares). Para ${size} dezenas, são possíveis ${possible.min}–${possible.max} pares.`;
    } else if (settings.mode === 'typical') {
      const draws = selectedIntervalDraws();
      if (!draws.length) text = 'Selecione um intervalo com concursos carregados para calcular a faixa típica de pares e ímpares.';
      else {
        const scale = size / rules.drawCount;
        const evens = draws.map(draw => draw.dezenas.filter(number => Number(number) % 2 === 0).length);
        const bounds = profileBounds(evens, scale, possible.min, possible.max);
        text = `Faixa típica aplicada: ${bounds.min}–${bounds.max} pares (equivale a ${size - bounds.max}–${size - bounds.min} ímpares), percentis 5–95% dos concursos #${draws[0].numero}–#${draws.at(-1).numero}.`;
      }
    } else {
      text = 'Filtro de pares e ímpares desativado.';
    }
    if (summary.textContent !== text) summary.textContent = text;
  }

  function resolveParityFilter(draws, size) {
    const mode = parityFilterSettings().mode;
    if (mode === 'off') return { valid: true, mode, bounds: null };
    const possible = parityBoundsForSize(size);
    if (mode === 'manual') {
      const minInput = document.querySelector('#statsParityMin');
      const maxInput = document.querySelector('#statsParityMax');
      const minText = minInput ? minInput.value : parityFilterSettings().min;
      const maxText = maxInput ? maxInput.value : parityFilterSettings().max;
      const min = minText === '' || minText == null ? NaN : Number(minText);
      const max = maxText === '' || maxText == null ? NaN : Number(maxText);
      if (!Number.isInteger(min) || !Number.isInteger(max) || min < possible.min || max > possible.max || min > max) {
        return { valid: false, error: `Informe uma faixa inteira de pares entre ${possible.min} e ${possible.max}, com mínimo menor ou igual ao máximo.` };
      }
      return { valid: true, mode, bounds: { min, max } };
    }
    if (!draws.length) return { valid: false, error: 'Não há concursos válidos carregados no intervalo para calcular a faixa típica de pares e ímpares.' };
    const scale = size / rules.drawCount;
    const evens = draws.map(draw => draw.dezenas.filter(number => Number(number) % 2 === 0).length);
    return { valid: true, mode, bounds: profileBounds(evens, scale, possible.min, possible.max) };
  }

  function parityFilterMatches(numbers, filter) {
    if (!filter?.bounds) return true;
    const evenCount = numbers.filter(number => number % 2 === 0).length;
    return evenCount >= filter.bounds.min && evenCount <= filter.bounds.max;
  }

  function parityFilterAnnotation(filter, size) {
    if (!filter || filter.mode === 'off' || !filter.bounds) return '';
    const label = filter.mode === 'manual' ? 'manual' : 'típica do período (percentis 5–95%)';
    return `Filtro par/ímpar ${label}: ${filter.bounds.min}–${filter.bounds.max} pares e ${size - filter.bounds.max}–${size - filter.bounds.min} ímpares.`;
  }

  function appendParityFilterAnnotation(observation, filter, size) {
    const annotation = parityFilterAnnotation(filter, size);
    return annotation ? `${observation} ${annotation}` : observation;
  }

  function saveParityFilterFromInputs() {
    const mode = document.querySelector('#statsParityFilterMode')?.value;
    const minText = document.querySelector('#statsParityMin')?.value;
    const maxText = document.querySelector('#statsParityMax')?.value;
    parityFilterState = {
      mode: ['typical', 'manual'].includes(mode) ? mode : 'off',
      min: minText !== '' && Number.isInteger(Number(minText)) ? Number(minText) : null,
      max: maxText !== '' && Number.isInteger(Number(maxText)) ? Number(maxText) : null
    };
    try { localStorage.setItem(PARITY_FILTER_STORAGE_KEY, JSON.stringify(parityFilterState)); } catch {}
    refreshParityFilter();
  }

  const BORDER_CENTER_FILTER_STORAGE_KEY = 'lotolab.stats-border-center-filter.v1';

  function savedBorderCenterFilter() {
    try {
      const value = JSON.parse(localStorage.getItem(BORDER_CENTER_FILTER_STORAGE_KEY) || 'null');
      const mode = ['typical', 'manual'].includes(value?.mode) ? value.mode : 'off';
      return {
        mode,
        min: Number.isInteger(value?.min) ? value.min : null,
        max: Number.isInteger(value?.max) ? value.max : null
      };
    } catch { return { mode: 'off', min: null, max: null }; }
  }

  function borderCenterFilterSettings() {
    if (!borderCenterFilterState) borderCenterFilterState = savedBorderCenterFilter();
    return borderCenterFilterState;
  }

  function borderCenterBoundsForSize(size) {
    const borderSlots = Array.from({ length: rules.universe }, (_, index) => index + 1)
      .filter(isBorderNumber).length;
    const centerSlots = rules.universe - borderSlots;
    return { min: Math.max(0, size - centerSlots), max: Math.min(size, borderSlots), borderSlots, centerSlots };
  }

  function refreshBorderCenterFilter() {
    const modeInput = document.querySelector('#statsBorderCenterFilterMode');
    const minInput = document.querySelector('#statsBorderCenterMin');
    const maxInput = document.querySelector('#statsBorderCenterMax');
    const fields = document.querySelector('#statsBorderCenterManualFields');
    const summary = document.querySelector('#statsBorderCenterFilterSummary');
    if (!modeInput || !summary) return;
    const settings = borderCenterFilterSettings();
    const size = Number(document.querySelector('#gameSetSize')?.value) || rules.drawCount;
    const possible = borderCenterBoundsForSize(size);
    modeInput.value = settings.mode;
    if (fields) fields.style.display = settings.mode === 'manual' ? 'grid' : 'none';
    if (minInput && maxInput) {
      minInput.min = maxInput.min = String(possible.min);
      minInput.max = maxInput.max = String(possible.max);
      const min = Math.min(possible.max, Math.max(possible.min, settings.min ?? possible.min));
      const max = Math.min(possible.max, Math.max(possible.min, settings.max ?? possible.max));
      minInput.value = String(min);
      maxInput.value = String(Math.max(min, max));
    }
    let text;
    if (settings.mode === 'manual') {
      const minimum = Number(minInput?.value ?? possible.min);
      const maximum = Number(maxInput?.value ?? possible.max);
      text = `Faixa manual: ${minimum}–${maximum} dezenas na borda (equivale a ${size - maximum}–${size - minimum} no centro). Para ${size} dezenas, são possíveis ${possible.min}–${possible.max} na borda.`;
    } else if (settings.mode === 'typical') {
      const draws = selectedIntervalDraws();
      if (!draws.length) text = 'Selecione um intervalo com concursos carregados para calcular a faixa típica de borda e centro.';
      else {
        const scale = size / rules.drawCount;
        const borders = draws.map(draw => draw.dezenas.filter(number => isBorderNumber(Number(number))).length);
        const bounds = profileBounds(borders, scale, possible.min, possible.max);
        text = `Faixa típica aplicada: ${bounds.min}–${bounds.max} dezenas na borda (equivale a ${size - bounds.max}–${size - bounds.min} no centro), percentis 5–95% dos concursos #${draws[0].numero}–#${draws.at(-1).numero}.`;
      }
    } else {
      text = 'Filtro de borda e centro desativado.';
    }
    if (summary.textContent !== text) summary.textContent = text;
  }

  function resolveBorderCenterFilter(draws, size) {
    const mode = borderCenterFilterSettings().mode;
    if (mode === 'off') return { valid: true, mode, bounds: null };
    const possible = borderCenterBoundsForSize(size);
    if (mode === 'manual') {
      const minInput = document.querySelector('#statsBorderCenterMin');
      const maxInput = document.querySelector('#statsBorderCenterMax');
      const minText = minInput ? minInput.value : borderCenterFilterSettings().min;
      const maxText = maxInput ? maxInput.value : borderCenterFilterSettings().max;
      const min = minText === '' || minText == null ? NaN : Number(minText);
      const max = maxText === '' || maxText == null ? NaN : Number(maxText);
      if (!Number.isInteger(min) || !Number.isInteger(max) || min < possible.min || max > possible.max || min > max) {
        return { valid: false, error: `Informe uma faixa inteira de dezenas na borda entre ${possible.min} e ${possible.max}, com mínimo menor ou igual ao máximo.` };
      }
      return { valid: true, mode, bounds: { min, max } };
    }
    if (!draws.length) return { valid: false, error: 'Não há concursos válidos carregados no intervalo para calcular a faixa típica de borda e centro.' };
    const scale = size / rules.drawCount;
    const borders = draws.map(draw => draw.dezenas.filter(number => isBorderNumber(Number(number))).length);
    return { valid: true, mode, bounds: profileBounds(borders, scale, possible.min, possible.max) };
  }

  function borderCenterFilterMatches(numbers, filter) {
    if (!filter?.bounds) return true;
    const borderCount = numbers.filter(isBorderNumber).length;
    return borderCount >= filter.bounds.min && borderCount <= filter.bounds.max;
  }

  function borderCenterFilterAnnotation(filter, size) {
    if (!filter || filter.mode === 'off' || !filter.bounds) return '';
    const label = filter.mode === 'manual' ? 'manual' : 'típica do período (percentis 5–95%)';
    return `Filtro borda/centro ${label}: ${filter.bounds.min}–${filter.bounds.max} na borda e ${size - filter.bounds.max}–${size - filter.bounds.min} no centro.`;
  }

  function appendBorderCenterFilterAnnotation(observation, filter, size) {
    const annotation = borderCenterFilterAnnotation(filter, size);
    return annotation ? `${observation} ${annotation}` : observation;
  }

  function saveBorderCenterFilterFromInputs() {
    const mode = document.querySelector('#statsBorderCenterFilterMode')?.value;
    const minText = document.querySelector('#statsBorderCenterMin')?.value;
    const maxText = document.querySelector('#statsBorderCenterMax')?.value;
    borderCenterFilterState = {
      mode: ['typical', 'manual'].includes(mode) ? mode : 'off',
      min: minText !== '' && Number.isInteger(Number(minText)) ? Number(minText) : null,
      max: maxText !== '' && Number.isInteger(Number(maxText)) ? Number(maxText) : null
    };
    try { localStorage.setItem(BORDER_CENTER_FILTER_STORAGE_KEY, JSON.stringify(borderCenterFilterState)); } catch {}
    refreshBorderCenterFilter();
  }

  const VERTICAL_FILTER_STORAGE_KEY = 'lotolab.stats-vertical-filter.v1';

  function savedVerticalFilter() {
    try {
      const value = JSON.parse(localStorage.getItem(VERTICAL_FILTER_STORAGE_KEY) || 'null');
      return {
        mode: ['typical', 'manual'].includes(value?.mode) ? value.mode : 'off',
        bounds: Array.from({ length: 5 }, (_, column) => ({
          min: Number.isInteger(value?.bounds?.[column]?.min) ? value.bounds[column].min : null,
          max: Number.isInteger(value?.bounds?.[column]?.max) ? value.bounds[column].max : null
        }))
      };
    } catch { return { mode: 'off', bounds: Array.from({ length: 5 }, () => ({ min: null, max: null })) }; }
  }

  function verticalFilterSettings() {
    if (!verticalFilterState) verticalFilterState = savedVerticalFilter();
    return verticalFilterState;
  }

  function verticalBoundsForSize(size) {
    return Array.from({ length: 5 }, (_, column) => {
      const capacity = Array.from({ length: rules.universe }, (_, index) => index + 1)
        .filter(number => (number - 1) % 5 === column).length;
      return { min: Math.max(0, size - (rules.universe - capacity)), max: Math.min(size, capacity) };
    });
  }

  function verticalColumnLabel(column) {
    const numbers = Array.from({ length: rules.universe }, (_, index) => index + 1)
      .filter(number => (number - 1) % 5 === column)
      .map(number => String(number).padStart(2, '0'));
    return `Coluna ${column + 1} · ${numbers.join(', ')}`;
  }

  function verticalManualBounds(size) {
    const possible = verticalBoundsForSize(size);
    return possible.map((bounds, column) => ({
      min: Number(document.querySelector(`#statsVerticalMin${column + 1}`)?.value ?? verticalFilterSettings().bounds[column].min ?? bounds.min),
      max: Number(document.querySelector(`#statsVerticalMax${column + 1}`)?.value ?? verticalFilterSettings().bounds[column].max ?? bounds.max)
    }));
  }

  function verticalBoundsAreFeasible(bounds, size) {
    return bounds.reduce((total, item) => total + item.min, 0) <= size
      && bounds.reduce((total, item) => total + item.max, 0) >= size;
  }

  function refreshVerticalFilter() {
    const modeInput = document.querySelector('#statsVerticalFilterMode');
    const fields = document.querySelector('#statsVerticalManualFields');
    const summary = document.querySelector('#statsVerticalFilterSummary');
    if (!modeInput || !fields || !summary) return;
    const settings = verticalFilterSettings();
    const size = Number(document.querySelector('#gameSetSize')?.value) || rules.drawCount;
    const possible = verticalBoundsForSize(size);
    modeInput.value = settings.mode;
    fields.style.display = settings.mode === 'manual' ? 'grid' : 'none';
    fields.style.gridTemplateColumns = 'repeat(2,minmax(0,1fr))';
    const manualFieldsKey = JSON.stringify({ size, bounds: settings.bounds });
    if (settings.mode === 'manual' && fields.dataset.renderKey !== manualFieldsKey) {
      fields.innerHTML = possible.map((bounds, column) => {
        const saved = settings.bounds[column] || {};
        const min = Math.min(bounds.max, Math.max(bounds.min, saved.min ?? bounds.min));
        const max = Math.max(min, Math.min(bounds.max, Math.max(bounds.min, saved.max ?? bounds.max)));
        return `<div class="game-set-controls" style="grid-column:1/-1;grid-template-columns:repeat(2,minmax(0,1fr));padding:8px 0;border-bottom:1px solid var(--line)">
          <strong style="grid-column:1/-1;font-size:10px;color:var(--ink)">${verticalColumnLabel(column)}</strong>
          <label class="filter-label">Mínimo
            <input id="statsVerticalMin${column + 1}" class="field" type="number" step="1" inputmode="numeric" min="${bounds.min}" max="${bounds.max}" value="${min}" aria-label="Quantidade mínima na coluna ${column + 1}">
          </label>
          <label class="filter-label">Máximo
            <input id="statsVerticalMax${column + 1}" class="field" type="number" step="1" inputmode="numeric" min="${bounds.min}" max="${bounds.max}" value="${max}" aria-label="Quantidade máxima na coluna ${column + 1}">
          </label>
        </div>`;
      }).join('');
      fields.dataset.renderKey = manualFieldsKey;
    }
    let bounds; let label;
    if (settings.mode === 'manual') {
      bounds = verticalManualBounds(size); label = 'Faixas manuais';
    } else if (settings.mode === 'typical') {
      const draws = selectedIntervalDraws();
      if (!draws.length) {
        const text = 'Selecione um intervalo com concursos carregados para calcular as faixas típicas por coluna.';
        if (summary.textContent !== text) summary.textContent = text;
        return;
      }
      const scale = size / rules.drawCount;
      bounds = Array.from({ length: 5 }, (_, column) => {
        const counts = draws.map(draw => draw.dezenas.filter(number => (Number(number) - 1) % 5 === column).length);
        return profileBounds(counts, scale, possible[column].min, possible[column].max);
      });
      label = `Faixas típicas (percentis 5–95%, concursos #${draws[0].numero}–#${draws.at(-1).numero})`;
    } else {
      const text = 'Filtro de faixas verticais desativado.';
      if (summary.textContent !== text) summary.textContent = text;
      return;
    }
    const totalMin = bounds.reduce((total, item) => total + item.min, 0);
    const totalMax = bounds.reduce((total, item) => total + item.max, 0);
    const text = `${label}: ${bounds.map((item, column) => `C${column + 1} ${item.min}–${item.max}`).join(' · ')} dezenas. Total permitido: ${totalMin}–${totalMax}; o jogo tem ${size} dezenas.`;
    const finalText = verticalBoundsAreFeasible(bounds, size)
      ? text
      : `${text} Atenção: essas faixas não permitem completar o jogo; ajuste os limites.`;
    if (summary.textContent !== finalText) summary.textContent = finalText;
  }

  function resolveVerticalFilter(draws, size) {
    const mode = verticalFilterSettings().mode;
    if (mode === 'off') return { valid: true, mode, bounds: null };
    const possible = verticalBoundsForSize(size);
    let bounds;
    if (mode === 'manual') {
      bounds = verticalManualBounds(size);
      if (!bounds.every((item, column) => Number.isInteger(item.min) && Number.isInteger(item.max)
        && item.min >= possible[column].min && item.max <= possible[column].max && item.min <= item.max)) {
        return { valid: false, error: 'Informe, em cada coluna, quantidades inteiras entre os limites possíveis e com mínimo menor ou igual ao máximo.' };
      }
      if (!verticalBoundsAreFeasible(bounds, size)) return { valid: false, error: `As faixas das cinco colunas precisam permitir um total de ${size} dezenas. Ajuste os mínimos e máximos.` };
      return { valid: true, mode, bounds };
    }
    if (!draws.length) return { valid: false, error: 'Não há concursos válidos carregados no intervalo para calcular as faixas verticais.' };
    const scale = size / rules.drawCount;
    bounds = Array.from({ length: 5 }, (_, column) => {
      const counts = draws.map(draw => draw.dezenas.filter(number => (Number(number) - 1) % 5 === column).length);
      return profileBounds(counts, scale, possible[column].min, possible[column].max);
    });
    if (!verticalBoundsAreFeasible(bounds, size)) return { valid: false, error: 'A faixa típica por coluna não permite completar um jogo neste intervalo. Amplie ou altere o período e tente novamente.' };
    return { valid: true, mode, bounds };
  }

  function verticalFilterMatches(numbers, filter) {
    if (!filter?.bounds) return true;
    const counts = Array.from({ length: 5 }, (_, column) => numbers.filter(number => (number - 1) % 5 === column).length);
    return counts.every((count, column) => count >= filter.bounds[column].min && count <= filter.bounds[column].max);
  }

  function appendVerticalFilterAnnotation(observation, filter) {
    if (!filter || filter.mode === 'off' || !filter.bounds) return observation;
    const label = filter.mode === 'manual' ? 'manual' : 'típica do período (percentis 5–95%)';
    const details = filter.bounds.map((item, column) => `coluna ${column + 1} ${item.min}–${item.max}`).join('; ');
    return `${observation} Filtro de faixas verticais ${label}: ${details}.`;
  }

  function saveVerticalFilterFromInputs() {
    const mode = document.querySelector('#statsVerticalFilterMode')?.value;
    const bounds = Array.from({ length: 5 }, (_, column) => {
      const minText = document.querySelector(`#statsVerticalMin${column + 1}`)?.value;
      const maxText = document.querySelector(`#statsVerticalMax${column + 1}`)?.value;
      return {
        min: minText !== '' && Number.isInteger(Number(minText)) ? Number(minText) : null,
        max: maxText !== '' && Number.isInteger(Number(maxText)) ? Number(maxText) : null
      };
    });
    verticalFilterState = { mode: ['typical', 'manual'].includes(mode) ? mode : 'off', bounds };
    try { localStorage.setItem(VERTICAL_FILTER_STORAGE_KEY, JSON.stringify(verticalFilterState)); } catch {}
    refreshVerticalFilter();
  }

  const BLOCK_RUN_FILTER_STORAGE_KEY = 'lotolab.stats-block-runs-filter.v1';
  const BLOCK_RUN_FILTER_LABELS = {
    1: 'Isolados', 2: 'Duplas', 3: 'Ternos', 4: 'Quadras', 5: 'Quinas',
    6: 'Blocos de 6', 7: 'Blocos de 7', 8: 'Blocos de 8', 9: 'Blocos de 9',
    10: 'Blocos de 10', 11: 'Blocos de 11', 12: 'Blocos de 12', 13: 'Blocos de 13',
    14: 'Blocos de 14', 15: 'Blocos de 15'
  };

  function maxBlockRunCount(size, length) {
    const selected = Math.floor(size / length);
    const remainder = size % length;
    const gapsAvailable = rules.universe - size;
    return Math.max(0, Math.min(selected, gapsAvailable + (remainder === 0 ? 1 : 0)));
  }

  function savedBlockRunFilter() {
    try {
      const value = JSON.parse(localStorage.getItem(BLOCK_RUN_FILTER_STORAGE_KEY) || 'null');
      const mode = ['typical', 'manual'].includes(value?.mode) ? value.mode : 'off';
      const bounds = Array.from({ length: rules.maxPicks }, (_, index) => ({
        min: Number.isInteger(value?.bounds?.[index]?.min) ? value.bounds[index].min : null,
        max: Number.isInteger(value?.bounds?.[index]?.max) ? value.bounds[index].max : null
      }));
      return { mode, bounds };
    } catch {
      return { mode: 'off', bounds: Array.from({ length: rules.maxPicks }, () => ({ min: null, max: null })) };
    }
  }

  function blockRunFilterSettings() {
    if (!blockRunFilterState) blockRunFilterState = savedBlockRunFilter();
    return blockRunFilterState;
  }

  function blockRunTypicalBounds(draws, size) {
    const scale = size / rules.drawCount;
    return Array.from({ length: size }, (_, index) => {
      const length = index + 1;
      const counts = draws.map(draw => blockRunTotals(draw.dezenas)[length]);
      return {
        min: profileBounds(counts, scale, 0, maxBlockRunCount(size, length)).min,
        max: profileBounds(counts, scale, 0, maxBlockRunCount(size, length)).max
      };
    });
  }

  function renderBlockRunManualFields(size, bounds) {
    return Array.from({ length: size }, (_, index) => {
      const length = index + 1;
      const maximum = maxBlockRunCount(size, length);
      const saved = bounds[index] || {};
      const minimum = Math.max(0, Math.min(maximum, saved.min ?? 0));
      const maxValue = Math.max(minimum, Math.min(maximum, saved.max ?? maximum));
      const label = BLOCK_RUN_FILTER_LABELS[length] || `Blocos de ${length}`;
      return `<div style="display:grid;grid-template-columns:minmax(90px,1fr) repeat(2,minmax(64px,.7fr));gap:7px;align-items:end;padding:5px 0;border-bottom:1px solid var(--line)">
        <strong style="font-size:10px;color:var(--ink)">${label}</strong>
        <label class="filter-label" style="flex:initial">Mín.
          <input id="statsBlockRunMin${length}" class="field" type="number" min="0" max="${maximum}" step="1" value="${minimum}" aria-label="Quantidade mínima de ${label.toLowerCase()}">
        </label>
        <label class="filter-label" style="flex:initial">Máx.
          <input id="statsBlockRunMax${length}" class="field" type="number" min="0" max="${maximum}" step="1" value="${maxValue}" aria-label="Quantidade máxima de ${label.toLowerCase()}">
        </label>
      </div>`;
    }).join('');
  }

  function refreshBlockRunFilter() {
    const modeInput = document.querySelector('#statsBlockRunFilterMode');
    const fields = document.querySelector('#statsBlockRunManualFields');
    const summary = document.querySelector('#statsBlockRunFilterSummary');
    if (!modeInput || !fields || !summary) return;
    const settings = blockRunFilterSettings();
    const size = Number(document.querySelector('#gameSetSize')?.value) || rules.drawCount;
    modeInput.value = settings.mode;
    fields.style.display = settings.mode === 'manual' ? 'grid' : 'none';
    fields.style.gridTemplateColumns = '1fr';
    const fieldsKey = JSON.stringify({ size, bounds: settings.bounds });
    if (settings.mode === 'manual' && fields.dataset.renderKey !== fieldsKey) {
      fields.innerHTML = renderBlockRunManualFields(size, settings.bounds);
      fields.dataset.renderKey = fieldsKey;
    }
    let text;
    if (settings.mode === 'manual') {
      const restricted = Array.from({ length: size }, (_, index) => {
        const length = index + 1;
        const min = document.querySelector(`#statsBlockRunMin${length}`)?.value ?? 0;
        const max = document.querySelector(`#statsBlockRunMax${length}`)?.value ?? maxBlockRunCount(size, length);
        return Number(min) > 0 || Number(max) < maxBlockRunCount(size, length)
          ? `${BLOCK_RUN_FILTER_LABELS[length] || `blocos de ${length}`}: ${min}–${max}` : null;
      }).filter(Boolean);
      text = restricted.length ? `Limites manuais ativos: ${restricted.join(' · ')}.` : 'Filtro manual sem restrições: mantenha ao menos um limite diferente dos valores máximos para filtrar os jogos.';
    } else if (settings.mode === 'typical') {
      const draws = selectedIntervalDraws();
      if (!draws.length) {
        text = 'Selecione um intervalo com concursos carregados para calcular as faixas típicas de blocos consecutivos.';
      } else {
        const bounds = blockRunTypicalBounds(draws, size);
        const range = `concursos #${draws[0].numero}–#${draws.at(-1).numero}`;
        const keyLengths = [1, 2, 3, 4, 5].filter(length => length <= size);
        const summaryParts = keyLengths.map(length => `${BLOCK_RUN_FILTER_LABELS[length]} ${bounds[length - 1].min}–${bounds[length - 1].max}`);
        text = `Faixas típicas aplicadas (${range}; percentis 5–95%): ${summaryParts.join(' · ')}${size > 5 ? ' · inclui tamanhos maiores' : ''}.`;
      }
    } else {
      text = 'Filtro de blocos consecutivos máximos desativado.';
    }
    if (summary.textContent !== text) summary.textContent = text;
  }

  function resolveBlockRunFilter(draws, size) {
    const mode = blockRunFilterSettings().mode;
    if (mode === 'off') return { valid: true, mode, bounds: null };
    let bounds;
    if (mode === 'manual') {
      bounds = Array.from({ length: size }, (_, index) => {
        const length = index + 1;
        const minInput = document.querySelector(`#statsBlockRunMin${length}`);
        const maxInput = document.querySelector(`#statsBlockRunMax${length}`);
        const min = minInput ? (minInput.value === '' ? NaN : Number(minInput.value)) : blockRunFilterSettings().bounds[index]?.min ?? 0;
        const max = maxInput ? (maxInput.value === '' ? NaN : Number(maxInput.value)) : blockRunFilterSettings().bounds[index]?.max ?? maxBlockRunCount(size, length);
        return { min, max };
      });
      if (!bounds.every((item, index) => Number.isInteger(item.min) && Number.isInteger(item.max)
        && item.min >= 0 && item.max <= maxBlockRunCount(size, index + 1) && item.min <= item.max)) {
        return { valid: false, error: 'Informe, para cada tamanho de bloco, quantidades inteiras entre zero e o máximo possível, com mínimo menor ou igual ao máximo.' };
      }
      const selectedCount = bounds.reduce((total, item, index) => total + item.min * (index + 1), 0);
      const requiredRuns = bounds.reduce((total, item) => total + item.min, 0);
      if (selectedCount > size || requiredRuns > 0 && requiredRuns - 1 > rules.universe - size) {
        return { valid: false, error: 'As quantidades mínimas dos blocos são incompatíveis com o tamanho do jogo e do volante. Ajuste os limites.' };
      }
      return { valid: true, mode, bounds };
    }
    if (!draws.length) return { valid: false, error: 'Não há concursos válidos carregados no intervalo para calcular as faixas típicas de blocos consecutivos.' };
    bounds = blockRunTypicalBounds(draws, size);
    return { valid: true, mode, bounds };
  }

  function blockRunFilterMatches(numbers, filter) {
    if (!filter?.bounds) return true;
    const totals = blockRunTotals(numbers);
    return filter.bounds.every((bound, index) => {
      const count = totals[index + 1] || 0;
      return count >= bound.min && count <= bound.max;
    });
  }

  function appendBlockRunFilterAnnotation(observation, filter) {
    if (!filter || filter.mode === 'off' || !filter.bounds) return observation;
    const restrictions = filter.bounds.map((bound, index) => {
      const length = index + 1;
      const maximum = maxBlockRunCount(Number(document.querySelector('#gameSetSize')?.value) || rules.drawCount, length);
      return bound.min > 0 || bound.max < maximum
        ? `${BLOCK_RUN_FILTER_LABELS[length] || `blocos de ${length}`}: ${bound.min}–${bound.max}` : null;
    }).filter(Boolean);
    const label = filter.mode === 'manual' ? 'manual' : 'típica do período (percentis 5–95%)';
    const details = restrictions.length ? restrictions.join('; ') : 'sem restrições efetivas';
    return `${observation} Filtro de blocos consecutivos máximos ${label}: ${details}.`;
  }

  function saveBlockRunFilterFromInputs() {
    const mode = document.querySelector('#statsBlockRunFilterMode')?.value;
    const size = Number(document.querySelector('#gameSetSize')?.value) || rules.drawCount;
    const bounds = Array.from({ length: rules.maxPicks }, (_, index) => {
      const length = index + 1;
      const minText = document.querySelector(`#statsBlockRunMin${length}`)?.value;
      const maxText = document.querySelector(`#statsBlockRunMax${length}`)?.value;
      return {
        min: minText !== undefined && minText !== '' && Number.isInteger(Number(minText)) ? Number(minText) : null,
        max: maxText !== undefined && maxText !== '' && Number.isInteger(Number(maxText)) ? Number(maxText) : null
      };
    });
    blockRunFilterState = { mode: ['typical', 'manual'].includes(mode) ? mode : 'off', bounds };
    try { localStorage.setItem(BLOCK_RUN_FILTER_STORAGE_KEY, JSON.stringify(blockRunFilterState)); } catch {}
    refreshBlockRunFilter();
  }

  const LAST_DRAW_BASE_STORAGE_KEY = 'lotolab.stats-last-draw-base.v1';

  function savedLastDrawBaseCount() {
    try {
      const value = Number(localStorage.getItem(LAST_DRAW_BASE_STORAGE_KEY) || 0);
      return Number.isInteger(value) && value >= 0 && value <= rules.drawCount ? value : 0;
    } catch { return 0; }
  }

  function latestDrawBaseInfo() {
    const draw = [...(Array.isArray(data.draws) ? data.draws : [])]
      .sort((a, b) => Number(b.numero) - Number(a.numero))[0];
    if (!draw || !Array.isArray(draw.dezenas)) return null;
    const numbers = draw.dezenas.map(Number);
    if (numbers.length !== rules.drawCount || numbers.some(number => !Number.isInteger(number) || number < 1 || number > rules.universe)
      || new Set(numbers).size !== rules.drawCount) return null;
    const normalized = [...numbers].sort((a, b) => a - b);
    return {
      drawNumber: Number(draw.numero),
      numbers: normalized,
      outsideNumbers: Array.from({ length: rules.universe }, (_, index) => index + 1)
        .filter(number => !normalized.includes(number))
    };
  }

  function refreshLatestDrawBase() {
    const input = document.querySelector('#statsLastDrawBaseCount');
    const summary = document.querySelector('#statsLastDrawBaseSummary');
    if (!input || !summary) return;
    const latest = latestDrawBaseInfo();
    const size = Number(document.querySelector('#gameSetSize')?.value) || rules.drawCount;
    const count = savedLastDrawBaseCount();
    input.min = '0';
    input.max = String(Math.min(size, rules.drawCount));
    if (document.activeElement !== input) input.value = String(count);
    input.disabled = !latest;
    let text;
    if (!latest) {
      text = 'Carregue um resultado válido para habilitar esta opção.';
    } else if (count === 0) {
      text = `Último sorteio disponível: concurso #${latest.drawNumber}. Informe 8, 10 ou outra quantidade para manter exatamente esse número de dezenas em cada jogo.`;
    } else if (count > size) {
      text = `A quantidade escolhida (${count}) excede o tamanho atual do jogo (${size}). Ajuste um dos valores.`;
    } else if (size - count > latest.outsideNumbers.length) {
      text = `Para um jogo de ${size} dezenas, escolha pelo menos ${size - latest.outsideNumbers.length} dezenas do último sorteio; só há ${latest.outsideNumbers.length} dezenas fora dele para completar.`;
    } else {
      text = `Concurso #${latest.drawNumber}: cada jogo manterá exatamente ${count} das 15 dezenas sorteadas e completará as ${size - count} restantes com dezenas de fora desse concurso, usando a estratégia e os filtros selecionados.`;
    }
    if (summary.textContent !== text) summary.textContent = text;
  }

  function resolveLatestDrawBase(size) {
    const input = document.querySelector('#statsLastDrawBaseCount');
    const raw = input ? input.value : savedLastDrawBaseCount();
    const count = raw === '' ? 0 : Number(raw);
    if (!Number.isInteger(count) || count < 0 || count > rules.drawCount) {
      return { valid: false, error: `Informe uma quantidade inteira entre 0 e ${rules.drawCount} para as dezenas do último sorteio.` };
    }
    if (count === 0) return { valid: true, enabled: false, count: 0 };
    if (count > size) return { valid: false, error: `A quantidade do último sorteio não pode exceder o tamanho do jogo (${size}).` };
    const latest = latestDrawBaseInfo();
    if (!latest) return { valid: false, error: 'Não há um último sorteio válido carregado para usar como base.' };
    const completionCount = size - count;
    if (completionCount > latest.outsideNumbers.length) {
      return { valid: false, error: `Para completar ${size} dezenas com números de fora do último sorteio, escolha pelo menos ${size - latest.outsideNumbers.length} dezenas desse sorteio.` };
    }
    return { valid: true, enabled: true, count, ...latest };
  }

  function randomSelectionFromPool(values, count) {
    const pool = [...values];
    for (let index = pool.length - 1; index > 0; index--) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [pool[index], pool[swapIndex]] = [pool[swapIndex], pool[index]];
    }
    return pool.slice(0, count);
  }

  function randomGameFromPool(size, allowedNumbers) {
    return randomSelectionFromPool(allowedNumbers, size).sort((a, b) => a - b);
  }

  function gameWithLatestDrawBase(size, base, sampler) {
    if (!base?.enabled) return sampler(size, null);
    const fixedNumbers = randomSelectionFromPool(base.numbers, base.count);
    const completion = sampler(size - fixedNumbers.length, base.outsideNumbers);
    return [...fixedNumbers, ...completion].sort((a, b) => a - b);
  }

  function appendLatestDrawBaseAnnotation(observation, base) {
    if (!base?.enabled) return observation;
    return `${observation} Base do concurso #${base.drawNumber}: exatamente ${base.count} dezenas do último sorteio; as demais foram escolhidas entre as dezenas ausentes nesse concurso.`;
  }

  function savedPreset() {
    try {
      const preset = localStorage.getItem(PRESET_STORAGE_KEY);
      return ['balanced', 'typical-sum', 'overdue', 'frequency-delay'].includes(preset) ? preset : 'random';
    } catch { return 'random'; }
  }

  function refreshPresetNote() {
    const note = document.querySelector('#statsRangePresetNote');
    const preset = document.querySelector('#statsRangePreset')?.value;
    if (!note) return;
    const text = preset === 'typical-sum'
      ? 'Soma típica aceita jogos cuja soma fique entre os percentis 5–95% das somas observadas no intervalo selecionado. Para jogos com mais de 15 dezenas, a faixa é ajustada proporcionalmente.'
      : preset === 'balanced'
        ? 'Equilibrado aplica filtros dos percentis 5–95% observados no intervalo para soma, pares, borda/centro e faixas verticais. Para jogos com mais de 15 dezenas, as faixas são ajustadas proporcionalmente.'
        : preset === 'frequency-delay'
          ? 'Frequência + atraso combina a frequência de cada dezena e o tempo desde a última ocorrência no intervalo selecionado. Peso = 1 + (frequência normalizada + atraso normalizado) / 2. As estatísticas descrevem o passado, não preveem resultados nem aumentam a probabilidade de acerto.'
          : preset === 'overdue'
            ? 'Atrasadas dá maior peso às dezenas há mais concursos sem sair no intervalo selecionado (peso = 1 + atraso). Isso não prevê resultados nem aumenta a probabilidade de acerto.'
            : 'Aleatório não aplica filtros estatísticos. O intervalo será usado quando você selecionar um preset estatístico.';
    if (note.textContent !== text) note.textContent = text;
  }

  function selectedIntervalDraws() {
    if (!rangeState || !Array.isArray(data.draws)) return [];
    return data.draws
      .filter(draw => Number(draw.numero) >= rangeState.start && Number(draw.numero) <= rangeState.end)
      .filter(draw => Array.isArray(draw.dezenas) && draw.dezenas.length === rules.drawCount
        && new Set(draw.dezenas.map(Number)).size === rules.drawCount
        && draw.dezenas.every(n => Number.isInteger(Number(n)) && Number(n) >= 1 && Number(n) <= rules.universe))
      .sort((a, b) => Number(a.numero) - Number(b.numero));
  }

  function quantile(values, proportion) {
    const sorted = [...values].sort((a, b) => a - b);
    if (!sorted.length) return null;
    const position = (sorted.length - 1) * proportion;
    const lower = Math.floor(position);
    const upper = Math.ceil(position);
    return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
  }

  function profileBounds(values, scale, minimum, maximum) {
    const low = quantile(values, 0.05) * scale;
    const high = quantile(values, 0.95) * scale;
    return { min: Math.max(minimum, Math.floor(low)), max: Math.min(maximum, Math.ceil(high)) };
  }

  function isBorderNumber(number) {
    return number <= 5 || number > 20 || (number - 1) % 5 === 0 || number % 5 === 0;
  }

  function balancedProfile(draws, pickCount) {
    const scale = pickCount / rules.drawCount;
    const sums = draws.map(draw => draw.dezenas.reduce((total, n) => total + Number(n), 0));
    const evens = draws.map(draw => draw.dezenas.filter(n => Number(n) % 2 === 0).length);
    const borders = draws.map(draw => draw.dezenas.filter(n => isBorderNumber(Number(n))).length);
    const vertical = Array.from({ length: 5 }, (_, column) => draws.map(draw =>
      draw.dezenas.filter(n => (Number(n) - 1) % 5 === column).length));
    return {
      sum: profileBounds(sums, scale, pickCount * (pickCount + 1) / 2, pickCount * (2 * rules.universe - pickCount + 1) / 2),
      even: profileBounds(evens, scale, 0, pickCount),
      border: profileBounds(borders, scale, 0, pickCount),
      vertical: vertical.map(values => profileBounds(values, scale, 0, Math.min(5, pickCount)))
    };
  }

  function matchesBalancedProfile(numbers, profile) {
    const sum = numbers.reduce((total, n) => total + n, 0);
    const evens = numbers.filter(n => n % 2 === 0).length;
    const borders = numbers.filter(isBorderNumber).length;
    const vertical = Array.from({ length: 5 }, (_, column) => numbers.filter(n => (n - 1) % 5 === column).length);
    const within = (value, bound) => value >= bound.min && value <= bound.max;
    return within(sum, profile.sum) && within(evens, profile.even) && within(borders, profile.border)
      && vertical.every((count, column) => within(count, profile.vertical[column]));
  }

  function generateBalancedSet() {
    const input = document.querySelector('#gameSetCount');
    const quantity = Number(input?.value);
    const size = Number(document.querySelector('#gameSetSize')?.value);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      toast('Informe uma quantidade inteira de jogos entre 1 e 100.');
      return;
    }
    if (!Number.isInteger(size) || size < rules.minPicks || size > rules.maxPicks) {
      toast(`Escolha de ${rules.minPicks} a ${rules.maxPicks} dezenas por jogo.`);
      return;
    }
    const latestDrawBase = resolveLatestDrawBase(size);
    if (!latestDrawBase.valid) { toast(latestDrawBase.error); return; }
    const draws = selectedIntervalDraws();
    if (!draws.length) {
      toast('Não há concursos válidos carregados neste intervalo para calcular o perfil.');
      return;
    }
    const profile = balancedProfile(draws, size);
    const sumFilter = resolveSumFilter(draws, size);
    if (!sumFilter.valid) { toast(sumFilter.error); return; }
    const parityFilter = resolveParityFilter(draws, size);
    if (!parityFilter.valid) { toast(parityFilter.error); return; }
    const borderCenterFilter = resolveBorderCenterFilter(draws, size);
    if (!borderCenterFilter.valid) { toast(borderCenterFilter.error); return; }
    const verticalFilter = resolveVerticalFilter(draws, size);
    if (!verticalFilter.valid) { toast(verticalFilter.error); return; }
    const blockRunFilter = resolveBlockRunFilter(draws, size);
    if (!blockRunFilter.valid) { toast(blockRunFilter.error); return; }
    const used = new Set(data.games.filter(game => Array.isArray(game.dezenas) && game.dezenas.length === size)
      .map(game => game.dezenas.map(Number).sort((a, b) => a - b).join('-')));
    const generated = [];
    const batchName = `Conjunto equilibrado · ${new Date().toLocaleString('pt-BR')}`;
    const maxAttempts = Math.max(2000, Math.min(100000, quantity * 2000));
    let attempts = 0;
    while (generated.length < quantity && attempts < maxAttempts) {
      attempts++;
      const dezenas = gameWithLatestDrawBase(size, latestDrawBase, (pickCount, pool) => pool ? randomGameFromPool(pickCount, pool) : randomGame(pickCount));
      const key = dezenas.join('-');
      const total = dezenas.reduce((sum, number) => sum + number, 0);
      if (used.has(key) || !matchesBalancedProfile(dezenas, profile) || !sumFilterMatches(total, sumFilter) || !parityFilterMatches(dezenas, parityFilter) || !borderCenterFilterMatches(dezenas, borderCenterFilter) || !verticalFilterMatches(dezenas, verticalFilter) || !blockRunFilterMatches(dezenas, blockRunFilter)) continue;
      used.add(key);
      generated.push({
        id: crypto.randomUUID?.() || `${Date.now()}-${generated.length}-${Math.random()}`,
        nome: `${batchName} · ${size} dezenas · jogo ${String(generated.length + 1).padStart(2, '0')}`,
        observacao: appendBlockRunFilterAnnotation(appendLatestDrawBaseAnnotation(appendVerticalFilterAnnotation(appendBorderCenterFilterAnnotation(appendParityFilterAnnotation(appendSumFilterAnnotation(`Preset Equilibrado · concursos #${draws[0].numero}–#${draws.at(-1).numero} (${draws.length} registros) · percentis 5–95% para soma, pares, borda/centro e faixas verticais.`, sumFilter), parityFilter, size), borderCenterFilter, size), verticalFilter), latestDrawBase), blockRunFilter),
        dezenas,
        updatedAt: new Date().toISOString()
      });
    }
    if (!generated.length) {
      toast('Nenhum jogo atendeu ao perfil neste intervalo. Amplie o período ou use o modo aleatório sem filtros.');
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
    toast(generated.length === quantity
      ? `${generated.length} jogos equilibrados de ${size} dezenas foram salvos individualmente.`
      : `${generated.length} de ${quantity} jogos equilibrados foram salvos; o limite de tentativas foi atingido sem completar o conjunto.`);
  }

  function generateTypicalSumSet() {
    const input = document.querySelector('#gameSetCount');
    const quantity = Number(input?.value);
    const size = Number(document.querySelector('#gameSetSize')?.value);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      toast('Informe uma quantidade inteira de jogos entre 1 e 100.');
      return;
    }
    if (!Number.isInteger(size) || size < rules.minPicks || size > rules.maxPicks) {
      toast(`Escolha de ${rules.minPicks} a ${rules.maxPicks} dezenas por jogo.`);
      return;
    }
    const latestDrawBase = resolveLatestDrawBase(size);
    if (!latestDrawBase.valid) { toast(latestDrawBase.error); return; }
    const draws = selectedIntervalDraws();
    if (!draws.length) {
      toast('Não há concursos válidos carregados neste intervalo para calcular a faixa de soma.');
      return;
    }
    const scale = size / rules.drawCount;
    const sums = draws.map(draw => draw.dezenas.reduce((total, n) => total + Number(n), 0));
    const sumBounds = profileBounds(sums, scale, size * (size + 1) / 2,
      size * (2 * rules.universe - size + 1) / 2);
    const sumFilter = resolveSumFilter(draws, size);
    if (!sumFilter.valid) { toast(sumFilter.error); return; }
    const parityFilter = resolveParityFilter(draws, size);
    if (!parityFilter.valid) { toast(parityFilter.error); return; }
    const borderCenterFilter = resolveBorderCenterFilter(draws, size);
    if (!borderCenterFilter.valid) { toast(borderCenterFilter.error); return; }
    const verticalFilter = resolveVerticalFilter(draws, size);
    if (!verticalFilter.valid) { toast(verticalFilter.error); return; }
    const blockRunFilter = resolveBlockRunFilter(draws, size);
    if (!blockRunFilter.valid) { toast(blockRunFilter.error); return; }
    const used = new Set(data.games.filter(game => Array.isArray(game.dezenas) && game.dezenas.length === size)
      .map(game => game.dezenas.map(Number).sort((a, b) => a - b).join('-')));
    const generated = [];
    const batchName = `Conjunto soma típica · ${new Date().toLocaleString('pt-BR')}`;
    const maxAttempts = Math.max(2000, Math.min(100000, quantity * 2000));
    let attempts = 0;
    while (generated.length < quantity && attempts < maxAttempts) {
      attempts++;
      const dezenas = gameWithLatestDrawBase(size, latestDrawBase, (pickCount, pool) => pool ? randomGameFromPool(pickCount, pool) : randomGame(pickCount));
      const total = dezenas.reduce((sum, number) => sum + number, 0);
      const key = dezenas.join('-');
      if (used.has(key) || total < sumBounds.min || total > sumBounds.max || !sumFilterMatches(total, sumFilter) || !parityFilterMatches(dezenas, parityFilter) || !borderCenterFilterMatches(dezenas, borderCenterFilter) || !verticalFilterMatches(dezenas, verticalFilter) || !blockRunFilterMatches(dezenas, blockRunFilter)) continue;
      used.add(key);
      generated.push({
        id: crypto.randomUUID?.() || `${Date.now()}-${generated.length}-${Math.random()}`,
        nome: `${batchName} · ${size} dezenas · jogo ${String(generated.length + 1).padStart(2, '0')}`,
        observacao: appendBlockRunFilterAnnotation(appendLatestDrawBaseAnnotation(appendVerticalFilterAnnotation(appendBorderCenterFilterAnnotation(appendParityFilterAnnotation(appendSumFilterAnnotation(`Preset Soma típica · soma ${sumBounds.min}–${sumBounds.max} · concursos #${draws[0].numero}–#${draws.at(-1).numero} (${draws.length} registros) · percentis 5–95%.`, sumFilter), parityFilter, size), borderCenterFilter, size), verticalFilter), latestDrawBase), blockRunFilter),
        dezenas,
        updatedAt: new Date().toISOString()
      });
    }
    if (!generated.length) {
      toast('Nenhum jogo atendeu à faixa de soma típica neste intervalo. Amplie o período ou use o modo aleatório sem filtros.');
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
    toast(generated.length === quantity
      ? `${generated.length} jogos de soma típica com ${size} dezenas foram salvos individualmente.`
      : `${generated.length} de ${quantity} jogos de soma típica foram salvos; o limite de tentativas foi atingido sem completar o conjunto.`);
  }

  function delaysInInterval(draws) {
    const delayByNumber = new Array(rules.universe + 1).fill(draws.length);
    const found = new Set();
    for (let index = draws.length - 1; index >= 0; index--) {
      for (const rawNumber of draws[index].dezenas) {
        const number = Number(rawNumber);
        if (!found.has(number)) {
          delayByNumber[number] = draws.length - 1 - index;
          found.add(number);
        }
      }
    }
    return delayByNumber;
  }

  function weightedGame(size, delayByNumber, allowedNumbers = null) {
    const pool = allowedNumbers ? [...allowedNumbers] : Array.from({ length: rules.universe }, (_, index) => index + 1);
    const chosen = [];
    while (chosen.length < size && pool.length) {
      const totalWeight = pool.reduce((total, number) => total + 1 + delayByNumber[number], 0);
      let ticket = Math.random() * totalWeight;
      let selectedIndex = pool.length - 1;
      for (let index = 0; index < pool.length; index++) {
        ticket -= 1 + delayByNumber[pool[index]];
        if (ticket < 0) {
          selectedIndex = index;
          break;
        }
      }
      chosen.push(pool.splice(selectedIndex, 1)[0]);
    }
    return chosen.sort((a, b) => a - b);
  }

  function frequencyDelayProfile(draws) {
    const frequencyCount = new Array(rules.universe + 1).fill(0);
    for (const draw of draws) {
      for (const rawNumber of draw.dezenas) frequencyCount[Number(rawNumber)]++;
    }
    const delayByNumber = delaysInInterval(draws);
    const frequencies = frequencyCount.slice(1);
    const delays = delayByNumber.slice(1);
    const minFrequency = Math.min(...frequencies);
    const maxFrequency = Math.max(...frequencies);
    const minDelay = Math.min(...delays);
    const maxDelay = Math.max(...delays);
    const normalize = (value, min, max) => max === min ? 0.5 : (value - min) / (max - min);
    const weightByNumber = new Array(rules.universe + 1).fill(0);
    for (let number = 1; number <= rules.universe; number++) {
      const normalizedFrequency = normalize(frequencyCount[number], minFrequency, maxFrequency);
      const normalizedDelay = normalize(delayByNumber[number], minDelay, maxDelay);
      weightByNumber[number] = 1 + (normalizedFrequency + normalizedDelay) / 2;
    }
    return { frequencyCount, delayByNumber, weightByNumber };
  }

  function weightedGameByWeights(size, weightByNumber, allowedNumbers = null) {
    const pool = allowedNumbers ? [...allowedNumbers] : Array.from({ length: rules.universe }, (_, index) => index + 1);
    const chosen = [];
    while (chosen.length < size && pool.length) {
      const totalWeight = pool.reduce((total, number) => total + weightByNumber[number], 0);
      let ticket = Math.random() * totalWeight;
      let selectedIndex = pool.length - 1;
      for (let index = 0; index < pool.length; index++) {
        ticket -= weightByNumber[pool[index]];
        if (ticket < 0) {
          selectedIndex = index;
          break;
        }
      }
      chosen.push(pool.splice(selectedIndex, 1)[0]);
    }
    return chosen.sort((a, b) => a - b);
  }

  function generateOverdueSet() {
    const quantity = Number(document.querySelector('#gameSetCount')?.value);
    const size = Number(document.querySelector('#gameSetSize')?.value);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      toast('Informe uma quantidade inteira de jogos entre 1 e 100.');
      return;
    }
    if (!Number.isInteger(size) || size < rules.minPicks || size > rules.maxPicks) {
      toast(`Escolha de ${rules.minPicks} a ${rules.maxPicks} dezenas por jogo.`);
      return;
    }
    const latestDrawBase = resolveLatestDrawBase(size);
    if (!latestDrawBase.valid) { toast(latestDrawBase.error); return; }
    const draws = selectedIntervalDraws();
    if (!draws.length) {
      toast('Não há concursos válidos carregados neste intervalo para calcular os atrasos.');
      return;
    }
    const delayByNumber = delaysInInterval(draws);
    const sumFilter = resolveSumFilter(draws, size);
    if (!sumFilter.valid) { toast(sumFilter.error); return; }
    const parityFilter = resolveParityFilter(draws, size);
    if (!parityFilter.valid) { toast(parityFilter.error); return; }
    const borderCenterFilter = resolveBorderCenterFilter(draws, size);
    if (!borderCenterFilter.valid) { toast(borderCenterFilter.error); return; }
    const verticalFilter = resolveVerticalFilter(draws, size);
    if (!verticalFilter.valid) { toast(verticalFilter.error); return; }
    const blockRunFilter = resolveBlockRunFilter(draws, size);
    if (!blockRunFilter.valid) { toast(blockRunFilter.error); return; }
    const used = new Set(data.games.filter(game => Array.isArray(game.dezenas) && game.dezenas.length === size)
      .map(game => game.dezenas.map(Number).sort((a, b) => a - b).join('-')));
    const generated = [];
    const batchName = `Conjunto atrasadas · ${new Date().toLocaleString('pt-BR')}`;
    const maxAttempts = Math.max(2000, Math.min(100000, quantity * 2000));
    let attempts = 0;
    while (generated.length < quantity && attempts < maxAttempts) {
      attempts++;
      const dezenas = gameWithLatestDrawBase(size, latestDrawBase, (pickCount, pool) => weightedGame(pickCount, delayByNumber, pool));
      const key = dezenas.join('-');
      const total = dezenas.reduce((sum, number) => sum + number, 0);
      if (used.has(key) || !sumFilterMatches(total, sumFilter) || !parityFilterMatches(dezenas, parityFilter) || !borderCenterFilterMatches(dezenas, borderCenterFilter) || !verticalFilterMatches(dezenas, verticalFilter) || !blockRunFilterMatches(dezenas, blockRunFilter)) continue;
      used.add(key);
      const averageDelay = dezenas.reduce((total, number) => total + delayByNumber[number], 0) / size;
      generated.push({
        id: crypto.randomUUID?.() || `${Date.now()}-${generated.length}-${Math.random()}`,
        nome: `${batchName} · ${size} dezenas · jogo ${String(generated.length + 1).padStart(2, '0')}`,
        observacao: appendBlockRunFilterAnnotation(appendLatestDrawBaseAnnotation(appendVerticalFilterAnnotation(appendBorderCenterFilterAnnotation(appendParityFilterAnnotation(appendSumFilterAnnotation(`Preset Atrasadas · atraso médio das dezenas: ${averageDelay.toFixed(1)} concursos · peso 1 + atraso · concursos #${draws[0].numero}–#${draws.at(-1).numero} (${draws.length} registros). Atrasos não preveem resultados nem aumentam a probabilidade de acerto.`, sumFilter), parityFilter, size), borderCenterFilter, size), verticalFilter), latestDrawBase), blockRunFilter),
        dezenas,
        updatedAt: new Date().toISOString()
      });
    }
    if (!generated.length) {
      toast('Não foi possível gerar combinações inéditas neste intervalo. Amplie o período ou use outro preset.');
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
    toast(generated.length === quantity
      ? `${generated.length} jogos Atrasadas de ${size} dezenas foram salvos individualmente.`
      : `${generated.length} de ${quantity} jogos Atrasadas foram salvos; o limite de tentativas foi atingido sem completar o conjunto.`);
  }

  function generateFrequencyDelaySet() {
    const quantity = Number(document.querySelector('#gameSetCount')?.value);
    const size = Number(document.querySelector('#gameSetSize')?.value);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      toast('Informe uma quantidade inteira de jogos entre 1 e 100.');
      return;
    }
    if (!Number.isInteger(size) || size < rules.minPicks || size > rules.maxPicks) {
      toast(`Escolha de ${rules.minPicks} a ${rules.maxPicks} dezenas por jogo.`);
      return;
    }
    const latestDrawBase = resolveLatestDrawBase(size);
    if (!latestDrawBase.valid) { toast(latestDrawBase.error); return; }
    const draws = selectedIntervalDraws();
    if (!draws.length) {
      toast('Não há concursos válidos carregados neste intervalo para calcular frequência e atraso.');
      return;
    }
    const profile = frequencyDelayProfile(draws);
    const sumFilter = resolveSumFilter(draws, size);
    if (!sumFilter.valid) { toast(sumFilter.error); return; }
    const parityFilter = resolveParityFilter(draws, size);
    if (!parityFilter.valid) { toast(parityFilter.error); return; }
    const borderCenterFilter = resolveBorderCenterFilter(draws, size);
    if (!borderCenterFilter.valid) { toast(borderCenterFilter.error); return; }
    const verticalFilter = resolveVerticalFilter(draws, size);
    if (!verticalFilter.valid) { toast(verticalFilter.error); return; }
    const blockRunFilter = resolveBlockRunFilter(draws, size);
    if (!blockRunFilter.valid) { toast(blockRunFilter.error); return; }
    const used = new Set(data.games.filter(game => Array.isArray(game.dezenas) && game.dezenas.length === size)
      .map(game => game.dezenas.map(Number).sort((a, b) => a - b).join('-')));
    const generated = [];
    const batchName = `Conjunto frequência + atraso · ${new Date().toLocaleString('pt-BR')}`;
    const maxAttempts = Math.max(2000, Math.min(100000, quantity * 2000));
    let attempts = 0;
    while (generated.length < quantity && attempts < maxAttempts) {
      attempts++;
      const dezenas = gameWithLatestDrawBase(size, latestDrawBase, (pickCount, pool) => weightedGameByWeights(pickCount, profile.weightByNumber, pool));
      const key = dezenas.join('-');
      const total = dezenas.reduce((sum, number) => sum + number, 0);
      if (used.has(key) || !sumFilterMatches(total, sumFilter) || !parityFilterMatches(dezenas, parityFilter)
        || !borderCenterFilterMatches(dezenas, borderCenterFilter) || !verticalFilterMatches(dezenas, verticalFilter) || !blockRunFilterMatches(dezenas, blockRunFilter)) continue;
      used.add(key);
      const averageFrequency = dezenas.reduce((total, number) => total + profile.frequencyCount[number] / draws.length, 0) / size * 100;
      const averageDelay = dezenas.reduce((total, number) => total + profile.delayByNumber[number], 0) / size;
      generated.push({
        id: crypto.randomUUID?.() || `${Date.now()}-${generated.length}-${Math.random()}`,
        nome: `${batchName} · ${size} dezenas · jogo ${String(generated.length + 1).padStart(2, '0')}`,
        observacao: appendBlockRunFilterAnnotation(appendLatestDrawBaseAnnotation(appendVerticalFilterAnnotation(appendBorderCenterFilterAnnotation(appendParityFilterAnnotation(appendSumFilterAnnotation(`Preset Frequência + atraso · frequência média: ${averageFrequency.toFixed(1)}% dos concursos · atraso médio: ${averageDelay.toFixed(1)} concursos · peso = 1 + (frequência normalizada + atraso normalizado) / 2 · concursos #${draws[0].numero}–#${draws.at(-1).numero} (${draws.length} registros). Isso descreve o histórico e não prevê resultados nem aumenta a probabilidade de acerto.`, sumFilter), parityFilter, size), borderCenterFilter, size), verticalFilter), latestDrawBase), blockRunFilter),
        dezenas,
        updatedAt: new Date().toISOString()
      });
    }
    if (!generated.length) {
      toast('Não foi possível gerar combinações inéditas que atendam aos filtros neste intervalo. Amplie o período ou ajuste os filtros.');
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
    toast(generated.length === quantity
      ? `${generated.length} jogos Frequência + atraso de ${size} dezenas foram salvos individualmente.`
      : `${generated.length} de ${quantity} jogos Frequência + atraso foram salvos; o limite de tentativas foi atingido sem completar o conjunto.`);
  }

  function generateRandomWithSumFilter() {
    const quantity = Number(document.querySelector('#gameSetCount')?.value);
    const size = Number(document.querySelector('#gameSetSize')?.value);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100) {
      toast('Informe uma quantidade inteira de jogos entre 1 e 100.');
      return;
    }
    if (!Number.isInteger(size) || size < rules.minPicks || size > rules.maxPicks) {
      toast(`Escolha de ${rules.minPicks} a ${rules.maxPicks} dezenas por jogo.`);
      return;
    }
    const latestDrawBase = resolveLatestDrawBase(size);
    if (!latestDrawBase.valid) { toast(latestDrawBase.error); return; }
    const draws = selectedIntervalDraws();
    const sumFilter = resolveSumFilter(draws, size);
    if (!sumFilter.valid) { toast(sumFilter.error); return; }
    const parityFilter = resolveParityFilter(draws, size);
    if (!parityFilter.valid) { toast(parityFilter.error); return; }
    const borderCenterFilter = resolveBorderCenterFilter(draws, size);
    if (!borderCenterFilter.valid) { toast(borderCenterFilter.error); return; }
    const verticalFilter = resolveVerticalFilter(draws, size);
    if (!verticalFilter.valid) { toast(verticalFilter.error); return; }
    const blockRunFilter = resolveBlockRunFilter(draws, size);
    if (!blockRunFilter.valid) { toast(blockRunFilter.error); return; }
    const used = new Set(data.games.filter(game => Array.isArray(game.dezenas) && game.dezenas.length === size)
      .map(game => game.dezenas.map(Number).sort((a, b) => a - b).join('-')));
    const generated = [];
    const batchName = `Conjunto aleatório com filtros estatísticos · ${new Date().toLocaleString('pt-BR')}`;
    const maxAttempts = Math.max(2000, Math.min(100000, quantity * 2000));
    let attempts = 0;
    while (generated.length < quantity && attempts < maxAttempts) {
      attempts++;
      const dezenas = gameWithLatestDrawBase(size, latestDrawBase, (pickCount, pool) => pool ? randomGameFromPool(pickCount, pool) : randomGame(pickCount));
      const total = dezenas.reduce((sum, number) => sum + number, 0);
      const key = dezenas.join('-');
      if (used.has(key) || !sumFilterMatches(total, sumFilter) || !parityFilterMatches(dezenas, parityFilter) || !borderCenterFilterMatches(dezenas, borderCenterFilter) || !verticalFilterMatches(dezenas, verticalFilter) || !blockRunFilterMatches(dezenas, blockRunFilter)) continue;
      used.add(key);
      generated.push({
        id: crypto.randomUUID?.() || `${Date.now()}-${generated.length}-${Math.random()}`,
        nome: `${batchName} · ${size} dezenas · jogo ${String(generated.length + 1).padStart(2, '0')}`,
        observacao: appendBlockRunFilterAnnotation(appendLatestDrawBaseAnnotation(appendVerticalFilterAnnotation(appendBorderCenterFilterAnnotation(appendParityFilterAnnotation(appendSumFilterAnnotation(`Preset Aleatório · concursos #${draws[0]?.numero ?? '—'}–#${draws.at(-1)?.numero ?? '—'}${draws.length ? ` (${draws.length} registros)` : ''}.`, sumFilter), parityFilter, size), borderCenterFilter, size), verticalFilter), latestDrawBase), blockRunFilter),
        dezenas,
        updatedAt: new Date().toISOString()
      });
    }
    if (!generated.length) {
      toast('Nenhum jogo atendeu aos filtros ativos. Ajuste a faixa de soma ou de pares/ímpares e tente novamente.');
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
    toast(generated.length === quantity
      ? `${generated.length} jogos aleatórios com filtros estatísticos foram salvos individualmente.`
      : `${generated.length} de ${quantity} jogos com filtros estatísticos foram salvos; o limite de tentativas foi atingido sem completar o conjunto.`);
  }

  function interceptStatisticalGeneration(event) {
    const button = event.target.closest('[data-action="generate-game-set"]');
    const preset = document.querySelector('#statsRangePreset')?.value;
    const filterMode = sumFilterSettings().mode;
    const parityMode = parityFilterSettings().mode;
    const borderCenterMode = borderCenterFilterSettings().mode;
    const verticalMode = verticalFilterSettings().mode;
    const blockRunMode = blockRunFilterSettings().mode;
    const latestDrawBaseCount = Number(document.querySelector('#statsLastDrawBaseCount')?.value) || 0;
    if (!button) return;
    if (preset === 'random' && filterMode === 'off' && parityMode === 'off' && borderCenterMode === 'off' && verticalMode === 'off' && blockRunMode === 'off' && latestDrawBaseCount === 0) return;
    if (!['random', 'balanced', 'typical-sum', 'overdue', 'frequency-delay'].includes(preset)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (preset === 'balanced') generateBalancedSet();
    else if (preset === 'typical-sum') generateTypicalSumSet();
    else if (preset === 'overdue') generateOverdueSet();
    else if (preset === 'frequency-delay') generateFrequencyDelaySet();
    else generateRandomWithSumFilter();
  }

  function setEndpoint(endpoint, rawValue) {
    const draws = availableDraws();
    if (!draws.length) return;
    const min = draws[0];
    const max = draws.at(-1);
    const value = Number(rawValue);
    if (!Number.isInteger(value)) {
      refresh();
      return;
    }
    if (!rangeState) rangeState = savedRange(min, max);
    const selected = Math.min(max, Math.max(min, value));
    if (endpoint === 'start') {
      rangeState.start = selected;
      if (selected > rangeState.end) rangeState.end = selected;
    } else {
      rangeState.end = selected;
      if (selected < rangeState.start) rangeState.start = selected;
    }
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(rangeState)); } catch {}
    refresh();
    document.dispatchEvent(new CustomEvent('lotolab:stats-range-change', {
      detail: { start: rangeState.start, end: rangeState.end, drawCount: draws.filter(n => n >= rangeState.start && n <= rangeState.end).length }
    }));
  }

  document.addEventListener('change', event => {
    if (event.target.id === 'statsRangeStart') setEndpoint('start', event.target.value);
    if (event.target.id === 'statsRangeEnd') setEndpoint('end', event.target.value);
    if (event.target.id === 'statsRangePreset') {
      const value = ['balanced', 'typical-sum', 'overdue'].includes(event.target.value) ? event.target.value : 'random';
      try { localStorage.setItem(PRESET_STORAGE_KEY, value); } catch {}
      refreshPresetNote();
    }
    if (['statsSumFilterMode', 'statsSumMin', 'statsSumMax'].includes(event.target.id)) saveSumFilterFromInputs();
    if (['statsParityFilterMode', 'statsParityMin', 'statsParityMax'].includes(event.target.id)) saveParityFilterFromInputs();
    if (['statsBorderCenterFilterMode', 'statsBorderCenterMin', 'statsBorderCenterMax'].includes(event.target.id)) saveBorderCenterFilterFromInputs();
    if (event.target.id === 'statsVerticalFilterMode' || /^statsVertical(?:Min|Max)[1-5]$/.test(event.target.id)) saveVerticalFilterFromInputs();
    if (event.target.id === 'statsBlockRunFilterMode' || /^statsBlockRun(?:Min|Max)\d+$/.test(event.target.id)) saveBlockRunFilterFromInputs();
    if (event.target.id === 'statsLastDrawBaseCount') {
      const value = event.target.value === '' ? 0 : Number(event.target.value);
      if (!Number.isInteger(value) || value < 0 || value > rules.drawCount) {
        toast(`Informe uma quantidade inteira entre 0 e ${rules.drawCount}.`);
        event.target.value = String(savedLastDrawBaseCount());
      } else {
        try { localStorage.setItem(LAST_DRAW_BASE_STORAGE_KEY, String(value)); } catch {}
      }
      refreshLatestDrawBase();
    }
    if (event.target.id === 'gameSetSize') { refreshSumFilter(); refreshParityFilter(); refreshBorderCenterFilter(); refreshVerticalFilter(); refreshBlockRunFilter(); refreshLatestDrawBase(); }
  });
  document.addEventListener('click', interceptStatisticalGeneration, true);

  const observer = new MutationObserver(refresh);
  const games = document.querySelector('#games');
  if (games) observer.observe(games, { childList: true, subtree: true });
  refresh();
})();
