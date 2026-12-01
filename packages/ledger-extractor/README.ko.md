# @heripo/ledger-extractor

> 고고학 보고서 데이터를 위한 고고학 데이터 원장 추출 라이브러리

[![npm version](https://img.shields.io/npm/v/@heripo/ledger-extractor.svg)](https://www.npmjs.com/package/@heripo/ledger-extractor)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D24-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
![coverage](https://img.shields.io/badge/coverage-100%25-brightgreen)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](../../LICENSE)

[English](./README.md) | **한국어**

> **참고**: 프로젝트 개요, 설치 방법, 로드맵은 [루트 README](../../README.ko.md)를 먼저 확인하세요.

`@heripo/ledger-extractor`는 `@heripo/document-processor`가 만든 `ProcessedDocument`를 `archaeology-ledger.v1` 원장으로 바꿉니다. 원장에는 조사된 객체(유적·조사구역·트렌치·층위·유구·유물·침몰선)마다 기록 하나와, 그 객체를 설명하는 원문 문장·표 칸, 정확한 출처 위치, 상위 계층, 도면·사진 참조, 속성, 객체 간 관계, 검수 항목, 검증 보고가 담깁니다. 원문은 바꾸지 않고 그대로 잘라 담으며 다시 쓰거나 변환·정규화하지 않습니다. 코드와 모델이 정하지 못한 것은 사람이 결정할 검수 항목으로 남깁니다.

모델 호출은 별도 단계에서 일어나며, 각 단계는 호출자가 체크포인트로 보관하고 재현할 수 있도록 프롬프트·원응답·사용량을 돌려줍니다. 그다음 `buildArchaeologyLedger()`가 저장된 결과로 원장을 결정론적으로, 모델 호출 없이 조립하므로 같은 입력이면 항상 같은 원장이 나옵니다.

> **실험적 형식**: `archaeology-ledger.v1`의 필드와 검수 항목, 지시문은 0.2.x 릴리스 안에서도 이전 형식 변환 없이 바뀔 수 있습니다. 원본 전처리 문서를 보관해 두고 업그레이드 뒤에는 원장을 다시 만드세요.

> **검증 범위 한계**: 원장 단계는 보고서 3종(『태안 마도 해역 수중발굴조사』, 『부여 화지산 백제과원 및 둘레길 조성사업부지내 유적』, 『거제 사등성 하수관로 매설구간 내 유적 발굴조사』)만 대상으로 개발하고 측정했습니다. 다른 유형과 형식의 보고서에서는 부족한 점이 많을 수 있습니다.

## 목차

- [파이프라인](#파이프라인)
- [주요 기능](#주요-기능)
- [설치](#설치)
- [사용법](#사용법)
- [입력 계약](#입력-계약)
- [비용 상한](#비용-상한)
- [S0: 전체 문서 자원 색인](#s0-전체-문서-자원-색인)
- [원장의 구성](#원장의-구성)
- [추출 미리보기](#추출-미리보기)
- [더 읽을 문서](#더-읽을-문서)
- [라이선스](#라이선스)

## 파이프라인

```mermaid
flowchart TB
    DOC["ProcessedDocument"] --> S0["S0 자원 색인<br/>buildDocumentResourceIndex"]
    S0 --> PROF["[LLM] 보고서 프로필<br/>prepareReportProfile"]
    PROF --> SCOPE["범위 보완<br/>completeReportScope"]
    SCOPE --> DISC["[LLM] 후보 탐색<br/>discoverCandidateUnit"]
    DISC --> DEDUP["[LLM] 중복 검토<br/>deduplicateCandidateBlocks"]
    DEDUP --> PLAN["배정 계획<br/>prepareContentAttachment"]
    PLAN --> ATT["[LLM] 얇은 원문 배정<br/>attachContentThinUnit"]
    ATT --> B1["1차 조립<br/>buildArchaeologyLedger"]
    B1 --> PAR["[LLM] 부모 판단<br/>judgeRelationParentBatch"]
    PAR --> B2["최종 조립<br/>buildArchaeologyLedger"]
    B2 --> OUT["archaeology-ledger.v1"]
```

`[LLM]`이 붙은 단계는 호출자의 모델을 부르고, 나머지 단계는 결정론적이며 모델을 부르지 않습니다. `buildArchaeologyLedger`만 두 번 실행합니다. 1차 조립이 코드가 정하지 못한 부모 질문을 드러내고, 최종 조립이 그 판단 결과를 다시 받아들입니다.

| 단계             | 진입 함수                                                                                             | 모델 호출                                   | 결과                                      | 사람이 주입할 수 있는 것                             |
| ---------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------- | ----------------------------------------- | ---------------------------------------------------- |
| 자원 색인        | `buildDocumentResourceIndex`, `queryDocumentResources`                                                | 없음                                        | 출처 조회 색인                            | —                                                    |
| 보고서 프로필    | `collectReportSignals`, `prepareReportProfile`, `routeReport`                                         | 분류 1회                                    | `report-profile.v1`                       | 사람이 확정한 `ReportProfile`                        |
| 범위 보완        | `completeReportScope`                                                                                 | 없음                                        | `report-scope-completion.v2`              | `scopeChapterIds`                                    |
| 후보 탐색        | `prepareCandidateDiscovery`, `discoverCandidateUnit`                                                  | 묶음당 1~2회                                | 후보 풀                                   | 검토한 묶음(`prepareCandidateDiscoveryRetry`)        |
| 중복 검토        | `deduplicateCandidateBlocks`, `assembleCandidateDeduplication`                                        | 불확실 블록당 1회                           | `ledger-candidate-groups.v1`              | — (불확실한 동일성은 검수 항목)                      |
| 원문 배정        | `prepareContentAttachment`, `attachContentThinUnit`                                                   | 묶음당 2~4회, 코드가 전부 정하는 묶음은 0회 | `ledger-content-attachments.v2`           | 얇은 배정 규칙(`resolveContentAttachmentThinPolicy`) |
| 부모와 장소 이름 | `collectRelationSignals`, `resolveRelationParents`, `judgeRelationParentBatch`, `proposePlaceAliases` | 묶음당 3회, 약칭 제안을 쓰면 2회 추가       | `relation-parents.v2`, `place-aliases.v1` | 장소 약칭 표(`place-aliases.v1`)                     |
| 매체·속성·관계   | `applyLedgerMedia`, `applyLedgerAttributes`, `applyLedgerLinks`                                       | 없음                                        | 원장의 각 부분                            | —                                                    |
| 검증             | `validateArchaeologyLedger`, `applyLedgerValidation`                                                  | 없음                                        | `ledger-validation.v1`                    | —                                                    |
| 조립             | `buildArchaeologyLedger`                                                                              | 없음                                        | `archaeology-ledger.v1`                   | 저장한 판단·약칭 표·탐색 범위                        |

모델 응답은 코드가 검사하되 고치지 않습니다. 한 단계가 여러 번 실행될 때는 실행 결과가 일치할 때만 결정을 받아들입니다.

```mermaid
flowchart LR
    R1["실행 r1"] --> CMP{"r1과 r2가 같은가?"}
    R2["실행 r2"] --> CMP
    CMP -->|예| OK["확정<br/>basis: model_unanimous"]
    CMP -->|아니오| R3["결선 실행 r3"]
    R3 --> MAJ{"r3가 한쪽과 같은가?"}
    MAJ -->|예| MJ["확정<br/>basis: model_majority"]
    MAJ -->|아니오| REV["사람이 볼 검수 항목"]
```

원문 배정의 기본 2회 실행 경로가 이 규칙을 씁니다. 응답이 불완전한 실행은 다수결에 쓰지 않고 다른 실행으로 대체하며, 다른 사유로 검수에 간 구간(기본 규칙의 조사구역, 묶음 전체 검수)은 결선으로 정하지 않습니다. 부모 판단은 더 엄격해서 세 번 실행한 결과가 모두 같을 때만 부모를 정하고, 그 밖에는 `parent` 검수 항목이 됩니다.

각 단계의 자세한 설명은 [파이프라인 레퍼런스](https://github.com/heripo-lab/heripo-engine/blob/main/packages/ledger-extractor/docs/pipeline.ko.md)에 있습니다.

## 주요 기능

- **체크포인트 가능한 모델 단계**: 모든 호출이 실제 프롬프트·원응답·사용량·검사 결과를 돌려주므로, 저장했다가 모델을 다시 부르지 않고 재현하고 재조립할 수 있습니다
- **코드 먼저, 모델은 나중**: 범위 보완, 번호로 확정되는 병합, 행 소유, 도면·사진 참조, 속성, 관계는 코드가 결정론적으로 정하고, 코드가 정할 수 없는 것만 모델에 묻습니다
- **고치지 않고 합의로**: 잘못되었거나 엇갈리는 모델 응답은 고치지 않고 검수로 보냅니다
- **사람이 정할 수 있는 지점**: 보고서 프로필, 탐색 범위, 재실행 묶음, 얇은 배정 규칙, 장소 약칭을 추론 대신 주입할 수 있습니다
- **비용 상한**: `createSpendGuard`(`@heripo/shared`에서 재수출)가 한 실행의 모든 모델 호출에 걸쳐 호출 수와 토큰을 제한합니다
- **결정론적 조립**: `buildArchaeologyLedger`가 오프라인 단계를 순서대로 실행하므로 같은 저장 결과에서 항상 같은 원장이 나옵니다

## 설치

```bash
pnpm add @heripo/ledger-extractor
# 아래 예제에서 쓰는 AI SDK 제공자
pnpm add @ai-sdk/anthropic
```

## 사용법

모델 단계를 차례로 실행하고 그 결과는 호출자가 저장하며, 원장은 마지막에 오프라인으로 조립합니다. 아래의 `baseModel`은 구조화 출력을 지원하는 AI SDK `LanguageModel`이면 됩니다. 예제는 `@ai-sdk/anthropic`으로 Claude Haiku 5.5를 씁니다.

```typescript
import { anthropic } from '@ai-sdk/anthropic';
import {
  assembleCandidateDeduplication,
  assembleCandidateDiscovery,
  assembleContentAttachmentThin,
  attachContentThinUnit,
  buildArchaeologyLedger,
  buildDocumentResourceIndex,
  collectReportSignals,
  completeReportScope,
  createRelationParentRequests,
  createSpendGuard,
  deduplicateCandidateBlocks,
  discoverCandidateUnit,
  judgeRelationParentBatch,
  parseProcessedDocument,
  prepareCandidateDiscovery,
  prepareContentAttachment,
  prepareReportProfile,
  reportProfileSha256,
  resolveContentAttachmentThinPolicy,
} from '@heripo/ledger-extractor';
import { createHash } from 'crypto';
import { readFileSync } from 'fs';

const raw = readFileSync('processed-document.json');
const document = parseProcessedDocument(JSON.parse(raw.toString('utf8')));
const inputSha256 = createHash('sha256').update(raw).digest('hex');
const index = buildDocumentResourceIndex(document);
const baseModel = anthropic('claude-haiku-5-5'); // ANTHROPIC_API_KEY를 읽습니다

// 한 실행의 모든 모델 호출이 함께 쓰는 예산
const guard = createSpendGuard({ maxCalls: 2000, maxTotalTokens: 30_000_000 });
const model = guard.wrap(baseModel);

// 1. 보고서 프로필: 분류 호출 1회(또는 사람이 확정한 `profile` 주입)
const { profile } = await prepareReportProfile(document, index, {
  inputSha256,
  model,
});
if (!profile) throw new Error('분류가 프로필을 제안하지 못했습니다');

// 2. 제안된 범위를 조사내용 장으로 보완
const discoveryScope = completeReportScope(
  index,
  collectReportSignals(document, index, { inputSha256 }),
  profile.scopeChapterIds,
);

// 3. 후보 탐색과 중복 검토
const discoveryPlan = prepareCandidateDiscovery(index, {
  scopeChapterId: discoveryScope.scopeChapterIds,
  inputSha256,
  maxTextChars: 8000,
  tableRowsPerUnit: 12,
});
const audits = [];
for (const unit of discoveryPlan.units)
  audits.push(await discoverCandidateUnit(unit, { model, maxRetries: 0 }));
const discovery = await assembleCandidateDiscovery(discoveryPlan, audits);
const groups = assembleCandidateDeduplication(
  discoveryPlan,
  discovery,
  await deduplicateCandidateBlocks(discoveryPlan, discovery, {
    model,
    maxRetries: 0,
  }),
);

// 4. 배정 계획(호출 없음)과 모든 묶음의 얇은 원문 배정
const { policy, decisions } = resolveContentAttachmentThinPolicy(profile);
const plan = await prepareContentAttachment(
  index,
  discoveryPlan,
  discovery,
  groups,
  {
    inputSha256,
    candidateSnapshotId: 'discovery-run-1',
    pdfPageNumbers: Object.keys(document.pageRangeMap).map(Number),
    maxUnitChars: 8000,
    thinPolicy: policy,
    thinPolicyDecisions: decisions,
    profile: {
      profileSha256: await reportProfileSha256(profile),
      source: profile.source,
    },
  },
);
const results = [];
for (const unit of plan.units)
  results.push(await attachContentThinUnit(plan, unit, { model }));
const attachments = assembleContentAttachmentThin(plan, results);

// 5. 한 번 조립해 코드가 남긴 부모 질문을 받고, 판단한 뒤
//    최종 원장을 조립합니다(조립 자체는 모델을 부르지 않습니다)
const now = new Date().toISOString();
const meta = {
  ledgerId: 'ledger-1',
  extractorVersion: '0.2.0',
  extractedAt: now,
  createdAt: now,
};
const first = await buildArchaeologyLedger({
  document,
  plan,
  attachments,
  meta,
  discoveryScope,
});
const parentJudgments = [];
for (const request of createRelationParentRequests(
  plan,
  first.result,
  first.stages.parents,
))
  parentJudgments.push(
    ...(await judgeRelationParentBatch(request, { model })).judgments,
  );
const { result: ledger, validation } = await buildArchaeologyLedger({
  document,
  plan,
  attachments,
  meta,
  discoveryScope,
  parentJudgments,
  droppedProposals: discovery.issues,
});

console.log(ledger.records.length, validation.status, guard.used());
```

감사 기록·호출·결과는 받는 즉시 저장하세요. 각 단계는 저장된 결과로 모델을 다시 부르지 않고 재조립할 수 있습니다.

## 입력 계약

`pageRangeMap`의 키와 `pdfPageNo`는 1 이상의 정수입니다. 논리 페이지인 `startPageNo`, `endPageNo`, `Chapter.pageNo`는 본문 1쪽 기준의 음수·0·양의 정수를 허용하며 소수는 거부합니다.

- 입력은 단일 `ProcessedDocument` JSON입니다(`packages/model/src/types/processed-document.ts` 참고). ZIP, manifest, 이미지 파일 묶음은 받지 않습니다.
- `ProcessedImage.path`에는 로컬 파일 경로나 B2 object key가 아니라 `heripo-web` export 스크립트가 생성한 **완전한 public CDN URL**이 들어와야 합니다. 이 URL은 그대로 소비되며, fetch·서명·변환하지 않습니다.
- 입력 문서를 변경(mutate)하지 않습니다.

## 비용 상한

`createSpendGuard(caps?)`는 한 실행의 모든 모델 호출이 함께 쓰는 예산 하나를 돌려줍니다. `@heripo/shared`에서 `SpendLimitError`, `spendInputTokenBound`, `SPEND_GUARD_DEFAULT_MAX_OUTPUT_TOKENS`(32,000), `SPEND_GUARD_ATTEMPT_OVERHEAD_TOKENS`(1,000)와 함께 다시 내보냅니다.

- `guard.wrap(model, { defaultMaxOutputTokens? })`는 스키마 재시도와 동시 호출을 포함한 모든 제공자 시도가 보내기 전에 최악의 경우를 예약하고, 제공자가 보고한 사용량으로 정산하는 모델을 돌려줍니다. 최악의 경우는 직렬화한 프롬프트·스키마·도구의 `spendInputTokenBound`에 그 시도의 출력 한도를 더한 값입니다.
- 예약이 `maxCalls`나 `maxTotalTokens`를 넘으면 제공자를 부르지 않고 `SpendLimitError`를 던집니다. 상한이 있으면 출력 한도가 없는 시도에 `defaultMaxOutputTokens`를 주고, URL이나 제공자 참조로 파일을 넘기는 프롬프트는 크기를 알 수 없으므로 거절합니다. 실패한 시도는 예약 전체를 그대로 쓴 것으로 두며, 한 시도가 예약보다 많이 쓰면 그 뒤의 예약은 모두 거절합니다.
- `reserve(label, amount)`는 제공자 일괄 처리 API처럼 다른 경로로 보내는 호출의 최악의 경우를 정산할 때까지 잡아 둡니다. `used()`, `left()`, `refused()`는 정산된 사용량, 상한에 남은 양, 마지막 거절을 알려 줍니다. 실패한 호출을 결과로 바꾸는 단계는 뒤에 `refused()`를 확인해, 상한에 닿은 실행이 묻지 못한 채로 계속하지 않고 멈추게 할 수 있습니다.
- 상한이 없으면 세기만 합니다. 한도에 닿지 않으며 감싼 시도는 자기 출력 한도를 그대로 씁니다.

## S0: 전체 문서 자원 색인

`buildDocumentResourceIndex(document)`는 LLM 호출과 I/O 없이 장·텍스트·이미지·표·실제 grid 셀·각주 전체를 색인합니다. `queryDocumentResources(index, query)`는 종류, 직접 소속 장, 정확한 자원 ID, 정확한 sourceRef, PDF 페이지, 음수·0을 포함한 논리 페이지, 문자 그대로의 부분 문자열 필터를 AND로 조합합니다.

```typescript
import {
  buildDocumentResourceIndex,
  queryDocumentResources,
} from '@heripo/ledger-extractor';

const index = buildDocumentResourceIndex(document);
const matches = queryDocumentResources(index, { text: '우물' });
const page = queryDocumentResources(index, { pdfPageNo: 122 });
const source = queryDocumentResources(index, { sourceRef: '#/texts/5616' });
```

원문과 직접 장 소속을 그대로 보존하며, 소속 없는 매체와 복수 소속도 유지합니다. 캡션 참조는 해당 이미지·표로 조회됩니다. 셀은 부모 표의 참조와 실제 grid 배열의 0부터 시작하는 좌표를 사용하며 병합 생략 칸을 복원하지 않습니다. ID·출처·페이지 매핑이 없으면 없는 상태를 유지하고, 장의 논리 시작 페이지에서 PDF 페이지를 추정하지 않으며, 목록은 PDF 읽기 순서를 복원한 결과가 아닌 입력 저장 순서입니다. `key`는 해당 입력 스냅샷 내부 위치를 가리키는 JSON pointer이며 버전 간 원장 ID가 아니므로, 색인을 내보낼 때 입력 파일 해시를 함께 보관하세요.

S0는 출처 조회 단계입니다. 조사 범위 판정과 고고학 객체 등록은 하지 않습니다.

## 원장의 구성

`buildArchaeologyLedger`는 `BuildArchaeologyLedgerResult`를 돌려줍니다. 원장 자체는 `result`에 있고, 그 밖에 `validation` 보고서와 `placeAliases` 적용 결과, 각 단계가 만든 `stages`가 함께 들어 있습니다. 그 `result`가 `ArchaeologyLedgerResult`로, 엔진이 추출한 것과 정하지 못해 남긴 것을 나누어 담습니다. 그 안의 `ledger`는 머리글로 전처리 문서·추출기·지시문 버전, 후보 스냅샷, 적용한 보고서 프로필과 장소 약칭 표, `validationStatus`를 담습니다.

| 부분                                         | 담는 내용                                                                                   |
| -------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `records`                                    | 등록된 객체마다 기록 하나. 종류와 원문 식별자·이름                                          |
| `records[].content`                          | 바꾸지 않고 잘라 담은 원문 문장·표 구절. 같은 글자는 발췌 하나를 공유                       |
| `sources`                                    | 각 발췌의 위치: 자원 key와 문자 구간, PDF 쪽, 장, 칸, 그리고 배정 근거                      |
| `records[].parentRecordId`, `parentEvidence` | 코드나 모델이 정한 부모와 `parentBasis`(`code`·`judgment`·`alias`), 그 근거 원문            |
| `attributes`                                 | 표와 본문에서 쓰인 그대로 가져온 속성과 단위 표기, 위치                                     |
| `mediaReferences`, `mediaCandidates`         | 인용 번호와 캡션으로 이은 도면·사진 참조, 그리고 어느 이미지인지 정할 수 없는 같은 쪽 후보  |
| `links`                                      | 보고서의 표현을 그대로 이름으로 쓴 기록 간 관계(중복·파괴·인접·거리)                        |
| `layerMentions`                              | 문장에 이름이 나왔지만 어떤 실행도 배정하지 않은 층위. 검수 없이 관계 후보로 남김           |
| `reviewItems`                                | 사람이 정할 것: `segment`·`identity`·`parent`·`link`·`attribute`·`media`·`profile_decision` |
| `issues`                                     | 조립·매체·속성·관계·검증 단계가 남긴 `{ code, severity, stage, … }` 기록                    |
| `pending`                                    | 아직 실행하지 않은 부분. 소비자가 빈 결과가 아니라 미실행으로 표시할 수 있게 함             |
| `ledger.validationStatus`                    | `applyLedgerValidation`이 `passed`·`warnings`·`failed`를 정할 때까지 `not_run`              |

`validateArchaeologyLedger`는 조립된 원장을 그 원본 전처리 문서와 대조해 구조·계층·출처·원문 일치를 검사하며, 원장을 바꾸지 않습니다.

## 추출 미리보기

`LedgerExtractor.extract()`는 이 패키지의 첫 번째 수직 슬라이스로, 모델 없이 확인하는 작은 기능으로 남겨 두었습니다. `ProcessedDocument`를 집계 카운트와 대표 샘플로 구성된 `LedgerExtractionPreview`로 요약해, 데이터가 원장 단계까지 온전히 전달되었음을 확인합니다. 챕터·텍스트 블록과 모든 표의 grid 셀을 트리 전체에서 집계하고, 샘플은 `sampleLimit`으로 제한하며, 로그는 모두 주입된 로거로 보냅니다.

```typescript
import {
  LedgerExtractor,
  parseProcessedDocument,
} from '@heripo/ledger-extractor';
import { readFileSync } from 'fs';

// 1. unknown 입력(예: 업로드된 processed-document.json) 검증
const raw = JSON.parse(readFileSync('processed-document.json', 'utf8'));
const document = parseProcessedDocument(raw);

// 2. 추출 미리보기 실행
const extractor = new LedgerExtractor({
  logger: console, // debug/info/warn/error 로거면 됩니다
  sampleLimit: 5,
});
const preview = await extractor.extract(document);

console.log(preview.counts);
// { chapters: 24, textBlocks: 831, images: 173, tables: 48, tableCells: 1240, footnotes: 91 }
console.log(preview.samples.images[0]?.url);
// https://cdn.example.com/images/report-id/file-id/image.png
```

| API                             | 설명                                                                                                                                      |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `parseProcessedDocument(input)` | unknown 값을 검증해 타입이 있는 `ProcessedDocument`를 돌려줍니다. 실패하면 문제 목록을 담은 `ProcessedDocumentValidationError`를 던집니다 |
| `new LedgerExtractor(options?)` | `logger`(기본: 아무것도 하지 않음)와 `sampleLimit`(기본 `5`)                                                                              |
| `extract(document)`             | 집계(`chapters`, `textBlocks`, `images`, `tables`, `tableCells`, `footnotes`)와 샘플(`chapterTitles`, `textBlocks`, `images`, `tables`)   |

## 더 읽을 문서

- [파이프라인 레퍼런스](https://github.com/heripo-lab/heripo-engine/blob/main/packages/ledger-extractor/docs/pipeline.ko.md) — 각 단계가 무엇을 읽고 정하고 묻고 사람에게 남기는지에 대한 단계별 설명
- [지시문 변경 이력](https://github.com/heripo-lab/heripo-engine/blob/main/packages/ledger-extractor/docs/prompt-history.ko.md) — 프롬프트 버전별 변경과 측정 결과, 그리고 이전의 원문 배정 경로(`content-attachment.v74`, `segment-recipients.v26`, 근거 창 계약). 저장된 감사 기록을 재현할 수 있도록 해당 API는 계속 내보냅니다

## 라이선스

Apache-2.0 — [LICENSE](../../LICENSE) 참고.
