/* CA apostille pre-check — form wiring
 * Local build: no network calls, no storage, no payment, no document intake.
 * The routing decision itself lives in routing.js (data contract 419/421/423/425).
 */
(function () {
  "use strict";

  var R = window.ApostilleRouting;
  var lang = (document.documentElement.lang || "ko").slice(0, 2);
  if (lang !== "ko" && lang !== "en") lang = "ko";

  var form = document.getElementById("precheck-form");
  var summary = document.getElementById("error-summary");
  var errorList = document.getElementById("error-list");
  var resultSection = document.getElementById("result");
  var mount = document.getElementById("result-mount");
  var seen = Object.create(null);

  if (!form || !resultSection || !mount) return;

  /* Text for every enum value, in both languages. The wording is the one in the
     pre-check copy (rows 406/408/411); it never claims a final decision. */
  var LABELS = {
    ko: {
      issuer: {
        ca_state: "캘리포니아 주정부·카운티 발급",
        ca_county_or_notary: "캘리포니아 공증 (공증인)",
        federal: "연방정부 발급",
        other_state: "다른 주 발급",
        korea: "한국 발급",
        unknown: "모름"
      },
      document_form: {
        certified_copy: "인증 사본",
        notarized_original: "공증 원본",
        informational_copy: "정보용 사본",
        plain_copy: "일반 복사본·스캔·사진만 보유",
        unknown: "모름"
      },
      receiving_requirement_confirmed: {
        yes: "한국 기관 요구 조합 확인함",
        no: "한국 제출·요구 미확인",
        unknown: "한국 외 국가 또는 모름"
      },
      document_count: { one: "1건", two_or_more: "2건 이상" },
      deadline_urgency: { standard: "여유 있음", urgent: "촉박함", unknown: "모름" },
      extra_services_needed: {
        none: "둘 다 아님",
        translation: "번역 필요",
        notarization: "공증 필요",
        both: "번역·공증 둘 다 필요",
        unknown: "모름"
      },
      language: { ko: "한국어", en: "English" }
    },
    en: {
      issuer: {
        ca_state: "State of California or a California county",
        ca_county_or_notary: "Notarized in California",
        federal: "U.S. federal agency",
        other_state: "Another U.S. state",
        korea: "Issued in Korea",
        unknown: "Unknown"
      },
      document_form: {
        certified_copy: "Certified copy",
        notarized_original: "Notarized original",
        informational_copy: "Informational copy",
        plain_copy: "Plain photocopy, scan or photo only",
        unknown: "Unknown"
      },
      receiving_requirement_confirmed: {
        yes: "Korean requirement confirmed",
        no: "Submitting in Korea, requirement unconfirmed",
        unknown: "Another country or unknown"
      },
      document_count: { one: "One document", two_or_more: "Two or more" },
      deadline_urgency: { standard: "Not urgent", urgent: "Tight", unknown: "Unknown" },
      extra_services_needed: {
        none: "Neither",
        translation: "Translation needed",
        notarization: "Notarization needed",
        both: "Both",
        unknown: "Unknown"
      },
      language: { ko: "한국어", en: "English" }
    }
  };

  var FIELD_LABELS = {
    ko: {
      issuer: "발급 주·기관 유형",
      document_form: "문서 형태",
      receiving_requirement_confirmed: "제출 기관 요구 확인",
      document_count: "문서 건수",
      deadline_urgency: "희망 기한",
      extra_services_needed: "번역·공증 필요 여부",
      language: "안내 언어"
    },
    en: {
      issuer: "Issuing state or agency",
      document_form: "Document form",
      receiving_requirement_confirmed: "Receiving requirements confirmed",
      document_count: "Number of documents",
      deadline_urgency: "Target deadline",
      extra_services_needed: "Translation or notarization",
      language: "Language for updates"
    }
  };

  var ERROR_TEXT = {
    ko: {
      required: "이 항목을 선택해 주세요.",
      invalid_enum: "허용되지 않는 값입니다. 목록에서 다시 선택해 주세요.",
      forbidden_field: "이 양식에서 받지 않는 항목입니다. 입력값은 저장하지 않았습니다.",
      invalid_payload: "입력 형식을 확인할 수 없습니다. 페이지를 새로 고친 뒤 다시 시도해 주세요."
    },
    en: {
      required: "Choose one option for this item.",
      invalid_enum: "That value is not allowed. Please pick one of the listed options.",
      forbidden_field: "This form does not accept that field; nothing was stored.",
      invalid_payload: "The submission could not be read. Reload the page and try again."
    }
  };

  var FLAG_TEXT = {
    ko: {
      multi_document: "문서 2건 이상 — 파일럿은 서류 1건 기준입니다. 복수 문서는 별도 확인 후 가능 여부를 안내합니다.",
      urgent: "촉박한 기한 — 처리 기간을 보장하지 않고 급행도 제공하지 않습니다.",
      extra_services: "번역·공증 — 제공하지 않습니다. 제출 기관이 요구하면 별도로 준비하셔야 합니다.",
      deadline_unknown: "기한 미확인 — 견적 단계에서 확인하며 처리 기간은 보장되지 않습니다.",
      extra_services_unknown: "번역·공증 필요 여부 미확인 — 제공하지 않는 항목이므로 제출 기관에 직접 확인하세요."
    },
    en: {
      multi_document: "Two or more documents — the pilot covers one document; multiple documents require separate confirmation before any quote.",
      urgent: "Tight deadline — processing time is not guaranteed and expedited handling is not offered.",
      extra_services: "Translation or notarization — not offered. If the receiving institution requires it, you will need to arrange it separately.",
      deadline_unknown: "Deadline unknown — confirmed at the quote stage; processing time is not guaranteed.",
      extra_services_unknown: "Translation or notarization need unknown — not offered here; check directly with the receiving institution."
    }
  };

  var RESULT_COPY = {
    ko: {
      common: "아래 결과는 입력하신 선택 항목만으로 본 경로 안내입니다. 서류 실물을 확인한 확정 판정이 아니며, 발급 기관과 제출 기관의 요구에 따라 달라질 수 있습니다. 이 단계에서는 결제나 원본 발송을 받지 않습니다.",
      a: {
        tag: "결과 A · 적격 후보",
        title: "캘리포니아 우편 경로를 검토할 수 있습니다",
        body: "입력하신 내용으로는 캘리포니아 주무장관실 우편 접수 경로가 후보입니다. 이 결과는 선택 항목만으로 본 경로 안내이며, 발급 형태와 제출 기관 요구에 따라 달라질 수 있습니다. 예상 비용은 서비스비 $69 (파일럿 1건 기준, 총액 아님), 주무장관실 우편 수수료 $20 (파일럿 1건 기준, 별도), 실제 우편료로 구성되며, 우편료가 확정되기 전에는 합계를 표시하지 않습니다. 번역·공증·급행은 제공하지 않습니다.",
        boundaryBody: "입력하신 내용으로는 캘리포니아 주무장관실 우편 접수 경로가 후보입니다. 파일럿은 서류 1건 기준입니다. 복수 문서는 별도 확인 후 가능 여부를 안내합니다. 이 결과만으로 견적·계약이 성립하지 않습니다. 번역·공증·급행은 제공하지 않습니다.",
        quoteClosed: "견적 접수는 운영 준비가 끝나면 열립니다. 지금은 원본을 보내지 마세요.",
        review: "입력 다시 확인하기"
      },
      b: {
        tag: "결과 B · 추가 확인 필요",
        title: "몇 가지를 더 확인해야 경로를 정할 수 있습니다",
        body: "발급 주체나 제출 기관의 요구가 확인되지 않아 지금은 경로와 비용을 안내할 수 없습니다. 추측으로 견적을 내지 않습니다. 제출 기관에 (1) 아포스티유가 필요한지, (2) 어떤 형태의 서류(인증사본·공증 원본 등)를 요구하는지 확인하신 뒤 다시 사전검토를 진행해 주세요. 문서 사진이나 식별 번호는 보내지 마세요.",
        review: "입력 다시 확인하기"
      },
      c: {
        tag: "결과 C · 대상 경로 아님",
        title: "이 서비스의 대상 경로가 아닙니다",
        body: "입력하신 내용은 캘리포니아 주무장관실 우편 경로 대상이 아닙니다. 연방 발급 서류는 연방 기관, 타주 발급 서류는 해당 주, 한국 발급 서류는 한국 기관의 절차를 따릅니다. 이 결과 화면에서는 견적과 접수를 열지 않습니다. 발급 기관을 잘못 선택하셨다면 입력을 다시 확인해 주세요.",
        review: "입력 다시 확인하기"
      },
      selectionsTitle: "입력한 선택 항목",
      flagsTitle: "확인할 점",
      priceTitle: "예상 비용 구성",
      priceRows: [
        ["서비스비", "$69 (파일럿 1건 기준) — 총액이 아닙니다"],
        ["주무장관실 우편 수수료", "$20 (파일럿 1건 기준, 별도)"],
        ["우편료 (발송·반송)", "실비 별도 · 확정 전 합계 미표시"],
        ["번역·공증·급행", "제공하지 않음"]
      ],
      priceCaption: "우편료가 확정되기 전에는 합계 금액을 표시하지 않습니다.",
      codeTitle: "선택 요약 코드",
      copyLabel: "코드 복사",
      copyDone: "복사했습니다. 이 페이지는 코드를 자동으로 보내지 않습니다.",
      copyFail: "자동 복사가 되지 않았습니다. 코드를 선택해 직접 복사해 주세요.",
      codeNotice: "이 코드는 선택 요약이며 견적·계약·권한 증명이 아닙니다. 별도 채널로 직접 보내실 때만 전달되며, 이 페이지는 자동으로 보내지 않습니다.",
      checksumNote: "코드 끝 2자리 체크섬은 오타 감지용일 뿐 인증이나 보안 서명이 아닙니다.",
      dup: "같은 선택으로 이미 결과를 만들었습니다. 같은 결과를 다시 보여 드리며 새 기록은 만들지 않았습니다.",
      scriptFail: "사전검토 계산 스크립트를 불러오지 못했습니다. 이 화면은 결제나 원본 접수를 받지 않으며, 페이지를 새로 고친 뒤 다시 시도해 주세요."
    },
    en: {
      common: "This result is route guidance based only on the options you selected. It is not a final determination from reviewing your document, and it may change depending on the issuing and receiving institutions' requirements. We do not accept payment or original documents at this stage.",
      a: {
        tag: "Result A · Eligible candidate",
        title: "The California mail-in route may apply",
        body: "Based on your selections, the California Secretary of State mail-in route is a possible path. This result is route guidance from your selections only; it may change with the document form and the receiving institution's requirements. Estimated cost consists of a $69 service fee (pilot: one document, not the total), a $20 Secretary of State mail fee (pilot: one document, separate), and actual postage; no total is shown until postage is confirmed. Translation, notarization, and expedited handling are not offered.",
        boundaryBody: "Based on your selections, the California Secretary of State mail-in route is a possible path. The pilot covers one document. Multiple documents require separate confirmation before any quote. This result is not a quote or contract. Translation, notarization, and expedited handling are not offered.",
        quoteClosed: "Quote intake will open once operations are ready. Please do not send original documents yet.",
        review: "Review my selections"
      },
      b: {
        tag: "Result B · More information needed",
        title: "We need a few more details to determine the route",
        body: "Because the issuing authority or the receiving institution's requirements are not confirmed, we cannot indicate a route or cost yet, and we will not guess a quote. Please confirm with the receiving institution (1) whether an apostille is required and (2) what document form it requires (such as a certified copy or a notarized original), then run the pre-check again. Please do not send document images or ID numbers.",
        review: "Review my selections"
      },
      c: {
        tag: "Result C · Outside this route",
        title: "This is outside the route we handle",
        body: "Your selections do not fall under the California Secretary of State mail-in route. Federally issued documents follow the federal process, documents issued by another state follow that state's process, and documents issued in Korea follow the Korean process. No quote or intake is opened from this result. If you selected the issuing authority by mistake, please review your selections.",
        review: "Review my selections"
      },
      selectionsTitle: "Your selections",
      flagsTitle: "What to note",
      priceTitle: "Estimated cost breakdown",
      priceRows: [
        ["Service fee", "$69 (pilot: one document) — not the total"],
        ["Secretary of State mail fee", "$20 (pilot: one document, separate)"],
        ["Postage (outbound and return)", "Actual cost, separate · no total shown until confirmed"],
        ["Translation, notarization, expedited", "Not offered"]
      ],
      priceCaption: "No total is shown until postage is confirmed.",
      codeTitle: "Selection summary code",
      copyLabel: "Copy code",
      copyDone: "Copied. This page does not send the code automatically.",
      copyFail: "Automatic copy did not work. Select the code and copy it manually.",
      codeNotice: "This code is a summary of your selections, not a quote, contract, or proof of eligibility. It is shared only if you send it yourself through a separate channel; this page does not send it automatically.",
      checksumNote: "The two-character checksum at the end is for typo detection only, not authentication or a security signature.",
      dup: "These selections already produced a result. The same result is shown again and no new record was created.",
      scriptFail: "The pre-check script did not load, so no result can be calculated. This page accepts no payment or original documents; reload and try again."
    }
  };

  /* Analytics stays inert on purpose: only the three contracted event names,
     never the selected values, never contact details. No tracker is loaded here. */
  function track(name) {
    try {
      if (window.umami && typeof window.umami.track === "function") {
        window.umami.track(name);
      }
    } catch (e) {
      /* never break the form for analytics */
    }
  }

  if (!R) {
    resultSection.hidden = false;
    mount.textContent = "";
    var failCard = el("div", { class: "result-card c" });
    failCard.appendChild(el("p", { class: "result-tag", text: lang === "ko" ? "오류" : "Error" }));
    failCard.appendChild(el("p", { text: RESULT_COPY[lang].scriptFail }));
    mount.appendChild(failCard);
    return;
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === "text") node.textContent = attrs[k];
        else node.setAttribute(k, attrs[k]);
      });
    }
    (children || []).forEach(function (c) {
      if (typeof c === "string") node.appendChild(document.createTextNode(c));
      else if (c) node.appendChild(c);
    });
    return node;
  }

  function selectedValues() {
    var data = {};
    R.FIELDS.forEach(function (field) {
      var checked = form.querySelector('input[name="' + field + '"]:checked');
      if (checked) data[field] = checked.value;
    });
    return data;
  }

  function clearErrors() {
    summary.hidden = true;
    errorList.textContent = "";
    R.FIELDS.forEach(function (field) {
      var box = document.getElementById("fs-" + field);
      var msg = document.getElementById("err-" + field);
      if (box) box.classList.remove("invalid");
      if (msg) {
        msg.hidden = true;
        msg.textContent = "";
      }
    });
  }

  function showErrors(errors) {
    errorList.textContent = "";
    var firstField = null;
    errors.forEach(function (err) {
      var field = err.field;
      var known = R.FIELDS.indexOf(field) !== -1;
      var li = document.createElement("li");
      if (!known) {
        li.textContent = (FIELD_LABELS[lang][field] || field) + " — " + ERROR_TEXT[lang][err.code];
      } else {
        var a = document.createElement("a");
        a.href = "#fs-" + field;
        a.textContent = FIELD_LABELS[lang][field];
        a.addEventListener("click", function (ev) {
          ev.preventDefault();
          focusField(field);
        });
        li.appendChild(a);
        li.appendChild(document.createTextNode(" — " + ERROR_TEXT[lang][err.code]));
        var msg = document.getElementById("err-" + field);
        var box = document.getElementById("fs-" + field);
        if (msg) {
          msg.textContent = ERROR_TEXT[lang][err.code];
          msg.hidden = false;
        }
        if (box) box.classList.add("invalid");
        if (!firstField) firstField = field;
      }
      errorList.appendChild(li);
    });
    summary.hidden = false;
    var heading = summary.querySelector("h2");
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus();
    }
    if (firstField) {
      /* Focus stays on the summary so a screen-reader user hears the list first;
         the first invalid item is one Tab away through the in-list link. */
      summary.dataset.firstInvalid = firstField;
    }
  }

  function focusField(field) {
    var input = form.querySelector('input[name="' + field + '"]');
    if (!input) return;
    input.focus();
    input.scrollIntoView({ block: "center", behavior: "auto" });
  }

  function renderSelections(selections) {
    var dl = el("dl", { class: "summary-list" });
    R.FIELDS.forEach(function (field) {
      var dt = el("dt", { text: FIELD_LABELS[lang][field] });
      var dd = el("dd", { text: LABELS[lang][field][selections[field]] || selections[field] });
      dl.appendChild(dt);
      dl.appendChild(dd);
    });
    return dl;
  }

  function renderResult(out) {
    var copy = RESULT_COPY[lang];
    var key = out.route === "eligible_candidate" ? "a" : out.route === "need_info" ? "b" : "c";
    /* Derived pilot quote eligibility: only route A with one document. A with
       two or more keeps route A but shows no cost figure and no quote CTA. */
    var eligible = key === "a" && out.selections.document_count === "one";
    var card = el("div", { class: ["result-card", key].join(" ") });

    card.appendChild(el("p", { class: "result-tag", text: copy[key].tag }));
    var h2 = el("h2", { text: copy[key].title, tabindex: "-1" });
    card.appendChild(h2);
    card.appendChild(el("p", { class: "result-warning", text: copy.common }));
    card.appendChild(el("p", { text: key === "a" && !eligible ? copy.a.boundaryBody : copy[key].body }));

    if (eligible && out.price_display) {
      var table = el("table", { class: "price-table" });
      table.appendChild(el("caption", { text: copy.priceCaption }));
      var tbody = el("tbody");
      copy.priceRows.forEach(function (row) {
        var tr = el("tr");
        tr.appendChild(el("th", { scope: "row", text: row[0] }));
        tr.appendChild(el("td", { text: row[1] }));
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      card.appendChild(el("h3", { text: copy.priceTitle }));
      card.appendChild(table);
    }

    if (out.flags.length) {
      var flags = el("div", { class: "flags" });
      flags.appendChild(el("h3", { text: copy.flagsTitle }));
      var ul = el("ul");
      out.flags.forEach(function (flag) {
        ul.appendChild(el("li", { text: FLAG_TEXT[lang][flag] || flag }));
      });
      flags.appendChild(ul);
      card.appendChild(flags);
    }

    card.appendChild(el("h3", { text: copy.selectionsTitle }));
    card.appendChild(renderSelections(out.selections));

    var code = R.encodeSelections(out.selections);
    if (code) {
      var codeBox = el("div", { class: "case-code-box" });
      codeBox.appendChild(el("h3", { text: copy.codeTitle }));
      var codeEl = el("code", { class: "case-code", "data-case-code": "" });
      codeBox.appendChild(codeEl);
      var copyBtn = el("button", { type: "button", class: "button secondary copy-code", "data-copy-code": "" });
      copyBtn.appendChild(document.createTextNode(copy.copyLabel));
      copyBtn.disabled = true;
      codeBox.appendChild(copyBtn);
      var copyStatus = el("p", { class: "fineprint", "data-copy-status": "", role: "status" });
      codeBox.appendChild(copyStatus);
      codeBox.appendChild(el("p", { class: "case-code-notice", text: copy.codeNotice }));
      codeBox.appendChild(el("p", { class: "fineprint", text: copy.checksumNote }));
      /* The code is displayed with textContent only; copying is enabled only
         after the code exists and happens only on this button click. */
      codeEl.textContent = code;
      copyBtn.disabled = false;
      copyBtn.addEventListener("click", function () {
        var manualCopy = function () {
          try {
            var range = document.createRange();
            range.selectNodeContents(codeEl);
            var sel = window.getSelection();
            if (sel) {
              sel.removeAllRanges();
              sel.addRange(range);
            }
          } catch (e) {
            /* manual selection is a best-effort fallback */
          }
          copyStatus.textContent = copy.copyFail;
        };
        try {
          if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
            navigator.clipboard.writeText(code).then(function () {
              copyStatus.textContent = copy.copyDone;
            }, manualCopy);
          } else {
            manualCopy();
          }
        } catch (e) {
          manualCopy();
        }
      });
      card.appendChild(codeBox);
    }

    var actions = el("div", { class: "result-actions" });
    var review = el("button", { type: "button", class: "button secondary", text: copy[key].review });
    review.addEventListener("click", function () {
      document.getElementById("precheck").scrollIntoView({ block: "start", behavior: "auto" });
      focusField("issuer");
    });
    actions.appendChild(review);
    card.appendChild(actions);

    if (out.quote_cta) card.appendChild(el("p", { class: "result-note", text: copy.a.quoteClosed }));

    mount.textContent = "";
    mount.appendChild(card);
    resultSection.hidden = false;
    h2.focus();
  }

  function resetResult() {
    if (resultSection.hidden && !mount.firstChild) return;
    mount.textContent = "";
    resultSection.hidden = true;
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    clearErrors();

    var data = selectedValues();
    var check = R.validate(data);
    if (!check.ok) {
      resetResult();
      showErrors(check.errors);
      return;
    }

    var out;
    try {
      out = R.classify(data);
    } catch (e) {
      resetResult();
      showErrors((e && e.errors) || [{ field: "*", code: "invalid_payload" }]);
      return;
    }

    var key = R.selectionKey(data);
    var duplicate = !!seen[key];
    seen[key] = true;

    renderResult(out);
    track("precheck_result");

    if (duplicate) {
      mount.querySelector(".result-card").appendChild(el("p", { class: "result-note", text: RESULT_COPY[lang].dup }));
    }
  });

  form.addEventListener("change", function () {
    /* Any selection change clears the previous code, cost table and CTA at once. */
    resetResult();
    var data = selectedValues();
    if (!summary.hidden && R.validate(data).ok) clearErrors();
  });

  track("precheck_started");
})();
