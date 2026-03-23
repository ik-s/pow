from __future__ import annotations

import argparse
import hashlib
import json
import time
from dataclasses import dataclass
from datetime import datetime, timezone


def current_timestamp() -> str:
    return datetime.now(timezone.utc).isoformat()


@dataclass
class MiningReport:
    attempts: int
    elapsed_seconds: float
    hash_rate: float


@dataclass
class Block:
    index: int
    timestamp: str
    transactions: list[str]
    previous_hash: str
    difficulty: int
    nonce: int = 0
    hash: str = ""

    def calculate_hash(self) -> str:
        payload = json.dumps(
            {
                "index": self.index,
                "timestamp": self.timestamp,
                "transactions": self.transactions,
                "previous_hash": self.previous_hash,
                "difficulty": self.difficulty,
                "nonce": self.nonce,
            },
            sort_keys=True,
            ensure_ascii=True,
        )
        return hashlib.sha256(payload.encode("utf-8")).hexdigest()

    def mine(self) -> MiningReport:
        prefix = "0" * self.difficulty
        attempts = 0
        started_at = time.perf_counter()

        while True:
            current_hash = self.calculate_hash()
            attempts += 1

            if current_hash.startswith(prefix):
                elapsed_seconds = time.perf_counter() - started_at
                self.hash = current_hash
                hash_rate = attempts / elapsed_seconds if elapsed_seconds > 0 else float("inf")
                return MiningReport(
                    attempts=attempts,
                    elapsed_seconds=elapsed_seconds,
                    hash_rate=hash_rate,
                )

            self.nonce += 1


class Blockchain:
    def __init__(self, difficulty: int) -> None:
        if difficulty < 1:
            raise ValueError("difficulty must be at least 1")

        self.difficulty = difficulty
        self.chain: list[Block] = []
        self.genesis_report = self._create_genesis_block()

    def _create_genesis_block(self) -> MiningReport:
        genesis_block = Block(
            index=0,
            timestamp=current_timestamp(),
            transactions=["Genesis Block"],
            previous_hash="0" * 64,
            difficulty=self.difficulty,
        )
        report = genesis_block.mine()
        self.chain.append(genesis_block)
        return report

    def add_block(self, transactions: list[str]) -> tuple[Block, MiningReport]:
        previous_block = self.chain[-1]
        new_block = Block(
            index=len(self.chain),
            timestamp=current_timestamp(),
            transactions=transactions,
            previous_hash=previous_block.hash,
            difficulty=self.difficulty,
        )
        report = new_block.mine()
        self.chain.append(new_block)
        return new_block, report

    def is_valid(self) -> tuple[bool, str]:
        prefix = "0" * self.difficulty

        for position, block in enumerate(self.chain):
            recalculated_hash = block.calculate_hash()
            if block.hash != recalculated_hash:
                return False, f"Block {block.index} hash no longer matches its contents."

            if not block.hash.startswith(prefix):
                return False, f"Block {block.index} no longer satisfies the PoW target."

            expected_previous_hash = "0" * 64 if position == 0 else self.chain[position - 1].hash
            if block.previous_hash != expected_previous_hash:
                return False, f"Block {block.index} is no longer linked to the previous block."

        return True, "Blockchain is valid."


def sample_transactions(block_number: int) -> list[str]:
    return [
        f"Alice -> Bob: {block_number * 3} coins",
        f"Bob -> Charlie: {block_number + 1} coins",
        f"Miner reward -> Miner-{block_number}: 50 coins",
    ]


def print_block(block: Block, report: MiningReport) -> None:
    print(f"Block {block.index}")
    print(f"  Timestamp      : {block.timestamp}")
    print(f"  Previous Hash  : {block.previous_hash}")
    print(f"  Nonce          : {block.nonce}")
    print(f"  Hash           : {block.hash}")
    print(f"  Attempts       : {report.attempts}")
    print(f"  Mining Time    : {report.elapsed_seconds:.4f}s")
    print(f"  Hash Rate      : {report.hash_rate:,.0f} hashes/s")
    print("  Transactions")
    for transaction in block.transactions:
        print(f"    - {transaction}")
    print()


def run_demo(difficulty: int, blocks: int, tamper_demo: bool) -> None:
    blockchain = Blockchain(difficulty=difficulty)

    print("Simple Proof-of-Work Blockchain Demo")
    print(f"Difficulty target : {'0' * difficulty}...")
    print(f"Blocks to mine    : {blocks}")
    print()

    print("Genesis block mined")
    print_block(blockchain.chain[0], blockchain.genesis_report)

    for block_number in range(1, blocks + 1):
        block, report = blockchain.add_block(sample_transactions(block_number))
        print(f"Mining block {block_number}")
        print_block(block, report)

    is_valid, message = blockchain.is_valid()
    print(f"Chain validation  : {is_valid}")
    print(f"Validation detail : {message}")
    print()

    if tamper_demo and len(blockchain.chain) > 1:
        print("Tamper demo")
        blockchain.chain[1].transactions[0] = "Mallory -> Eve: 999 coins"
        is_valid, message = blockchain.is_valid()
        print("  Changed the first mined block after PoW completed.")
        print(f"  Chain validation  : {is_valid}")
        print(f"  Validation detail : {message}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="A small educational blockchain demo with Proof of Work."
    )
    parser.add_argument(
        "--difficulty",
        type=int,
        default=4,
        help="Number of leading zeroes required in the block hash.",
    )
    parser.add_argument(
        "--blocks",
        type=int,
        default=3,
        help="How many additional blocks to mine after the genesis block.",
    )
    parser.add_argument(
        "--tamper-demo",
        action="store_true",
        help="Mutate a mined block after the chain is built to show validation failure.",
    )
    args = parser.parse_args()

    if args.difficulty < 1:
        parser.error("--difficulty must be at least 1")

    if args.blocks < 1:
        parser.error("--blocks must be at least 1")

    return args


def main() -> None:
    args = parse_args()
    run_demo(
        difficulty=args.difficulty,
        blocks=args.blocks,
        tamper_demo=args.tamper_demo,
    )


if __name__ == "__main__":
    main()
