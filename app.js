document.addEventListener("DOMContentLoaded", () => {
  const { sha256 } = window.PoWCore;
  const MIN_DIFFICULTY = 1;
  const MAX_DIFFICULTY = 6;
  const TARGET_MIN_ATTEMPTS = 2000;
  const TARGET_MAX_ATTEMPTS = 8000;
  const BATCH_SIZE = 1000;

  const elements = {
    numberInput: document.querySelector("#numberInput"),
    nonceInput: document.querySelector("#nonceInput"),
    resetButton: document.querySelector("#resetButton"),
    finalizeButton: document.querySelector("#finalizeButton"),
    currentBlockIndexOutput: document.querySelector("#currentBlockIndexOutput"),
    previousHashOutput: document.querySelector("#previousHashOutput"),
    currentDifficultyOutput: document.querySelector("#currentDifficultyOutput"),
    payloadOutput: document.querySelector("#payloadOutput"),
    targetOutput: document.querySelector("#targetOutput"),
    hashOutput: document.querySelector("#hashOutput"),
    statusOutput: document.querySelector("#statusOutput"),
    roundMessageOutput: document.querySelector("#roundMessageOutput"),
    miningStatusOutput: document.querySelector("#miningStatusOutput"),
    answerNonceOutput: document.querySelector("#answerNonceOutput"),
    answerHashOutput: document.querySelector("#answerHashOutput"),
    answerAttemptsOutput: document.querySelector("#answerAttemptsOutput"),
    answerTimeOutput: document.querySelector("#answerTimeOutput"),
    nextDifficultyOutput: document.querySelector("#nextDifficultyOutput"),
    adjustmentOutput: document.querySelector("#adjustmentOutput"),
    chainOutput: document.querySelector("#chainOutput"),
  };

  const state = {
    chain: [],
    currentDifficulty: 3,
    pendingDifficulty: 3,
    activeMiningToken: 0,
    currentGuess: null,
    currentAnswer: null,
  };

  function now() {
    if (typeof performance !== "undefined" && typeof performance.now === "function") {
      return performance.now();
    }

    return Date.now();
  }

  function nextFrame() {
    return new Promise((resolve) => {
      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(() => resolve());
        return;
      }

      setTimeout(resolve, 0);
    });
  }

  function formatNumber(value) {
    return value.toLocaleString();
  }

  function formatSeconds(value) {
    return `${value.toFixed(4)}s`;
  }

  function buildPayload(numberValue, nonceValue) {
    const context = getCurrentBlockContext();
    return [
      `index:${context.index}`,
      `previous:${context.previousHash}`,
      `data:${numberValue}`,
      `difficulty:${context.difficulty}`,
      `nonce:${nonceValue}`,
    ].join("|");
  }

  function normalizeNumber(value) {
    const trimmed = value.trim();
    return trimmed === "" ? "0" : trimmed;
  }

  function normalizeNonce(value) {
    const parsed = Number.parseInt(value, 10);
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : 0;
  }

  function getTargetPrefix(difficulty) {
    return "0".repeat(difficulty);
  }

  function zeroHash() {
    return "0".repeat(64);
  }

  function getCurrentBlockContext() {
    const lastBlock = state.chain[state.chain.length - 1];
    return {
      index: state.chain.length,
      previousHash: lastBlock ? lastBlock.hash : zeroHash(),
      difficulty: state.currentDifficulty,
    };
  }

  function renderChain() {
    if (state.chain.length === 0) {
      elements.chainOutput.innerHTML = '<p class="empty-message">아직 확정된 블록이 없습니다.</p>';
      return;
    }

    elements.chainOutput.innerHTML = state.chain.map((block) => `
      <article class="chain-item">
        <div><strong>Block ${block.index}</strong></div>
        <div>data: ${block.data}</div>
        <div>difficulty: ${block.difficulty}</div>
        <div>nonce: ${block.nonce}</div>
        <div>hash: <code>${block.hash}</code></div>
        <div>previous: <code>${block.previousHash}</code></div>
      </article>
    `).join("");
  }

  function setStatus(isValid, difficulty) {
    elements.statusOutput.textContent = isValid
      ? `성공: hash가 ${"0".repeat(difficulty)}로 시작합니다.`
      : `실패: hash가 ${"0".repeat(difficulty)}로 시작하지 않습니다.`;
    elements.statusOutput.dataset.valid = isValid ? "true" : "false";
    elements.finalizeButton.disabled = !isValid;
    elements.roundMessageOutput.textContent = isValid
      ? "현재 nonce로 블록을 확정할 수 있습니다."
      : "유효한 nonce를 찾으면 블록 확정 버튼이 활성화됩니다.";
  }

  function renderGuess() {
    const numberValue = normalizeNumber(elements.numberInput.value);
    const nonceValue = normalizeNonce(elements.nonceInput.value);
    const context = getCurrentBlockContext();
    const difficulty = context.difficulty;
    const payload = buildPayload(numberValue, String(nonceValue));
    const hash = sha256(payload);
    const targetPrefix = getTargetPrefix(difficulty);
    const isValid = hash.startsWith(targetPrefix);

    state.currentGuess = {
      ...context,
      data: numberValue,
      nonce: nonceValue,
      payload,
      hash,
      isValid,
    };

    elements.currentBlockIndexOutput.textContent = String(context.index);
    elements.previousHashOutput.textContent = context.previousHash;
    elements.currentDifficultyOutput.textContent = `${difficulty}`;
    elements.payloadOutput.textContent = payload;
    elements.targetOutput.textContent = `${targetPrefix}...`;
    elements.hashOutput.textContent = hash;
    setStatus(isValid, difficulty);
  }

  function getNextDifficulty(attempts, difficulty) {
    if (attempts < TARGET_MIN_ATTEMPTS && difficulty < MAX_DIFFICULTY) {
      return {
        difficulty: difficulty + 1,
        reason: `${formatNumber(attempts)}번 만에 정답을 찾아서 다음 난이도를 1 올립니다.`,
      };
    }

    if (attempts > TARGET_MAX_ATTEMPTS && difficulty > MIN_DIFFICULTY) {
      return {
        difficulty: difficulty - 1,
        reason: `${formatNumber(attempts)}번이 걸려서 다음 난이도를 1 내립니다.`,
      };
    }

    return {
      difficulty,
      reason: `${formatNumber(attempts)}번으로 목표 범위에 들어서 다음 난이도를 유지합니다.`,
    };
  }

  function renderMiningStart() {
    state.currentAnswer = null;
    elements.miningStatusOutput.textContent = "정답을 찾는 중...";
    elements.answerNonceOutput.textContent = "-";
    elements.answerHashOutput.textContent = "-";
    elements.answerAttemptsOutput.textContent = "0";
    elements.answerTimeOutput.textContent = "-";
    elements.nextDifficultyOutput.textContent = "-";
    elements.adjustmentOutput.textContent = `현재 난이도 ${state.currentDifficulty}로 새 데이터를 채굴 중입니다.`;
  }

  function renderMiningProgress(attempts, nonce) {
    elements.miningStatusOutput.textContent = `정답을 찾는 중... nonce ${formatNumber(nonce)} 확인`;
    elements.answerAttemptsOutput.textContent = formatNumber(attempts);
  }

  function renderSolvedAnswer(answer) {
    state.currentAnswer = answer;
    elements.miningStatusOutput.textContent = "정답을 찾았습니다.";
    elements.answerNonceOutput.textContent = String(answer.nonce);
    elements.answerHashOutput.textContent = answer.hash;
    elements.answerAttemptsOutput.textContent = formatNumber(answer.attempts);
    elements.answerTimeOutput.textContent = formatSeconds(answer.elapsedSeconds);
    elements.nextDifficultyOutput.textContent = String(answer.nextDifficulty.difficulty);
    elements.adjustmentOutput.textContent = answer.nextDifficulty.reason;
  }

  async function mineCorrectNonce(numberValue, difficulty, miningToken) {
    const targetPrefix = getTargetPrefix(difficulty);
    const startedAt = now();
    const context = getCurrentBlockContext();
    let nonce = 0;
    let attempts = 0;

    while (true) {
      if (miningToken !== state.activeMiningToken) {
        return;
      }

      const payload = buildPayload(numberValue, String(nonce));
      const hash = sha256(payload);
      attempts += 1;

      if (hash.startsWith(targetPrefix)) {
        if (miningToken !== state.activeMiningToken) {
          return;
        }

        const elapsedSeconds = (now() - startedAt) / 1000;
        const nextDifficulty = getNextDifficulty(attempts, difficulty);
        state.pendingDifficulty = nextDifficulty.difficulty;
        renderSolvedAnswer({
          ...context,
          data: numberValue,
          nonce,
          hash,
          attempts,
          elapsedSeconds,
          nextDifficulty,
        });
        renderGuess();
        return;
      }

      nonce += 1;

      if (attempts % BATCH_SIZE === 0) {
        renderMiningProgress(attempts, nonce);
        await nextFrame();
      }
    }
  }

  function startLiveRound() {
    state.currentDifficulty = state.pendingDifficulty;
    renderGuess();
    renderMiningStart();

    const numberValue = normalizeNumber(elements.numberInput.value);
    const miningToken = state.activeMiningToken + 1;
    state.activeMiningToken = miningToken;
    void mineCorrectNonce(numberValue, state.currentDifficulty, miningToken);
  }

  function finalizeCurrentBlock() {
    if (!state.currentGuess || !state.currentGuess.isValid) {
      return;
    }

    const difficultyDecision = state.currentAnswer
      ? state.currentAnswer.nextDifficulty
      : getNextDifficulty(state.currentGuess.nonce + 1, state.currentGuess.difficulty);

    state.chain.push({
      index: state.currentGuess.index,
      previousHash: state.currentGuess.previousHash,
      difficulty: state.currentGuess.difficulty,
      data: state.currentGuess.data,
      nonce: state.currentGuess.nonce,
      hash: state.currentGuess.hash,
      payload: state.currentGuess.payload,
    });

    state.pendingDifficulty = difficultyDecision.difficulty;
    elements.nonceInput.value = "0";
    renderChain();
    startLiveRound();
    elements.roundMessageOutput.textContent = `Block ${state.chain.length - 1}을 확정했고, Block ${state.chain.length}이 준비되었습니다.`;
  }

  function reset() {
    state.chain = [];
    state.currentDifficulty = 3;
    state.pendingDifficulty = 3;
    elements.numberInput.value = "100";
    elements.nonceInput.value = "0";
    renderChain();
    startLiveRound();
  }

  elements.finalizeButton.addEventListener("click", finalizeCurrentBlock);
  elements.resetButton.addEventListener("click", reset);
  elements.numberInput.addEventListener("input", startLiveRound);
  elements.nonceInput.addEventListener("input", renderGuess);

  reset();
});
