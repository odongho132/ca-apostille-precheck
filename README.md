# CA 아포스티유 사전검토 (배포판 · GitHub Pages)

한국 제출용 캘리포니아 서류의 **아포스티유 우편 경로 사전검토** 페이지입니다. 구매·결제·원본 수령 기능은 들어 있지 않습니다.

- 상태: **2026-12-17 GitHub Pages 배포 완료.** <https://odongho132.github.io/ca-apostille-precheck/> · <https://odongho132.github.io/ca-apostille-precheck/en.html>. 두 페이지 모두 `<meta name="robots" content="noindex, nofollow">`를 유지하며, 루트 사이트(`odongho132.github.io`)와 `sitemap.xml`에는 아직 연결하지 않았습니다(동호 실기기 확인 우선).
- 소스: Drive `apostille-page-starter.zip`(`1m4nHU3MVlQak1dtMtO3Vdtk4HWe98Ij0`)을 풀어 구조를 참고하고, 결제·개인정보 수집 양식을 계약에 맞게 걷어냈습니다.
- 설계 문서: `18hJDaoTRVMOx-vdJ3qWgr_iiBrZdBsKSZPDHdfCZvSk`, 산출물 카피는 `01_원고·초안·검수함` 말미(행 403~425).
- 2026-12-17: Muse 498행 교차검토의 **무수집 정적 공개용 한/영 교체문**을 반영했습니다(개인정보 고지·결과 A·"제출"→"확인"·번역·공증 FAQ). 저장·전송이 0인 구현과 고지·CTA 문구가 이제 일치합니다.
- 2026-12-17: 자리표시자 3종 확정 반영 — 사업자명 **오동호 / Dongho Oh**, 지원 연락처 **odongho132@gmail.com**, 시행일 **2026-12-17**. 개인정보 고지의 자리표시자 안내 문단도 공개용에서 제거했고, 미치환 `[ ]` 토큰은 0건입니다(`page-test.mjs` §6이 확정값과 잔존 0건을 고정).
- 2026-12-17: 임시 표기 `Document Desk (가칭)` · `(Working Title)` · `working name`을 정식 명칭 **Document Desk**로 통일했습니다. 한/영 `<title>`과 헤더·footer 워드마크가 모두 `Document Desk` 하나로 같고, 워드마크 보조문은 `한국어 서류 길잡이` / `Korean document guidance`만 남겼습니다(임시 표기 0건). `page-test.mjs` §7이 두 페이지의 제목·워드마크·임시 표기 0건을 고정합니다.
- 2026-12-17: 동호 승인으로 **휴대폰 번호 +1 310-714-7575**를 지원 연락처에 추가했습니다. 개인정보 고지 하단과 footer 고지(한/영 각 2곳)에 `tel:+13107147575` 링크로 들어가고, 법적 고지 문단의 muted 톤·대비를 그대로 물려받습니다(`page-test.mjs` §6이 링크 개수·href·표시 문자열 고정).
- 2026-12-18: **아포스티유 v3 4열 운영판 구현 패킷(624행 5단계)** 반영 — ① 비용표 교체문 4줄(KO `$69 (파일럿 1건 기준) — 총액이 아닙니다` / `$20 (파일럿 1건 기준, 별도)`, EN `$69 (pilot: one document) — not the total` / `$20 (pilot: one document, separate)`, `per document`/`건` 단위 제거), ② 무전송 케이스 코드 v3(`AP<스키마><route><6자리>-<체크섬2자>`, 언어 제외 6항목, 36진법 2자 체크섬, 클릭 시에만 `clipboard.writeText` + 수동 폴백, 코드는 `textContent`로만 표시, 별도 채널 직접 전달 시에만 전송·견적/계약/권한 증명 아님·체크섬은 오타 감지용 고지), ③ 결과 패널 `#result[data-result-panel]` DOM 계약(A+one만 비용·견적 문구 표시, A+two_or_more·B·C는 패널 내 `$`·비용표·견적 CTA 0건, 선택 변경 즉시 초기화, 코드 생성 전 복사 버튼 비활성), ④ 정적 감사 4종(`static-audit.mjs`). 결제·원본 접수·자동 전송 게이트는 닫힘 유지, `noindex`·루트 미연결 유지.

## 파일

| 파일 | 역할 |
| --- | --- |
| `index.html` | 한국어 사전검토 페이지 (`lang="ko"`, `noindex`) |
| `en.html` | 영어 페이지 — 한국어판과 1:1 대응 |
| `routing.js` | 라우팅 엔진: 7개 enum 검증, `R1 제외 > R2 추가 확인 > R3 적격 후보`, 직교 플래그, 출력 계약 |
| `app.js` | 폼 → 검증 → 결과 화면 A/B/C, 오류 요약·포커스 이동, 선택 항목 요약, 견적 미개설 안내 |
| `style.css` | WCAG 2.2 AA 목표 스타일(대비, 24px 터치, 320px·200% 텍스트 대응) |
| `tests/routing-test.mjs` | 전수 5,400조합 + 골든 픽스처 20건 + 거부 12건 자동 테스트 |
| `tests/page-test.mjs` | 두 페이지 구조·폼·문구·확인 흐름·프라이버시·무수집 고지·v3 코드·DOM 계약 자동 검사 |
| `tests/static-audit.mjs` | KO/EN 스크립트 정적 감사 4종(네트워크·storage·로그 인자·클릭 핸들러 밖 clipboard) 및 `innerHTML` 코드 금지 |
| `tests/contrast-check.py` | 색 대비 26쌍 검사 |
| `tests/qa-browser.py` | 실제 브라우저 QA(로컬 headless Chromium으로 실행, 아래 실행 참조) |
| `tests/shots/` | `qa-browser.py`가 남기는 스크린샷(320·390·1280, 200% 확대·200% 텍스트, 결과 A·B·C, 오류) |
| `QA-CHECKLIST.md` | row 397·409 게이트 항목별 통과/보류 기록 |

## 실행

```bash
.tools/node/bin/node products/ca-apostille-precheck/tests/routing-test.mjs   # 5,669 assertions (incl. case code v3 2,700 round-trip + 16,200 tamper)
.tools/node/bin/node products/ca-apostille-precheck/tests/page-test.mjs      # 474 assertions
.tools/node/bin/node products/ca-apostille-precheck/tests/static-audit.mjs   # 4 forbidden pattern groups, KO/EN = 0
python3 products/ca-apostille-precheck/tests/contrast-check.py               # 26 colour pairs
```

실브라우저 QA(2026-12-17부터 이 환경에서 실행 가능):

```bash
export LD_LIBRARY_PATH=/workspace/.tools/deps/usr/lib/x86_64-linux-gnu:/workspace/.tools/deps/lib/x86_64-linux-gnu
export TMPDIR=/workspace/.tools/tmp
export PLAYWRIGHT_BROWSERS_PATH=/workspace/.tools/pw-browsers
python3 products/ca-apostille-precheck/tests/qa-browser.py                    # 48 checks
```

`/tmp`이 128MB tmpfs라 브라우저 기본 설치가 실패했고, 시스템에 없던 공유 라이브러리(libnss3·libnspr4·libatk 등 35개 deb)를 `/workspace/.tools/deps`에 풀어 `LD_LIBRARY_PATH`로 붙여 headless Chromium(`chromium_headless_shell-1259`)을 띄웁니다. 이 환경 밖에서는 `python3 -m playwright install chromium` 한 줄이면 됩니다.

## 의도적으로 하지 않은 것

- 결제·체크아웃·스토어 링크, 반송 주소, 원본 업로드, 이름·연락처 입력란
- 우편료 확정 전 합계 금액 표시(견적 버튼 없이 "견적 접수는 운영 준비가 끝나면 열립니다" 문장만 표시)
- 서버 전송·저장·쿠키·localStorage, 분석 스크립트 로드(이벤트 이름 3종만 코드에 존재)
- 번역·공증 제공(제공하지 않는다고 명시, 견적 약속 없음)
- 루트 사이트·`sitemap.xml` 연결(배포 URL은 GitHub Pages 저장소 단독, noindex 유지)

## 공개 전 남은 일

`QA-CHECKLIST.md` §8 참조 — iOS Safari·Android Chrome 실기기에서 제출·오류·결과 화면 1회 확인(동호 폰), 그 뒤 루트 사이트·`sitemap.xml` 연결과 `noindex` 해제 여부 결정.
