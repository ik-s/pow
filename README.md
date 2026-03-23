# PoW Blockchain Example

발표용으로 단순화한 실시간 PoW 검증기입니다.

숫자 데이터와 내가 시도할 `nonce`를 입력하면 내 hash를 바로 검사합니다.
동시에 프로그램이 현재 난이도의 정답 nonce를 자동으로 찾고, 그 결과를 따로 보여줍니다.

## Files

- `index.html`: 브라우저에서 여는 메인 화면
- `app.js`: 실시간 입력/채굴 UI
- `pow_core.js`: SHA-256 로직
- `pow_blockchain.py`: 예전 CLI 실험용 파일

## Run

가장 간단한 방법:

```bash
open index.html
```

또는 로컬 서버:

```bash
python3 -m http.server 8000
```

브라우저에서 `http://localhost:8000`

## Demo Flow

1. `숫자 데이터`를 넣습니다.
2. `내가 시도할 Nonce`를 넣으면 내 hash가 즉시 계산됩니다.
3. 아래 `프로그램이 찾은 정답` 영역에서 정답 nonce와 hash를 자동으로 찾습니다.
4. 내가 입력한 nonce가 성공하면 `이 nonce로 블록 확정` 버튼이 활성화됩니다.
5. 버튼을 누르면 현재 블록이 아래 `확정된 블록` 목록에 추가됩니다.
6. 바로 다음 블록이 생성되고, 이전 블록의 hash가 새 블록의 `previous hash`로 들어갑니다.
7. 이전 시도 횟수에 따라 다음 블록 난이도도 자동 조정됩니다.

## Difficulty Rule

설명용 단순화 규칙입니다.

- 2,000번보다 빨리 찾으면 다음 난이도 `+1`
- 8,000번보다 오래 걸리면 다음 난이도 `-1`
- 그 사이면 난이도 유지

실제 블록체인은 여러 블록 뒤에 더 천천히 난이도를 조정하지만, 여기서는 발표할 때 보여주기 쉽게 매 데이터마다 조정합니다.

## Hash Rule

이 화면은 아래 문자열을 그대로 SHA-256에 넣습니다.

```text
data:<숫자>|nonce:<nonce>
```

예시:

```text
data:100|nonce:25
```
