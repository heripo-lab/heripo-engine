# @heripo/ledger-extractor

> Archaeology ledger extraction library for archaeological report data

[![npm version](https://img.shields.io/npm/v/@heripo/ledger-extractor.svg)](https://www.npmjs.com/package/@heripo/ledger-extractor)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D24-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
![coverage](https://img.shields.io/badge/coverage-100%25-brightgreen)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](../../LICENSE)

**English** | [한국어](./README.ko.md)

> **Note**: Please check the [root README](../../README.md) first for project overview, installation instructions, and roadmap.

`@heripo/ledger-extractor` turns a `ProcessedDocument` (from `@heripo/document-processor`) into an `archaeology-ledger.v1` ledger: one record per investigated object — site, area, trench, layer, feature, artifact, shipwreck — with the original sentences and table cells that describe it, their exact source locations, parents, figure and photo references, attributes, links, review items and a validation report. Source text is cut out unchanged: nothing is rewritten, converted or normalized, and what code and models cannot decide becomes a review item for a person.

Model calls happen in separate steps that each return their prompts, raw responses and usage, so a caller can checkpoint and replay them. `buildArchaeologyLedger()` then assembles the ledger from those saved results deterministically and without model calls, so the same inputs always give the same ledger.

> **Experimental format**: the `archaeology-ledger.v1` fields, review items and prompts can change within 0.2.x without a migration path. Keep the source processed documents and rebuild ledgers after upgrading.

> **Limited validation**: the stages were developed and measured on three reports only — 『태안 마도 해역 수중발굴조사』, 『부여 화지산 백제과원 및 둘레길 조성사업부지내 유적』 and 『거제 사등성 하수관로 매설구간 내 유적 발굴조사』. Expect gaps on other report types and layouts.

## Table of Contents

- [Pipeline](#pipeline)
- [Key Features](#key-features)
- [Installation](#installation)
- [Usage](#usage)
- [Input Contract](#input-contract)
- [Spend guard](#spend-guard)
- [S0: Whole-document resource index](#s0-whole-document-resource-index)
- [Ledger shape](#ledger-shape)
- [Extraction preview](#extraction-preview)
- [Further reading](#further-reading)
- [License](#license)

## Pipeline

```mermaid
flowchart TB
    DOC["ProcessedDocument"] --> S0["S0 resource index<br/>buildDocumentResourceIndex"]
    S0 --> PROF["[LLM] Report profile<br/>prepareReportProfile"]
    PROF --> SCOPE["Scope completion<br/>completeReportScope"]
    SCOPE --> DISC["[LLM] Candidate discovery<br/>discoverCandidateUnit"]
    DISC --> DEDUP["[LLM] Duplicate review<br/>deduplicateCandidateBlocks"]
    DEDUP --> PLAN["Attachment plan<br/>prepareContentAttachment"]
    PLAN --> ATT["[LLM] Thin content attachment<br/>attachContentThinUnit"]
    ATT --> B1["Build once<br/>buildArchaeologyLedger"]
    B1 --> PAR["[LLM] Parent judgment<br/>judgeRelationParentBatch"]
    PAR --> B2["Build again<br/>buildArchaeologyLedger"]
    B2 --> OUT["archaeology-ledger.v1"]
```

Stages marked `[LLM]` call the caller's model; every other stage is deterministic and offline. Only `buildArchaeologyLedger` runs twice: the first build exposes the parent questions code could not decide, and the second build takes the judged answers back in.

| Stage                    | Entry points                                                                                          | Model calls                                             | Output                                    | A person can inject                               |
| ------------------------ | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------- |
| Resource index           | `buildDocumentResourceIndex`, `queryDocumentResources`                                                | none                                                    | source lookup index                       | —                                                 |
| Report profile           | `collectReportSignals`, `prepareReportProfile`, `routeReport`                                         | 1 router call                                           | `report-profile.v1`                       | a confirmed `ReportProfile`                       |
| Scope completion         | `completeReportScope`                                                                                 | none                                                    | `report-scope-completion.v2`              | `scopeChapterIds`                                 |
| Candidate discovery      | `prepareCandidateDiscovery`, `discoverCandidateUnit`                                                  | 1–2 per unit                                            | candidate pool                            | reviewed units (`prepareCandidateDiscoveryRetry`) |
| Duplicate review         | `deduplicateCandidateBlocks`, `assembleCandidateDeduplication`                                        | 1 per unclear block                                     | `ledger-candidate-groups.v1`              | — (uncertain identities become review items)      |
| Content attachment       | `prepareContentAttachment`, `attachContentThinUnit`                                                   | 2–4 per unit; none for a unit code decides entirely     | `ledger-content-attachments.v2`           | thin rules (`resolveContentAttachmentThinPolicy`) |
| Parents and place names  | `collectRelationSignals`, `resolveRelationParents`, `judgeRelationParentBatch`, `proposePlaceAliases` | 3 per batch, plus 2 runs for an optional alias proposal | `relation-parents.v2`, `place-aliases.v1` | a place alias table (`place-aliases.v1`)          |
| Media, attributes, links | `applyLedgerMedia`, `applyLedgerAttributes`, `applyLedgerLinks`                                       | none                                                    | ledger sections                           | —                                                 |
| Validation               | `validateArchaeologyLedger`, `applyLedgerValidation`                                                  | none                                                    | `ledger-validation.v1`                    | —                                                 |
| Build                    | `buildArchaeologyLedger`                                                                              | none                                                    | `archaeology-ledger.v1`                   | saved judgments, aliases, discovery scope         |

Model output is inspected by code but never repaired. Where a stage sends several runs, a decision is kept only when the runs agree:

```mermaid
flowchart LR
    R1["run r1"] --> CMP{"r1 and r2 agree?"}
    R2["run r2"] --> CMP
    CMP -->|yes| OK["confirmed<br/>basis: model_unanimous"]
    CMP -->|no| R3["tie-break run r3"]
    R3 --> MAJ{"r3 matches one side?"}
    MAJ -->|yes| MJ["confirmed<br/>basis: model_majority"]
    MAJ -->|no| REV["review item for a person"]
```

This is content attachment's default two-run path. A run that comes back degenerate is replaced rather than voted on, and a segment held for review on other grounds — an area under the default rules, or a whole-unit review — is not settled by the tie-break. Parent judgment is stricter: three runs are sent and a parent is set only when all three agree; anything else becomes a `parent` review item.

Each stage is described in the [pipeline reference](https://github.com/heripo-lab/heripo-engine/blob/main/packages/ledger-extractor/docs/pipeline.md).

## Key Features

- **Checkpointed model steps**: every call returns its exact prompts, raw response, usage and inspection, so runs can be saved, replayed and reassembled without calling a model again
- **Code before model**: scope completion, duplicate merges by number, row owners, media references, attributes and links are decided deterministically; models are asked only what code cannot settle
- **Agreement, not repair**: invalid or contested model output is never rewritten — it goes to review
- **Person-decidable branches**: report profile, discovery scope, retried units, thin rules and place aliases can each be injected instead of being inferred
- **Spend guard**: `createSpendGuard` (re-exported from `@heripo/shared`) caps calls and tokens across every model call of a run
- **Deterministic build**: `buildArchaeologyLedger` runs every offline step in order, so the same saved results always give the same ledger

## Installation

```bash
pnpm add @heripo/ledger-extractor
# AI SDK provider used in the example below
pnpm add @ai-sdk/anthropic
```

## Usage

The model steps run in order and their results are saved by the caller; the ledger is then built offline. `baseModel` below can be any AI SDK `LanguageModel` that supports structured output; the example uses Claude Haiku 5.5 through `@ai-sdk/anthropic`.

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
const baseModel = anthropic('claude-haiku-5-5'); // reads ANTHROPIC_API_KEY

// One budget for every model call of the run
const guard = createSpendGuard({ maxCalls: 2000, maxTotalTokens: 30_000_000 });
const model = guard.wrap(baseModel);

// 1. Report profile: one router call (or pass a person-confirmed `profile`)
const { profile } = await prepareReportProfile(document, index, {
  inputSha256,
  model,
});
if (!profile) throw new Error('The router proposed no profile');

// 2. Complete the router's proposed scope with the investigation chapters
const discoveryScope = completeReportScope(
  index,
  collectReportSignals(document, index, { inputSha256 }),
  profile.scopeChapterIds,
);

// 3. Candidate discovery and duplicate review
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

// 4. Attachment plan (no calls) and thin attachment of every unit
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

// 5. Build once to get the parent questions code leaves open, judge them,
//    then build the final ledger (the build itself makes no model calls)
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

Save every audit, call and result as it arrives: each step can be reassembled from its saved results without another model call.

## Input Contract

`pageRangeMap` keys and `pdfPageNo` are positive integers. Logical `startPageNo`, `endPageNo`, and `Chapter.pageNo` accept negative integers, zero, and positive integers relative to body page 1; fractional values are rejected.

- The input is a single `ProcessedDocument` JSON (see `packages/model/src/types/processed-document.ts`). ZIP archives, manifests, and image file bundles are not accepted.
- `ProcessedImage.path` is expected to be a **full public CDN URL** (as generated by the `heripo-web` export script), not a local file path or a B2 object key. The extractor consumes these URLs verbatim — it never fetches, signs, or rewrites them.
- The input document is never mutated.

## Spend guard

`createSpendGuard(caps?)` returns one budget for every model call of a run. It is re-exported from `@heripo/shared` together with `SpendLimitError`, `spendInputTokenBound`, `SPEND_GUARD_DEFAULT_MAX_OUTPUT_TOKENS` (32,000) and `SPEND_GUARD_ATTEMPT_OVERHEAD_TOKENS` (1,000).

- `guard.wrap(model, { defaultMaxOutputTokens? })` returns a model whose every provider attempt, schema retries and concurrent callers included, reserves its worst case before it is sent and is settled with the usage the provider reports. The worst case is `spendInputTokenBound` of the serialized prompt, schema and tools plus the attempt's output limit.
- A reservation that would cross `maxCalls` or `maxTotalTokens` throws `SpendLimitError` without calling the provider. Under caps, an attempt without an output limit is given `defaultMaxOutputTokens`, and a prompt with a file given by URL or provider reference is refused, since its size is unknown. A failed attempt keeps its whole reservation, and after an attempt uses more than it reserved every later reservation is refused.
- `reserve(label, amount)` holds a worst case for calls sent another way, such as a provider batch API, until it is settled. `used()`, `left()` and `refused()` report settled usage, what the caps leave and the latest refusal. Steps that turn a failed call into a result can check `refused()` afterwards, so a run that reached a cap stops instead of continuing with what it could not ask.
- Without caps the guard only counts: its limits are never reached and wrapped attempts keep their own output limits.

## S0: Whole-document resource index

`buildDocumentResourceIndex(document)` indexes every chapter, text block, image, table, actual grid cell and footnote without LLM calls or I/O. `queryDocumentResources(index, query)` combines optional kind, direct chapter, exact resource ID, exact source reference, PDF page, signed logical page and literal substring filters with AND.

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

The index preserves source strings and direct chapter assignments, including unassigned media and multiple assignments. Caption references resolve to their image or table. Cell references use the parent table reference and zero-based indexes into the actual grid; merged shadows are not expanded. Missing IDs, references and page mappings remain missing, chapter PDF pages are not inferred from their logical start pages, and resources keep storage traversal order rather than a reconstructed PDF reading order. The JSON pointer `key` locates an occurrence in this exact input snapshot; it is not a cross-version ledger ID, so keep the input file hash alongside exported indexes.

S0 provides source lookup only. It does not classify investigation scope or register archaeological objects.

## Ledger shape

`buildArchaeologyLedger` resolves to a `BuildArchaeologyLedgerResult`: the ledger itself under `result`, plus the `validation` report, the `placeAliases` outcome and the `stages` each step produced. That `result` is an `ArchaeologyLedgerResult`, which holds what the engine extracted and, separately, what it could not decide. Its `ledger` is the header: the processed document, extractor and prompt versions, the candidate snapshot, the applied report profile and place alias table, and `validationStatus`.

| Part                                 | What it holds                                                                                                         |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `records`                            | one record per registered object, with kind, source identifier and name                                               |
| `records[].content`                  | original sentences and table phrases cut unchanged; identical text shares one excerpt                                 |
| `sources`                            | where each excerpt occurs: resource key, character span, PDF page, chapter, cell and the basis it was attached on     |
| `parentRecordId`, `parentEvidence`   | the parent code or a model decided, with `parentBasis` (`code`, `judgment` or `alias`) and the text that states it    |
| `attributes`                         | table and text attributes kept exactly as written, with their unit text and location                                  |
| `mediaReferences`, `mediaCandidates` | figure and photo links from cited labels and captions, plus same-page groups that tie no image to one record          |
| `links`                              | relations between records (overlap, cutting, adjacency, distance) labeled with the report's own words                 |
| `layerMentions`                      | layers named in a segment that no run attached, kept as relation candidates without review                            |
| `reviewItems`                        | what a person must decide: `segment`, `identity`, `parent`, `link`, `attribute`, `media` and `profile_decision` items |
| `issues`                             | `{ code, severity, stage, … }` findings from assembly, media, attributes, links and validation                        |
| `pending`                            | the parts that have not run yet, so a consumer shows them as pending rather than as empty findings                    |
| `ledger.validationStatus`            | `not_run` until `applyLedgerValidation` decides `passed`, `warnings` or `failed`                                      |

`validateArchaeologyLedger` checks the assembled ledger against the processed document it came from — structure, hierarchy, sources and fidelity — and never changes it.

## Extraction preview

`LedgerExtractor.extract()` is the first slice of this package, kept as a minor, model-free check. It summarizes a `ProcessedDocument` into a `LedgerExtractionPreview` — aggregated counts plus a few representative samples — proving the data arrived at the ledger stage intact. Chapters, text blocks and every table grid cell are counted across the whole tree; samples are bounded by `sampleLimit`; and all logs flow through an injected logger.

```typescript
import {
  LedgerExtractor,
  parseProcessedDocument,
} from '@heripo/ledger-extractor';
import { readFileSync } from 'fs';

// 1. Validate unknown input (e.g. an uploaded processed-document.json)
const raw = JSON.parse(readFileSync('processed-document.json', 'utf8'));
const document = parseProcessedDocument(raw);

// 2. Run the extraction preview
const extractor = new LedgerExtractor({
  logger: console, // any debug/info/warn/error logger
  sampleLimit: 5,
});
const preview = await extractor.extract(document);

console.log(preview.counts);
// { chapters: 24, textBlocks: 831, images: 173, tables: 48, tableCells: 1240, footnotes: 91 }
console.log(preview.samples.images[0]?.url);
// https://cdn.example.com/images/report-id/file-id/image.png
```

| API                             | Purpose                                                                                                                                          |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `parseProcessedDocument(input)` | validates an unknown value and returns a typed `ProcessedDocument`; throws `ProcessedDocumentValidationError` with a bounded list of issues      |
| `new LedgerExtractor(options?)` | `logger` (default: no-op) and `sampleLimit` (default: `5`)                                                                                       |
| `extract(document)`             | counts (`chapters`, `textBlocks`, `images`, `tables`, `tableCells`, `footnotes`) and samples (`chapterTitles`, `textBlocks`, `images`, `tables`) |

## Further reading

- [Pipeline reference](https://github.com/heripo-lab/heripo-engine/blob/main/packages/ledger-extractor/docs/pipeline.md) — what each stage reads, decides, asks and leaves for a person, stage by stage
- [Prompt history](https://github.com/heripo-lab/heripo-engine/blob/main/packages/ledger-extractor/docs/prompt-history.md) — version-by-version prompt notes with their measurements, and the earlier content-attachment paths (`content-attachment.v74`, `segment-recipients.v26` and the evidence-window contracts), whose APIs stay exported so saved audits replay

## License

Apache-2.0 — see [LICENSE](../../LICENSE).
