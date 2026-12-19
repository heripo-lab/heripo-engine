# heripo engine

> 고고학 발굴조사보고서 PDF에서 구조화된 데이터를 추출하는 TypeScript 라이브러리

[![CI](https://github.com/heripo-lab/heripo-engine/actions/workflows/ci.yml/badge.svg)](https://github.com/heripo-lab/heripo-engine/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/node-%3E%3D24-brightgreen)](https://nodejs.org)
[![Python](https://img.shields.io/badge/Python-3.9--3.12-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![pnpm](https://img.shields.io/badge/pnpm-%3E%3D11-orange)](https://pnpm.io)
![coverage](https://img.shields.io/badge/coverage-100%25-brightgreen)
[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](./LICENSE)

[English](./README.md) | **한국어**

> ⚠️ **macOS 전용**: PDF 파서와 이를 사용하는 데모는 macOS (Apple Silicon 또는 Intel) 전용입니다. 다른 라이브러리 패키지에는 OS 설치 제한이 없습니다.
> 자세한 시스템 요구사항은 [@heripo/pdf-parser README](./packages/pdf-parser/README.ko.md#사전-요구사항)를 참고하세요.

> ℹ️ **참고 사항 (v0.2.x)**:
>
> - **실험적 원장**: `archaeology-ledger.v1` 형식은 0.2.x 릴리스 안에서도 바뀔 수 있습니다. 원장 단계는 보고서 3종만 대상으로 개발하고 측정했기 때문에 다른 유형과 형식의 보고서에서는 부족한 점이 있을 수 있습니다.
> - **필수 보정**: 고정 ocrmac OCR 후 언어와 관계없이 VLM 텍스트 보정을 수행합니다. 구조 검토는 라이브러리 기본 활성화, 데모 기본 비활성화입니다.
> - **목차 의존성**: 자동 목차 추출이 실패하면 처리도 실패합니다. 검토한 `tocEntries`와 `pageRangeMap`을 직접 제공하여 자동 추출을 건너뛸 수 있습니다.
> - **세로쓰기 문서**: 페이지 번호가 한자인 오래된 세로쓰기 문서는 장기 목표이나 현재 계획에 없음

> 🌐 **온라인 데모**: 로컬 설치 없이 바로 체험해 보세요 → [engine-demo.heripo.org](https://engine-demo.heripo.org)

## 목차

- [소개](#소개)
  - [heripo lab 소개](#heripo-lab-소개)
  - [왜 heripo engine인가?](#왜-heripo-engine인가)
  - [데이터 파이프라인](#데이터-파이프라인)
- [엔진 활용 사례: heripo 베이스캠프](#엔진-활용-사례-heripo-베이스캠프)
- [주요 기능](#주요-기능)
- [아키텍처](#아키텍처)
- [설치](#설치)
- [패키지](#패키지)
- [사용 예제](#사용-예제)
- [데모 애플리케이션](#데모-애플리케이션)
- [문서](#문서)
- [로드맵](#로드맵)
- [개발](#개발)
- [기여하기](#기여하기)
- [인용 및 출처 표기](#인용-및-출처-표기)
- [후원](#후원)
- [라이선스](#라이선스)

## 소개

heripo engine은 고고학 발굴조사보고서 PDF를 분석하여 구조화된 데이터를 추출하는 도구 모음입니다. 복잡한 레이아웃, 표, 도면, 사진이 포함된 수백 페이지 분량의 문서를 효과적으로 처리할 수 있도록 설계되었습니다.

### heripo lab 소개

heripo lab은 고고학 도메인 지식과 소프트웨어 엔지니어링 기술을 결합하여, 실질적인 연구 효율화를 이끄는 오픈소스 R&D 그룹입니다.

#### 김홍연 (Lead Engineer)

- Role: LLM 기반 비정형 데이터 추출 파이프라인 설계 및 시스템 구현
- Background: 소프트웨어 엔지니어 (고고학·컴퓨터과학 전공)
- Research:
  - 「대형 언어 모델(LLM)을 활용한 고고학 정보화 연구 -발굴조사보고서의 메타데이터 자동 추출 파이프라인 개념 검증-」 (2025, 『헤리티지: 역사와 과학』 제58권 제3호, KCI 등재)
    - DOI: [10.22755/kjchs.2025.58.3.34](https://doi.org/10.22755/KJCHS.2025.58.3.34)
    - [한국어 원문](https://www.kci.go.kr/kciportal/ci/sereArticleSearch/ciSereArtiView.kci?sereArticleSearchBean.artiId=ART003244876)
    - [공식 영문판 (PDF)](<https://files.heripo.org/archaelogical-informatization-poc/(Eng._Version)_KIM_Hongyeon_2025_A_Study_on_Archaeological_Informatization_Using_Large_Language_Models.pdf>)

#### 조하영 (Domain Researcher)

- Role: 고고학 데이터 온톨로지 설계, 데이터 스키마 정의 및 학술적 정합성 검증
- Background: 고고학전공 박사과정, 인문정보학 석사
- Research:
  - 「해양문화유산 데이터 구조화에 대한 제언」 (2025, 『도서문화』 제66집, KCI 등재)
    - DOI: [10.22917/island.2025..66.271](https://doi.org/10.22917/island.2025..66.271)
  - [「해양문화유산 시맨틱 데이터 설계 : 태안 마도 해역 출수 고선박과 목간을 대상으로」](https://lib.aks.ac.kr/#/search/detail/1036933) (2025, 석사학위논문)

#### 김가은 (Software Engineer)

- Role: 고고학 연구 플랫폼 개발
- Background: 소프트웨어 엔지니어 (고고학 석사 수료, 문헌정보학 학사)

### 왜 heripo engine인가?

고고학 발굴조사보고서는 귀중한 문화유산 정보를 담고 있지만, PDF 형식으로만 존재하는 경우가 많아 체계적인 분석과 활용이 어렵습니다. heripo engine은 다음과 같은 문제를 해결합니다:

- **OCR 품질**: Docling SDK를 활용하여 스캔된 문서도 높은 정확도로 인식
- **구조 추출**: 목차, 장/절, 이미지, 표 등 문서 구조를 자동으로 파악
- **비용 구조**: Docling OCR은 로컬에서 실행되며, 이후 VLM 보정과 문서 분석 비용·데이터 전송 범위는 선택한 로컬 또는 클라우드 모델에 따라 달라집니다.

> **고고학 외 활용**: heripo engine은 고고학 보고서에 최적화되어 있지만, PDF 구조화 기능(텍스트, 표, 이미지, 목차 추출)은 심하게 훼손된 스캔 PDF나 타 도메인 문서(건축, 역사 등)에서도 충분한 성능을 발휘합니다. 포크(Fork)하여 자유롭게 개조해서 사용해도 됩니다.

### 데이터 파이프라인

```
원천 데이터 추출 → 고고학 데이터 원장 → 고고학 데이터 표준 → 분야별 온톨로지 → DB 저장
```

| 단계                 | 설명                                                                        |
| -------------------- | --------------------------------------------------------------------------- |
| **원천 데이터 추출** | PDF 보고서의 양식 그대로 구조적으로 추출한 문서 데이터 (고고학적 해석 없음) |
| **데이터 원장**      | 전세계 고고학을 포괄하는 범용 모델로 구조화된 원장                          |
| **데이터 표준**      | 확장 가능한 표준 모델 (기본 표준 → 국가별 → 분야별 확장)                    |
| **온톨로지**         | 도메인 특화 시맨틱 모델 및 지식 그래프                                      |
| **DB 저장**          | 각 파이프라인 단계별로 독립적 저장 및 활용                                  |

PDF 물리 페이지는 1부터 시작합니다. 논리 페이지는 본문 1쪽을 기준으로 연속해서 매기며, 앞쪽 페이지에는 음수와 0을 사용합니다.

**현재 구현 단계 (v0.2.x):**

- ✅ PDF 파싱 및 OCR (Docling SDK)
- ✅ 문서 구조 추출 (목차, 장/절, 페이지 매핑)
- ✅ 이미지/테이블 추출 및 캡션 파싱
- ✅ 고고학 데이터 원장(실험적): 조사 객체, 원문 발췌, 상위 관계, 도면·사진, 속성, 링크, 검수 항목

**계획된 단계:**

- 🔜 더 많은 유형의 보고서로 원장 검증 및 형식 안정화
- 🔜 확장 표준화 (계층적 표준 모델, 정규화)
- 🔜 온톨로지 (시맨틱 모델, 지식 그래프)
- 🔜 프로덕션 준비 (성능 최적화, API 안정성)

자세한 로드맵은 [docs/roadmap.ko.md](./docs/roadmap.ko.md)를 참고하세요.

## 엔진 활용 사례: heripo 베이스캠프

**heripo 베이스캠프**는 비공개 알파 테스트 중인 연구 지원 도구입니다. 엔진 데모와는 별도로 운영되는 서비스로, heripo engine을 자체 발굴조사보고서 데이터 구축에 활용합니다.

**한국에서 시작해, 국가 경계를 넘어.** 초기에는 한국의 발굴조사보고서를 대상으로 시작하지만, 서비스의 범위를 한국에 한정하지 않습니다. 여러 국가와 지역의 보고서를 함께 탐색하며 연구 자료를 찾을 수 있는 서비스로 확장해 나가는 것을 목표로 합니다.

- **지도 기반 보고서 탐색**: 지도 위에서 보고서를 찾고, 조건과 AI 필터로 탐색 범위를 좁힙니다.
- **보고서 내용 탐색**: 원문 PDF와 텍스트·이미지·표를 함께 살펴보는 리더를 제공합니다.
- **구조화 데이터의 서비스 활용**: 엔진이 PDF 추출과 문서 구조화를 담당하고, 베이스캠프가 연구자를 위한 탐색 기능과 인터페이스를 더합니다.

[엔진 데모](https://engine-demo.heripo.org)는 PDF 처리 기능을 체험하는 공간이고, [heripo 베이스캠프](https://heripo.app)는 같은 엔진을 활용해 자체 데이터로 운영하는 별도의 서비스입니다. 데모에 업로드한 보고서와 처리 결과는 베이스캠프에 반영되지 않습니다.

## 주요 기능

### PDF 파싱 (`@heripo/pdf-parser`)

- **고품질 OCR**: Docling SDK를 활용한 문서 인식 (ocrmac / Apple Vision Framework)
- **필수 VLM 보정**: OCR 이후 페이지 텍스트·표 셀 보정, 선택적 구조 검토 및 표 보정을 수행합니다.
- **Apple Silicon 최적화**: macOS의 Apple Vision OCR 백엔드 사용
- **자동 환경 설정**: Python 가상환경 및 docling-serve 자동 설치
- **이미지 추출**: PDF 내 이미지 자동 추출 및 저장
- **Review Assistance**: 선택적 page-level VLM review와 audit proposal, 고신뢰도 자동 수정

### 문서 처리 (`@heripo/document-processor`)

- **목차 추출**: 규칙 기반 + LLM 폴백으로 목차 자동 인식
- **계층 구조**: 장/절/소절 계층 구조 자동 생성
- **페이지 매핑**: Vision LLM을 활용한 실제 페이지 번호 매핑
- **캡션 파싱**: 이미지 및 테이블 캡션 자동 파싱
- **원천 추적성**: 선택적으로 Docling 원천 metadata와 node-level source reference 보존
- **테이블 그리드 정규화**: row/column span을 보존하고 병합 셀의 shadow entry 제거
- **LLM 유연성**: OpenAI, Anthropic, Google 등 다양한 LLM 지원

### 원장 추출 (`@heripo/ledger-extractor`)

- **고고학 데이터 원장**: 호출자가 고른 모델로 `ProcessedDocument`에서 실험적 `archaeology-ledger.v1` 원장을 만듭니다
- **보고서 프로필**: 코드로 구한 보고서 신호와 라우터 호출 한 번으로 판단하며, 사람이 프로필과 조사 범위를 JSON으로 주입할 수 있습니다
- **후보 발견**: 유적, 조사구역, 트렌치, 층위, 유구, 유물, 난파선을 정확한 원문 인용과 함께 제안하고 중복을 검토합니다
- **원문 배정**: 본문 문장과 표 항목을 고정된 후보 목록에 배정합니다. 두 실행이 같이 고른 대상을 확정하고, 갈린 곳은 동점 해소 실행으로 세 실행 중 둘이 같은 쪽을 확정하며, 나머지는 검수로 보냅니다
- **원문 보존**: 모든 발췌는 원문과 출처 위치를 그대로 유지하며, 모델 출력은 검사만 하고 고치지 않습니다
- **절대 상한**: 지출 가드가 공급자 호출마다 호출 수·토큰 상한에 맞춰 예약합니다

### 데이터 모델 (`@heripo/model`)

- **ProcessedDocument**: LLM 분석에 최적화된 중간 데이터 모델
- **DoclingDocument**: Docling SDK의 원시 출력 형식
- **ReviewAssistanceReport**: 선택적 page-level review assistance 리포트 모델
- **타입 안전성**: 완전한 TypeScript 타입 정의

## 아키텍처

heripo engine은 pnpm 워크스페이스 기반 모노레포로 구성되어 있습니다.

```
heripo-engine/
├── packages/              # 핵심 라이브러리
│   ├── pdf-parser/        # PDF → DoclingDocument
│   ├── document-processor/ # DoclingDocument → ProcessedDocument
│   ├── ledger-extractor/  # ProcessedDocument → 고고학 데이터 원장
│   ├── model/             # 데이터 모델 및 타입 정의
│   ├── logger/            # 로깅 adapter 패키지
│   └── shared/            # 내부 유틸리티 (배포 안 함)
├── apps/                  # 애플리케이션
│   └── demo-web/          # Next.js 웹 데모
└── tools/                 # 빌드 도구 설정
    ├── tsconfig/          # 공유 TypeScript 설정
    ├── tsdown-config/     # 빌드 설정
    └── vitest-config/     # 테스트 설정
```

자세한 아키텍처 설명은 [docs/architecture.ko.md](./docs/architecture.ko.md)를 참고하세요.

## 설치

### 시스템 요구사항

- **macOS** (Apple Silicon 또는 Intel)
- **Node.js** >= 24.0.0
- **pnpm** 12 (`packageManager`)
- **Python** 3.9 - 3.12 (⚠️ Python 3.13+는 지원하지 않음)
- **jq** (JSON 처리 도구)
- **poppler** (PDF 텍스트 추출 도구)
- **ImageMagick + Ghostscript** (페이지 이미지 렌더링 및 이미지 PDF 변환)

```bash
# Python 3.11 설치 (권장)
brew install python@3.11
export PATH="$(brew --prefix python@3.11)/libexec/bin:$PATH"
python3 --version

# jq 설치
brew install jq

# poppler 설치
brew install poppler imagemagick ghostscript

# Node.js 및 pnpm 설치
brew install node
npm install -g pnpm@12
```

자세한 설치 가이드는 [@heripo/pdf-parser README](./packages/pdf-parser/README.ko.md#사전-요구사항)를 참고하세요.

### 패키지 설치

```bash
# 개별 패키지 설치
pnpm add @heripo/pdf-parser
pnpm add @heripo/document-processor
pnpm add @heripo/ledger-extractor
pnpm add @heripo/model
pnpm add @heripo/logger

# 또는 모두 설치
pnpm add @heripo/pdf-parser @heripo/document-processor @heripo/ledger-extractor @heripo/model @heripo/logger
```

## 패키지

| 패키지                                                                   | 버전  | 설명                            |
| ------------------------------------------------------------------------ | ----- | ------------------------------- |
| [@heripo/pdf-parser](./packages/pdf-parser/README.ko.md)                 | 0.2.x | PDF 파싱 및 OCR                 |
| [@heripo/document-processor](./packages/document-processor/README.ko.md) | 0.2.x | 문서 구조 분석 및 LLM 처리      |
| [@heripo/ledger-extractor](./packages/ledger-extractor/README.ko.md)     | 0.2.x | 고고학 데이터 원장 추출(실험적) |
| [@heripo/model](./packages/model/README.ko.md)                           | 0.2.x | 데이터 모델 및 타입 정의        |
| [@heripo/logger](./packages/logger/README.ko.md)                         | 0.2.x | 로거 인터페이스 및 adapter      |

모든 배포 라이브러리는 ESM으로만 제공됩니다. 워크스페이스 개발·빌드에는 워크스페이스 `engines` 범위인 Node.js `^24.11.0 || >=26.0.0`과 pnpm 12가 필요합니다. 배포 라이브러리의 런타임 요구사항은 Node.js 24 이상으로 유지됩니다. AI SDK 및 provider 버전은 [pnpm-workspace.yaml](./pnpm-workspace.yaml)의 catalog를 기준으로 맞추세요.

```bash
pnpm add @ai-sdk/openai
```

내부 패키지 문서:

- [@heripo/shared](./packages/shared/README.ko.md)
- [@heripo/tsconfig](./tools/tsconfig/README.ko.md)
- [@heripo/tsdown-config](./tools/tsdown-config/README.ko.md)
- [@heripo/vitest-config](./tools/vitest-config/README.ko.md)

## 사용 예제

ESM 프로젝트에서 실행합니다. 아래 예제는 `@ai-sdk/openai`가 추가로 필요하며, 사용하는 모델은 이미지 입력과 구조화된 출력을 지원해야 합니다. 모델 ID와 인증 정보는 실행 환경에 맞게 설정하세요.

```typescript
import type { DoclingDocument } from '@heripo/model';

import { openai } from '@ai-sdk/openai';
import { DocumentProcessor } from '@heripo/document-processor';
import { Logger } from '@heripo/logger';
import { PDFParser } from '@heripo/pdf-parser';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const logger = new Logger(console);
// Set OPENAI_API_KEY and HERIPO_MODEL to a vision-capable model ID.
const model = openai(process.env.HERIPO_MODEL!);
const parser = new PDFParser({ logger, port: 5001, timeout: 1_800_000 });
const processor = new DocumentProcessor({
  logger,
  fallbackModel: model,
  textCleanerBatchSize: 20,
  captionParserBatchSize: 5,
  captionValidatorBatchSize: 5,
});

try {
  await parser.init();
  const parserUsage = await parser.parse(
    'file:///absolute/path/to/report.pdf',
    'report-001',
    async (artifactDir) => {
      const doclingDocument = JSON.parse(
        await readFile(join(artifactDir, 'result.json'), 'utf8'),
      ) as DoclingDocument;
      const { document, usage } = await processor.process(
        doclingDocument,
        'report-001',
        artifactDir,
      );
      await writeFile(
        join(artifactDir, 'result-processed.json'),
        JSON.stringify(document, null, 2),
      );
      console.log('Chapters:', document.chapters.length);
      console.log('Processor token usage:', usage.total);
    },
    false, // Keep artifacts after the callback.
    {
      correction: {
        models: {
          textCorrection: model,
          pageGate: model,
          reviewAssistance: model,
        },
      },
      chunkedConversion: true,
      chunkSize: 10,
    },
  );
  console.log('Parser token usage:', parserUsage?.total);
} finally {
  await parser.dispose();
}
```

`parse()`는 문서가 아닌 `TokenUsageReport | null`을 반환합니다. 보정된 Docling 문서는 콜백의 `artifactDir/result.json`에서 읽습니다. `cleanupAfterCallback: true`이면 디렉터리가 삭제되므로 필요한 JSON과 이미지·페이지 파일을 콜백 안에서 별도 저장하세요. 프로세서의 `process()`는 `{ document, usage }`를 반환하며 파일을 자동 저장하지 않습니다.

수동 목차·페이지 매핑과 출처 추적 옵션은 [document-processor 문서](./packages/document-processor/README.ko.md)를, 단계별 모델·fallback·보정 옵션은 [pdf-parser 문서](./packages/pdf-parser/README.ko.md)를 참고하세요. 전처리된 문서로 고고학 데이터 원장을 만드는 방법은 [ledger-extractor 문서](./packages/ledger-extractor/README.ko.md)를 참고하세요.

## 데모 애플리케이션

### 온라인 데모

로컬 설치 없이 바로 체험해 보세요:

**🔗 https://engine-demo.heripo.org**

> 퍼블릭 모드에는 배포 설정에 따른 일일 제한과 처리 성공 후 7일 세션 잠금이 적용됩니다. 자세한 조건은 데모 README를 참고하세요.

### Web Demo (Next.js)

실시간 PDF 처리 모니터링을 제공하는 웹 애플리케이션:

```bash
# Run from the repository root.
pnpm install
pnpm build:packages
cp apps/demo-web/.env.example apps/demo-web/.env
# Configure providers and model settings before processing.
pnpm demo-web:dev
```

브라우저에서 http://localhost:3000 접속

**주요 기능:**

- PDF 업로드 및 처리 옵션 설정
- 실시간 처리 상태 모니터링 (SSE)
- 처리 결과 시각화 (목차, 이미지, 표)
- 처리 결과나 업로드한 `processed-document.json`으로 고고학 데이터 원장 추출, 명령줄 일괄 실행기
- 작업 큐 관리

자세한 사용법은 [apps/demo-web/README.ko.md](./apps/demo-web/README.ko.md)를 참고하세요.

## 문서

- [아키텍처 문서](./docs/architecture.ko.md) - 시스템 설계 및 구조
- [로드맵](./docs/roadmap.ko.md) - 개발 계획 및 비전
- [기여 가이드](./CONTRIBUTING.md) - 기여 방법
- [보안 정책](./SECURITY.md) - 취약점 보고 절차
- [행동 강령](./CODE_OF_CONDUCT.md) - 커뮤니티 행동 강령

### 패키지별 문서

- [@heripo/pdf-parser](./packages/pdf-parser/README.ko.md)
- [@heripo/document-processor](./packages/document-processor/README.ko.md)
- [@heripo/ledger-extractor](./packages/ledger-extractor/README.ko.md)
- [@heripo/model](./packages/model/README.ko.md)
- [@heripo/logger](./packages/logger/README.ko.md)

## 로드맵

현재 버전: **v0.2.x** (고고학 데이터 원장, 실험적)

### v0.1.x - 원천 데이터 추출 (완료)

- ✅ PDF 파싱 with OCR
- ✅ 문서 구조 추출 (목차, 장/절)
- ✅ 이미지/테이블 추출
- ✅ 페이지 매핑
- ✅ 캡션 파싱

### v0.2.x - 고고학 데이터 원장 (현재)

`@heripo/ledger-extractor`는 전처리된 문서로 실험적 `archaeology-ledger.v1` 원장을 만들고, 데모는 처리 결과나 업로드한 `processed-document.json`으로 원장 파이프라인 전체를 실행합니다. 원장 단계는 보고서 3종(『태안 마도 해역 수중발굴조사』, 『부여 화지산 백제과원 및 둘레길 조성사업부지내 유적』, 『거제 사등성 하수관로 매설구간 내 유적 발굴조사』)만 대상으로 개발하고 측정했기 때문에 다른 유형과 형식의 보고서에서는 부족한 점이 많을 수 있습니다. 데이터를 차차 쌓아 가면서 개선해 나갈 예정입니다. 원장 형식은 실험적이며 0.2.x 릴리스 안에서도 바뀔 수 있습니다.

- ✅ 보고서 프로필과 조사 범위 (라우터 호출 또는 사람이 JSON으로 주입)
- ✅ 조사 객체 후보 발견과 중복 검토
- ✅ 묶음 단위 얇은 원문 배정(본문 문장·표 항목)과 결과가 갈린 구간의 검수 항목
- ✅ 상위 관계, 도면·사진 참조, 표 속성, 기록 간 링크, 원장 검증
- ✅ 데모의 호출 수·토큰 절대 상한, Anthropic Message Batches, 명령줄 일괄 실행기
- 🔜 더 많은 유형과 형식의 보고서로 검증
- 🔜 원장 형식 안정화

### v0.3.x - 확장 표준화

- 계층적 표준 모델 설계 (기본 → 국가별 → 분야별)
- 정규화 파이프라인
- 데이터 검증

### v0.4.x - 온톨로지

- 도메인 특화 시맨틱 모델
- 지식 그래프 구축

### v1.0.x - 프로덕션 준비

- 성능 최적화
- API 안정성 보장
- 포괄적인 테스트

자세한 내용은 [docs/roadmap.ko.md](./docs/roadmap.ko.md)를 참고하세요.

## 개발

### 모노레포 명령어

```bash
# 의존성 설치
pnpm install

# 전체 빌드
pnpm build

# 타입 검사
pnpm typecheck

# 린트
pnpm lint
pnpm lint:fix

# 포맷팅
pnpm format
pnpm format:check

# 전체 테스트
pnpm test
pnpm test:coverage
pnpm test:ci

# 특정 패키지 테스트
pnpm --filter @heripo/pdf-parser test
pnpm --filter @heripo/document-processor test
```

### 패키지별 명령어

```bash
# 특정 패키지 빌드
pnpm --filter @heripo/pdf-parser build

# 특정 패키지 테스트 (커버리지)
pnpm --filter @heripo/pdf-parser test:coverage

# 특정 패키지 watch 모드
pnpm --filter @heripo/pdf-parser dev
```

## 기여하기

heripo engine 프로젝트에 기여해 주셔서 감사합니다! 기여 방법은 [CONTRIBUTING.md](./CONTRIBUTING.md)를 참고하세요.

### 기여 방법

1. 이 저장소를 Fork합니다
2. 기능 브랜치를 생성합니다 (`git checkout -b feature/amazing-feature`)
3. 변경사항을 커밋합니다 (`git commit -m 'feat: add amazing feature'`)
4. 브랜치에 Push합니다 (`git push origin feature/amazing-feature`)
5. Pull Request를 생성합니다

### 개발 가이드라인

- 모든 테스트가 통과해야 합니다 (`pnpm test`)
- 100% 코드 커버리지를 유지해야 합니다
- ESLint 및 Prettier 규칙을 준수해야 합니다
- 커밋 메시지는 Conventional Commits 규칙을 따릅니다

## 커뮤니티

- **이슈 트래커**: [GitHub Issues](https://github.com/heripo-lab/heripo-engine/issues)
- **토론**: [GitHub Discussions](https://github.com/heripo-lab/heripo-engine/discussions)
- **보안 취약점**: [보안 정책](./SECURITY.md) 참고

## 인용 및 출처 표기

이 프로젝트를 연구, 서비스 또는 파생 작업에 사용하시는 경우 다음과 같이 출처를 표기해 주세요:

```
Powered by heripo engine
```

이러한 표기는 오픈소스 프로젝트를 지원하고 기여자들에게 공로를 인정하는 데 도움이 됩니다.

### BibTeX 인용

저장소 루트의 [`CITATION.cff`](./CITATION.cff)에 인용 메타데이터가 있으며, GitHub 저장소 페이지의 "Cite this repository" 메뉴에서 APA·BibTeX 형식으로 복사할 수 있습니다.

학술 논문이나 연구 문서에서는 다음 BibTeX 항목을 사용하실 수 있습니다:

```bibtex
@software{heripo_engine,
  author = {Kim, Hongyeon and Cho, Hayoung and Kim, Gaeun},
  title = {heripo engine: TypeScript Library for Extracting Structured Data from Archaeological Excavation Report PDFs},
  year = {2026},
  url = {https://github.com/heripo-lab/heripo-engine},
  note = {Apache License 2.0}
}
```

## 후원

heripo lab의 오픈소스 연구를 후원하려면 다음 경로를 이용할 수 있습니다:

- [Open Collective](https://opencollective.com/heripo-project): 전반적인 프로젝트 후원
- [fairy.hada.io/@heripo](https://fairy.hada.io/@heripo): 한국인 개인 후원자를 위한 원화 결제

## 라이선스

이 프로젝트는 [Apache License 2.0](./LICENSE) 라이선스 하에 배포됩니다.

## 감사의 말

이 프로젝트는 다음 오픈소스 프로젝트들을 사용합니다:

- [Docling SDK](https://github.com/DS4SD/docling) - PDF 파싱 및 OCR
- [Vercel AI SDK](https://sdk.vercel.ai) - LLM 통합

---

**heripo lab** | [GitHub](https://github.com/heripo-lab) | [heripo engine](https://github.com/heripo-lab/heripo-engine)
