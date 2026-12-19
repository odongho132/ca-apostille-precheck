# 아포스티유 사전검토 — QA 기록 (공개 전)

기준: 운영 설계 문서 `row 397`(공개 게이트)·`row 409`(접근성·모바일 체크리스트), 계약 `row 419`, 픽스처 `row 421·423`, 전수 검증 `row 425`, 교차검토 `row 496·498·499`.

상태 표기
- **통과** — 이번 로컬 빌드에서 실제로 확인함(방법 기록)
- **보류** — 공개 전 사람이 실제 기기에서 확인해야 함
- **해당 없음** — 이번 산출물 범위 밖

공개 판정: **2026-12-17 GitHub Pages 배포 완료 → 2026-12-19 결정 B로 공개 전환(noindex 해제·루트 사이트 연결).** 자리표시자 3종(사업자명·지원 연락처·시행일)은 반영됐고, 2026-12-17에 교차검토 게이트(Muse+Gemini)와 실브라우저 QA(Pickle)도 닫혔다. 2026-12-19 동호의 iOS Safari 실기기 확인(결정 A)과 "지금 공개하기" 선택(결정 B)으로 KO·EN의 `noindex, nofollow`를 해제하고 canonical·hreflang·OG/Twitter·`og.png`를 넣었으며 루트 랜딩·`sitemap.xml`·`llms.txt`에 연결했다. 결제·원본 접수(결정 C)는 계속 닫힘이다.

## 0. 2026-12-17 변경 — 무수집 정적 공개용 교체문(498행)과 실브라우저 QA

적용한 것
- 개인정보 고지를 **수집 0 구현과 일치**하도록 교체: "이 사전검토는 입력하신 선택 항목을 서버로 보내거나 저장하지 않습니다…" / "This pre-check does not send or store your selections…" (Muse 498행 문안 그대로). 30일 보관·삭제 요청·폼·호스팅 업체·마케팅 조항은 삭제. 남은 자리표시자는 사업자명·지원 연락처·시행일 3종.
- 결과 A에서 "담당자가 … 대조한 뒤에" 삭제. `[항목별 견적 받기]` 비활성 버튼을 없애고 **"견적 접수는 운영 준비가 끝나면 열립니다. 지금은 원본을 보내지 마세요."** 문장으로 대체(연락처 수집 약속 문구도 삭제).
- "제출"→"확인": 버튼 `사전검토 확인 (결제 아님)` / `Check the pre-check (not a payment)`, FAQ 계약 문항, 히어로 고지.
- FAQ 급행 답변: "먼저 알려 주세요" → **"기한이 촉박한 경우 이 경로를 이용하지 마세요."**
- 번역·공증: FAQ·항목 안내·플래그에서 "별도 항목으로 견적" 약속을 제거하고 **"제공하지 않습니다. 제출 기관이 요구하면 별도로 준비하셔야 합니다."**
- 실브라우저 QA에서 발견해 고친 결함: 영어 페이지에서 `.placeholder { white-space: nowrap }` 때문에 **320px·텍스트 200%에서 가로 스크롤(356px)**이 생겼다. `white-space: normal`, `.hero-grid`/`.precheck-grid` 자식 `min-width: 0`, `.price-note` `flex-wrap: wrap`, 유료 표 셀 `overflow-wrap: anywhere`로 고친 뒤 320px로 돌아왔다.

자동 테스트(2026-12-17 재실행)
- `routing-test.mjs` **5,616/5,616**
- `page-test.mjs` **333/333** (294 → 333: 무수집 고지·견적 미개설·확인 문구·번호 없는 CTA 단언 추가)
- `contrast-check.py` **26/26** (최저 4.71:1, 포커스 링 3.98:1)
- `qa-browser.py` **39/39** — 로컬 headless Chromium(`chromium_headless_shell-1259`) 실제 실행

## 0-B. 2026-12-17 변경 — 자리표시자 3종 확정 반영과 GitHub Pages 배포

적용한 것
- 사업자명 **오동호** / **Dongho Oh**, 지원 연락처 **odongho132@gmail.com**, 시행일 **2026-12-17**. 개인정보 고지 하단과 footer 고지 두 곳(한/영 각 2곳) 모두 같은 형식으로 교체.
- 개인정보 고지의 `.placeholder-note`("아래 [ ] 표시는… 공개하지 않습니다") 문단 삭제 — 공개 페이지에 남을 수 없는 검토용 안내.
- 상단 `.build-bar`·footer의 "공개 전 · 미배포" 표기를 "검토용 빌드"로 정정(배포된 페이지가 미배포라고 말하지 않도록). `noindex, nofollow`는 유지.
- `page-test.mjs` §6: 자리표시자 3종 고정 단언을 **확정값 단언**(이름·연락처·전화·시행일이 고지와 footer에 있음) + **미치환 토큰 0건**(`[사업자명]`·`[Business name]`·`[ ]` 등) + `.placeholder` span 0개 + "공개 전/not published" 문구 0건으로 교체.

자동 테스트(2026-12-17 재실행, 로컬 빌드)
- `routing-test.mjs` **5,616/5,616**
- `page-test.mjs` **347/347** (333 → 347: 확정값·잔존 토큰·게시 상태 단언 추가)
- `contrast-check.py` **26/26** (최저 4.71:1, 포커스 링 3.98:1)
- `qa-browser.py` **39/39** — 로컬 headless Chromium 실제 실행, 콘솔 오류 0

## 0-C. 2026-12-17 변경 — 지원 연락처에 휴대폰 번호 추가(동호 승인)

적용한 것
- 동호 승인("응 부탁해")으로 지원 연락처에 휴대폰 **+1 310-714-7575**를 추가. 개인정보 고지 하단 `.field-note`과 footer `.footer-legal` 두 곳(한/영 각 2곳) 모두 `오동호 · odongho132@gmail.com · +1 310-714-7575 · 시행일 2026-12-17` / `Dongho Oh · odongho132@gmail.com · +1 310-714-7575 · Effective 2026-12-17` 형식.
- 번호는 `tel:+13107147575` 링크로 넣어 모바일에서 바로 걸 수 있게 했다. 눈에 띄는 링크 색을 넣지 않고 `.field-note a, .footer-legal a { color: inherit }`로 법적 고지 문단의 muted 톤을 그대로 물려받게 했으며, 실브라우저 계산색은 `#5b6a62`(고지)·`#a9bdb1`(footer)로 기존 대비 4.5:1 쌍 그대로다. 밑줄만 탭 가능 표지로 남겼다.
- `page-test.mjs` §6에 전화번호 단언 추가: 고지·footer 텍스트에 번호 포함, `a[href^="tel:"]` 정확히 2개, href `tel:+13107147575`, 표시 문자열 `+1 310-714-7575`, 두 링크 모두 고지/legal 안에 위치.

자동 테스트(2026-12-17 재실행, 로컬 빌드)
- `routing-test.mjs` **5,616/5,616**
- `page-test.mjs` **357/357** (347 → 357: 전화번호 단언 10건 추가)
- `contrast-check.py` **26/26** — 새 색 없음(기존 muted/footer muted 쌍 재사용)
- `qa-browser.py` **39/39** — 로컬 headless Chromium 실제 실행, 콘솔 오류 0 (실행 시 `LD_LIBRARY_PATH=/workspace/.tools/deps/usr/lib/x86_64-linux-gnu`, `PLAYWRIGHT_BROWSERS_PATH=/workspace/.tools/pw-browsers` 필요)

## 0-D. 2026-12-17 변경 — 브랜드명 정식 확정(Document Desk)

적용한 것
- `Pickle-Muse 작업 공유` 시트 532~533행(`직원1`)·524행(`Gemini`) 요청으로 임시 표기를 정리했습니다. 대상은 `index.html`·`en.html`의 `<title>` 2곳과 헤더·footer 워드마크 4곳.
- `<title>`: `… — Document Desk (가칭)` → `… — Document Desk` (한/영 동일).
- 워드마크 보조문: `가칭 · 한국어 서류 길잡이` → `한국어 서류 길잡이`, `working name · Korean document guidance` → `Korean document guidance`. 브랜드명 줄기는 두 페이지 모두 `Document Desk` 그대로입니다.
- 저장소 전체에서 `(가칭)`·`Working Title`·`working name` 잔존 **0건**(문서 포함, 본 기록 제외). 결제·원본 미접수, `noindex, nofollow`, 루트 사이트·`sitemap.xml` 미연결 상태는 변경 없음.
- `page-test.mjs` §7 신설: 두 페이지의 `<title>` 고정 문자열, 헤더·footer 워드마크 2곳의 브랜드명(`Document Desk`)과 보조문, 배포 파일 5종(`index.html`·`en.html`·`app.js`·`routing.js`·`style.css`)의 임시 표기 0건을 단언합니다(기록 문서는 옛 표기를 인용하므로 제외).

자동 테스트(2026-12-17 재실행, 로컬 빌드)
- `routing-test.mjs` **5,616/5,616**
- `page-test.mjs` **376/376** (357 → 376: 브랜드명 단언 19건 추가)
- `contrast-check.py` **26/26** (색 변경 없음)
- `qa-browser.py` **39/39** — 로컬 headless Chromium 실제 실행, 콘솔 오류 0

| 항목 | 결과 | 확인 방법 |
| --- | --- | --- |
| 페이지 언어 `ko` 선언, 영어 구간 `lang="en"` | 통과 | `tests/page-test.mjs` §1·§2, 영어 링크·English 선택지에 `lang` 지정 |
| `h1` 1개, 제목 계층 건너뛰기 없음 | 통과 | `tests/page-test.mjs` §1 (h1 count = 1), 섹션 h2 → 카드/결과 h3 순서 |
| 랜드마크(header/main/footer) + 본문 바로가기 | 통과 | `tests/page-test.mjs` §1, 실브라우저 첫 Tab이 스킵 링크(`qa-browser.py`) |
| 하단 고지는 footer에 있고 본문에서도 도달 | 통과 | `#privacy` 개인정보 고지 섹션 + footer 고지 동시 제공 |
| 링크 문구가 목적을 드러냄, 새 창 사전 고지 | 통과 | 외부 링크 2곳 모두 "(새 창)"/"(new window)" 표기, "여기" 없음 |

## 2. 폼 (row 409 §2 · row 406 명세)

| 항목 | 결과 | 확인 방법 |
| --- | --- | --- |
| 모든 입력에 보이는 label, 선택지는 fieldset/legend | 통과 | 7개 fieldset·legend, 26개 radio가 모두 `<label>` 안에 있음 (`page-test.mjs` §2) |
| label 대용 placeholder 없음 | 통과 | 입력은 전부 radio 선택형, placeholder 자체가 없음 |
| 필수 표시를 색이 아니라 텍스트로 | 통과 | legend에 "(필수)"/"(required)" 텍스트 |
| 오류: 항목 옆 텍스트 + 상단 요약 + 포커스 이동 | 통과 | `page-test.mjs` §4(요약 heading 포커스, `fieldset.invalid` + `#err-*`), 실브라우저에서도 확인(`qa-browser.py` errors: focus moves to the summary) |
| `aria-describedby`로 안내·오류 연결 | 통과 | 각 radiogroup이 `hint-*`·`err-*`를 참조 |
| 자유입력 경고를 입력 전에 배치 | 통과 | 폼 좌측 최소수집 카드 + 각 항목 안내문 |
| 확인 버튼 문구에 행위 범위 포함 | 통과 | "사전검토 확인 (결제 아님)" / "Check the pre-check (not a payment)" — 제출·전송을 함의하지 않음 (`page-test.mjs` §6) |
| 결과 화면 포커스 이동, 색만으로 구분하지 않음 | 통과 | 실브라우저에서 결과 h2로 포커스, 결과 태그가 "결과 A/B/C" 텍스트 (`qa-browser.py`) |

## 3. 시각·조작 (row 409 §3)

| 항목 | 결과 | 확인 방법 |
| --- | --- | --- |
| 본문 대비 4.5:1, 큰 글자 3:1 | 통과 | `tests/contrast-check.py` — 26쌍 전부 기준 이상 (최저 4.71:1, 포커스 링 3.98:1) |
| 포커스 표시가 배경과 구분·가려지지 않음 | 통과 | `:focus-visible` 3px `#b06a14` + offset, 실브라우저에서 제출 버튼 포커스 링 `solid 3px` 확인 |
| 터치 대상 24×24px 이상 | 통과 | 선택지 min-height 44px, 버튼 48px, FAQ summary 44px |
| 320px 가로 스크롤 없음 | 통과 | headless Chromium 실측: ko/en 320·390·1280 전부 `scrollWidth ≤ viewport`, 스크린샷 `tests/shots/*-320.png` |
| 200% 확대에서 내용·기능 손실 없음 | 통과 | 1280 화면을 200% 확대한 상태(640 CSS px)에서 가로 스크롤 0, 스킵 링크·폼·비용표·고지 모두 존재. 텍스트만 200%로 키운 320px에서도 가로 스크롤 0·버튼 텍스트 잘림 0(영어판 결함 수정 후) — `qa-browser.py`, `*-zoom200.png`·`*-text200.png` |
| 글자 크기 브라우저 설정 존중 | 통과 | `font-size` 전부 rem/%/clamp, `html` 고정 축소 없음, `html{font-size:200%}` 실측 통과 |

## 4. 키보드·보조기술 (row 409 §4)

| 항목 | 결과 | 확인 방법 |
| --- | --- | --- |
| 키보드만으로 전체 흐름 완료, 포커스 트랩 없음 | 통과 | headless Chromium: 첫 Tab → 스킵 링크, 라디오 26개 도달, Space로 선택, Enter로 결과 A 렌더, 포커스가 결과 h2로 이동. JS로 포커스를 가두는 코드 없음 (`qa-browser.py`) |
| 동적 결과·오류 알림 방식 일관 | 통과 | `aria-live` 대신 **포커스 이동**으로 통일 (오류 요약 heading, 결과 h2). 중복 낭독 방지를 위해 `aria-live`는 쓰지 않음 |
| 장식 아이콘 대체텍스트 비움 | 통과 | 워드마크 `mark`는 `aria-hidden="true"` |
| 비용 표 머리글 연결 | 통과 | `<th scope="row">` + `<caption>` |
| 확대·고정 헤더가 포커스를 가리지 않음 | 통과 | 결과 h2 상단 424px > 스티키 헤더 하단 162px(320px), 1280px도 동일 — `elementFromPoint`로 확인 |

## 5. 모바일·성능 (row 409 §5)

| 항목 | 결과 | 확인 방법 |
| --- | --- | --- |
| iOS Safari·Android Chrome 실기 | 보류 | 이 환경은 Linux headless Chromium만 실행 가능(실기기·WebKit 없음). 레이아웃·확대·키보드는 Chromium에서 통과했고, iOS 주소창·자동 확대·스크롤 동작은 공개 전 동호 폰에서 1회 확인 필요 |
| 입력 시 자동 확대 막는 viewport 설정 금지 | 통과 | `maximum-scale`·`user-scalable=no` 없음 (`page-test.mjs` §1) |
| 느린 연결에서 제목·비용 고지·확인 불가 상태가 먼저 읽힘 | 통과 | 핵심 문구가 정적 HTML에 있음(스크립트 미실행 상태에서도 표시) |
| 스크립트 실패 시 결제·원본 안내로 오인될 문구 없음 | 통과 | `<noscript>` 안내 + routing.js 미로드 시 오류 카드만 표시, 페이지 어디에도 결제·원본 발송 지시 없음 |
| 콘솔 오류 없음 | 통과 | 6개 뷰포트 + 200% 조합 전부 콘솔 clean (`qa-browser.py`) |

## 6. 공개 게이트 (row 397 / row 417)

| 게이트 | 결과 | 근거 |
| --- | --- | --- |
| 총액 표기 | 통과(문안·렌더링) | `$69`는 항상 "총액 아님", SOS `$20/건` 분리, 우편료 "실비·확정 전 합계 미표시". 결과 A 표에 합계 행 없음, B·C는 `$` 숫자 자체가 없음 (`page-test.mjs` §4, `qa-browser.py`). `$89` 문구는 페이지·스크립트에서 제거 |
| 범위(유료 주문·결제·원본 수령 비활성) | 통과 | 결제 링크·반송 주소·주문 폼·파일 업로드 없음. 견적은 **버튼 없이 미개설 문장**으로만 안내하고 연락처를 받지 않음 (`page-test.mjs` §6, `qa-browser.py`) |
| 접근성·모바일 | 통과(실기기 1건 보류) | §1~§5 참조. Chromium 320·390·1280, 200% 확대·200% 텍스트, 키보드 흐름 전부 통과. iOS/Android 실기기만 남음 |
| 개인정보 고지 | 통과 | 무수집 구현과 일치하는 교체문 반영, 보관·삭제·제3자·폼 업체·마케팅 조항 삭제. 자리표시자 3종 확정 반영(오동호·odongho132@gmail.com·+1 310-714-7575·시행일 2026-12-17), 미치환 토큰 0건 (`page-test.mjs` §6) |
| 링크 | 통과(내부) | 언어 전환·앵커 링크 동작, 외부 SOS 공식 링크 1종. 깨진 링크·`#` 임시 링크 없음 |
| 교차검토 | 통과 | Muse 카피·개인정보·범위 판정(498행, 조건부 통과 4건 → 이번에 반영) + Gemini 검색·AIO 검수(499행). Orca 제외 확정에 따라 496행에서 재배정 |
| 실브라우저 QA | 통과 | `qa-browser.py` 39/39 (Pickle 담당, 496행) |

## 7. 라우팅 엔진 (row 419·421·423·425)

`tests/routing-test.mjs` — **5,616개 단언 통과**

- 전수 5,400조합: `A 240 · B 1,380 · C 3,780`, 겹침·빈틈 0. route를 정하는 90조합(A 4·B 23·C 63) 불변 확인.
- 골든 픽스처 1~18 + row 423 정정 반영(`california` → `ca_state`/`ca_county_or_notary`) + 추가 2건(`ca_county_or_notary+certified_copy`, row 425 플래그 2건) 전부 기대값 일치.
- row 425 공백 반영: A 240건 중 112건이 `deadline_unknown`/`extra_services_unknown` 플래그를 가짐(나머지 128건은 없음).
- 거부: 필수 7항목 각각 누락, enum 밖 값 8종(`issuer=california` 포함), 금지 필드 12종(이름·이메일·전화·주소·문서 이미지·ID·여권번호·결제·자유입력) 전부 저장 없이 거부.
- 출력 계약: `quote_cta`는 A에서만 true, `price_display`는 A만, `postage`·`total`은 항상 null, B/C는 `price_display=null`. `quote_cta`는 이제 "견적 미개설 안내 문장"을 띄우는 스위치로 쓰인다.

## 8. 공개 후 남은 일 (공개 후)

1. iOS Safari·Android Chrome 실기기에서 제출·오류·결과 화면 1회 확인(§5 보류) — 2026-12-19 동호 iOS Safari에서 tel 링크·케이스 코드 복사 정상 확인(결정 A). Android Chrome은 미확인.
2. ~~실기기 확인 뒤 루트 사이트·`sitemap.xml` 연결과 `noindex` 해제 여부 결정~~ → 2026-12-19 결정 B 실행(§10). 결제·수집 활성화는 이번 작업에서도 하지 않았다.
3. 운영 준비가 끝나면 견적 접수 경로를 열고, 그때 지원 연락처(현재 이메일 + 휴대폰) 처리 방식을 다시 정한다.
4. Google Search Console·Bing Webmaster Tools에 KO·EN 색인 요청.

## 9. 2026-12-18 v3 무전송 케이스 코드·4열 운영판 구현 패킷 (624행 5단계)

| 항목 | 결과 | 근거 |
| --- | --- | --- |
| ① 비용표 교체문 4줄 | 통과 | KO `$69 (파일럿 1건 기준) — 총액이 아닙니다` / `$20 (파일럿 1건 기준, 별도)`, EN `$69 (pilot: one document) — not the total` / `$20 (pilot: one document, separate)`. `per document`/`건` 단위 제거, 히어로·결과 패널·비용표 모두 통일 (`page-test.mjs` §8) |
| ② 케이스 코드 v3 | 통과 | `AP<스키마><route><6자리>-<체크섬2자>`, 언어 제외 6항목, 36진법 2자 체크섬. 벡터 7건 일치·거부 8건 전부 null(체크섬 변조·route 위조·스키마 2·자리 범위 초과·자릿수 부족·빈 값·null·PII 주입), 전 조합 2,700건 왕복 무손실, 1자리 변조 16,200건 전수 거부, KO/EN 동일 코드 (`routing-test.mjs` §5, `page-test.mjs` §9) |
| ③ 결과 패널 DOM 계약 | 통과 | `#result[data-result-panel]`. A+one만 비용표·견적 미개설 문구 표시. A+two_or_more·B·C는 패널 내 `.price-table` 0건·`$` 0건·견적 CTA 0건, 경계 문구 표시, 요약 코드는 생성. 선택 변경 시 패널·코드·비용표 즉시 초기화, 코드 생성 전 복사 버튼 비활성, 클릭 시에만 `clipboard.writeText` 1회 + 수동 복사 폴백 (`page-test.mjs` §9~§10, `qa-browser.py` 48/48) |
| ④ 정적 감사 4종 | 통과 | KO/EN 각각 네트워크(fetch/XHR/sendBeacon/WebSocket/EventSource) 0, storage(localStorage/sessionStorage/indexedDB/document.cookie) 0, 로그·분석 인자(selections/case_code/caseCode/decode() 0, 클릭 핸들러 밖 clipboard.writeText 0, innerHTML 코드·선택값 0 (`static-audit.mjs`, `static-audit-2026-12-18.json`) |
| ⑤ 공유 파일럿 운영판 4열 축소 | 통과(합성 연습 후 빈 상태) | 탭 1 헤더 `case_id | route | state | transition_at` 4열, `route` A/B/C·`state` received/needs_info/quote_drafted/out_of_scope 유효성 검사. `case_code`·해시·매핑 저장 없음. 합성 벡터로 등록·전이 연습 후 합성 행 삭제, 실제 데이터 0건(게이트 닫힘) |
| 게이트 | 닫힘 유지 | 결제·원본 접수·자동 전송 없음. `noindex, nofollow` 유지, 루트 사이트·sitemap 미연결 유지 |

## 10. 2026-12-19 결정 B — noindex 해제 및 루트 사이트 연결 (549행 체크리스트)

| 항목 | 결과 | 근거 |
| --- | --- | --- |
| ① KO·EN `noindex` 메타 제거 | 통과 | 두 페이지 모두 `<meta name="robots" content="index,follow,max-image-preview:large">`. 라이브 소스에 `noindex` 0건 확인(`page-test.mjs` §1·§11) |
| ② 색인 대상 문구 점검 | 통과 | `검토용 빌드`/`Review build` 내부 표기 제거 → `사전검토 안내 — 견적·결제·원본 접수는 아직 열려 있지 않습니다.` / `Pre-check — quotes, payment and original-document intake are not open yet.` 결제·원본 미접수, `$69 (파일럿 1건 기준) — 총액이 아닙니다`, 민간·정부 기관 아님·보장 없음, 사전검토=계약·위임 아님 고지 그대로 (§3·§6·§8·§11) |
| ③ canonical·hreflang·title/description 정합 | 통과 | canonical 자기 절대 URL(KO `/ca-apostille-precheck/`, EN `/ca-apostille-precheck/en.html`), hreflang 절대경로 ko·en·x-default(EN), OG/Twitter 메타 + `og.png` 1200×630. title·description 한/영 대응 확인 (§11) |
| ④ sitemap·llms 포함(루트 연결과 함께) | 통과 | 루트 `sitemap.xml`에 KO·EN 두 URL 추가(lastmod 2026-12-19, 8 URL), 루트 `llms.txt` Tools 항목에 미접수·총액 아님 고지와 함께 추가, 루트 랜딩 Tools 카드·JSON-LD owns 연결, `robots.txt`에 아포스티유 Disallow 없음 |
| ⑤ 결정 C 닫힘 유지 | 통과 | 결제 링크·원본 발송 안내·연락처 수집 새로 생김 0건 (§3·§11, static-audit 4종 0건) |
| 사후 검증 5기준 | 통과 | ①라이브 KO·EN `noindex` 0건 ②`Document Desk`·임시 표기 0건 ③연락처·개인정보 고지·총액 아님·미접수 고지 유지 ④루트 연결(카드·sitemap 8 URL·llms 항목) ⑤결제 링크·원본 발송 안내 신규 0건 |

자동 테스트(2026-12-19 재실행, 로컬 빌드)
- `routing-test.mjs` **5,669/5,669**
- `page-test.mjs` **533/533** (474 → 533: §11 공개 메타·공지·링크 단언 추가)
- `contrast-check.py` **26/26**
- `qa-browser.py` **48/48** — 로컬 headless Chromium, 콘솔 오류 0
- `static-audit.mjs` **통과** — KO/EN 네트워크·storage·로그 인자·clipboard 0건
