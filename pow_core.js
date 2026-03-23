(function (factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
    return;
  }

  window.PoWCore = factory();
})(function () {
  const HASH_PREFIX_LENGTH = 64;
  const INITIAL_HASH = [
    0x6a09e667,
    0xbb67ae85,
    0x3c6ef372,
    0xa54ff53a,
    0x510e527f,
    0x9b05688c,
    0x1f83d9ab,
    0x5be0cd19,
  ];
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5,
    0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
    0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
    0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7,
    0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3,
    0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5,
    0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
    0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];

  function createTimestamp() {
    return new Date().toISOString();
  }

  function rotateRight(value, shift) {
    return (value >>> shift) | (value << (32 - shift));
  }

  function sha256(message) {
    const encoder = new TextEncoder();
    const bytes = encoder.encode(message);
    const bitLength = bytes.length * 8;
    const totalLength = Math.ceil((bytes.length + 9) / 64) * 64;
    const buffer = new Uint8Array(totalLength);
    const view = new DataView(buffer.buffer);
    const hash = INITIAL_HASH.slice();
    const words = new Uint32Array(64);

    buffer.set(bytes);
    buffer[bytes.length] = 0x80;
    view.setUint32(totalLength - 8, Math.floor(bitLength / 0x100000000), false);
    view.setUint32(totalLength - 4, bitLength >>> 0, false);

    for (let offset = 0; offset < totalLength; offset += 64) {
      for (let wordIndex = 0; wordIndex < 16; wordIndex += 1) {
        words[wordIndex] = view.getUint32(offset + wordIndex * 4, false);
      }

      for (let wordIndex = 16; wordIndex < 64; wordIndex += 1) {
        const s0 = (
          rotateRight(words[wordIndex - 15], 7) ^
          rotateRight(words[wordIndex - 15], 18) ^
          (words[wordIndex - 15] >>> 3)
        ) >>> 0;
        const s1 = (
          rotateRight(words[wordIndex - 2], 17) ^
          rotateRight(words[wordIndex - 2], 19) ^
          (words[wordIndex - 2] >>> 10)
        ) >>> 0;
        words[wordIndex] = (
          words[wordIndex - 16] +
          s0 +
          words[wordIndex - 7] +
          s1
        ) >>> 0;
      }

      let a = hash[0];
      let b = hash[1];
      let c = hash[2];
      let d = hash[3];
      let e = hash[4];
      let f = hash[5];
      let g = hash[6];
      let h = hash[7];

      for (let round = 0; round < 64; round += 1) {
        const s1 = (
          rotateRight(e, 6) ^
          rotateRight(e, 11) ^
          rotateRight(e, 25)
        ) >>> 0;
        const choice = ((e & f) ^ (~e & g)) >>> 0;
        const temp1 = (h + s1 + choice + K[round] + words[round]) >>> 0;
        const s0 = (
          rotateRight(a, 2) ^
          rotateRight(a, 13) ^
          rotateRight(a, 22)
        ) >>> 0;
        const majority = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
        const temp2 = (s0 + majority) >>> 0;

        h = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
      }

      hash[0] = (hash[0] + a) >>> 0;
      hash[1] = (hash[1] + b) >>> 0;
      hash[2] = (hash[2] + c) >>> 0;
      hash[3] = (hash[3] + d) >>> 0;
      hash[4] = (hash[4] + e) >>> 0;
      hash[5] = (hash[5] + f) >>> 0;
      hash[6] = (hash[6] + g) >>> 0;
      hash[7] = (hash[7] + h) >>> 0;
    }

    return hash.map((value) => value.toString(16).padStart(8, "0")).join("");
  }

  function serializeBlock(block) {
    return JSON.stringify({
      index: block.index,
      timestamp: block.timestamp,
      transactions: block.transactions,
      previousHash: block.previousHash,
      difficulty: block.difficulty,
      nonce: block.nonce,
    });
  }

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

  function zeroHash() {
    return "0".repeat(HASH_PREFIX_LENGTH);
  }

  function normalizeTransactions(transactions) {
    return transactions
      .map((transaction) => transaction.trim())
      .filter(Boolean);
  }

  class Block {
    constructor({
      index,
      timestamp,
      transactions,
      previousHash,
      difficulty,
      nonce = 0,
      hash = "",
      miningReport = null,
    }) {
      this.index = index;
      this.timestamp = timestamp;
      this.transactions = normalizeTransactions(transactions);
      this.previousHash = previousHash;
      this.difficulty = difficulty;
      this.nonce = nonce;
      this.hash = hash;
      this.miningReport = miningReport;
    }

    calculateHash() {
      return sha256(serializeBlock(this));
    }

    async mine(options = {}) {
      const prefix = "0".repeat(this.difficulty);
      const batchSize = options.batchSize || 2500;
      const onProgress = options.onProgress || null;

      if (options.resetNonce) {
        this.nonce = 0;
      }

      this.hash = "";
      let attempts = 0;
      const startedAt = now();

      while (true) {
        const currentHash = this.calculateHash();
        attempts += 1;

        if (currentHash.startsWith(prefix)) {
          const elapsedSeconds = (now() - startedAt) / 1000;
          const hashRate = elapsedSeconds > 0 ? attempts / elapsedSeconds : attempts;
          this.hash = currentHash;
          this.miningReport = {
            action: "mined",
            attempts,
            elapsedSeconds,
            hashRate,
          };
          return this.miningReport;
        }

        this.nonce += 1;

        if (attempts % batchSize === 0) {
          const elapsedSeconds = (now() - startedAt) / 1000;
          if (onProgress) {
            onProgress({
              attempts,
              nonce: this.nonce,
              elapsedSeconds,
            });
          }
          await nextFrame();
        }
      }
    }
  }

  class Blockchain {
    constructor(difficulty) {
      if (!Number.isInteger(difficulty) || difficulty < 1) {
        throw new Error("difficulty must be an integer greater than 0");
      }

      this.difficulty = difficulty;
      this.chain = [];
    }

    async initialize(options = {}) {
      const genesisBlock = new Block({
        index: 0,
        timestamp: createTimestamp(),
        transactions: ["Genesis Block"],
        previousHash: zeroHash(),
        difficulty: this.difficulty,
      });

      await genesisBlock.mine(options);
      this.chain = [genesisBlock];
      return genesisBlock;
    }

    async addBlock(transactions, options = {}) {
      if (this.chain.length === 0) {
        throw new Error("initialize the blockchain before adding blocks");
      }

      const block = new Block({
        index: this.chain.length,
        timestamp: createTimestamp(),
        transactions: normalizeTransactions(transactions),
        previousHash: this.chain[this.chain.length - 1].hash,
        difficulty: this.difficulty,
      });

      await block.mine(options);
      this.chain.push(block);
      return block;
    }

    validate() {
      for (let position = 0; position < this.chain.length; position += 1) {
        const block = this.chain[position];
        const recalculatedHash = block.calculateHash();

        if (block.hash !== recalculatedHash) {
          return {
            valid: false,
            blockIndex: position,
            message: `Block ${block.index}의 저장된 hash가 현재 데이터와 다릅니다.`,
          };
        }

        if (!block.hash.startsWith("0".repeat(block.difficulty))) {
          return {
            valid: false,
            blockIndex: position,
            message: `Block ${block.index}의 hash가 PoW 난이도를 만족하지 않습니다.`,
          };
        }

        const expectedPreviousHash = position === 0 ? zeroHash() : this.chain[position - 1].hash;
        if (block.previousHash !== expectedPreviousHash) {
          return {
            valid: false,
            blockIndex: position,
            message: `Block ${block.index}의 previous hash가 바로 앞 블록과 연결되지 않습니다.`,
          };
        }
      }

      return {
        valid: true,
        blockIndex: null,
        message: "체인이 유효합니다.",
      };
    }
  }

  return {
    Block,
    Blockchain,
    createTimestamp,
    sha256,
    zeroHash,
  };
});
