/* Loaded only by the local opt-in server. The original report still renders first. */
(function () {
  const pair = (en, zh) => ({ en, zh });
  function element(tag, className) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    return node;
  }

  function bilingual(copy) {
    const span = element("span");
    span.dataset.reportEn = copy.en;
    span.dataset.reportZh = copy.zh;
    span.textContent = copy.en;
    return span;
  }

  function withCopy(tag, copy, className) {
    const node = element(tag, className);
    node.append(bilingual(copy));
    return node;
  }

  function renderReport(target, report) {
    target.append(withCopy("h3", report.main_problem));
    const section = (label, entries) => {
      if (!entries.length) return;
      target.append(withCopy("h4", label));
      const list = element("ul");
      for (const copy of entries) list.append(withCopy("li", copy));
      target.append(list);
    };
    section(pair("Verified evidence", "已核對的證據"), report.evidence);
    const relationships = report.physics_interpretation.map(item => {
      const compatible = item.level === "physics_compatible";
      return pair((compatible ? "Physics-compatible. " : "Measured observation. ") + item.description.en,
        (compatible ? "物理上相符。" : "實測觀察。") + item.description.zh);
    });
    section(pair("Physics interpretation", "球路物理解讀"), relationships);
    if (report.improvement_focuses.length) {
      target.append(withCopy("h4", pair("Improvement focuses", "改善重點")));
      for (const item of report.improvement_focuses) {
        target.append(withCopy("p", item.outcome, "ai-focus"));
        if (item.recommendation) {
          target.append(withCopy("p", pair("Comparison-supported. " + item.recommendation.en,
            "有對照支持。" + item.recommendation.zh)));
          const list = element("ul");
          for (const copy of item.comparisons) list.append(withCopy("li", copy));
          target.append(list);
        }
      }
    }
    section(pair("Uncertainty", "不確定性"), report.uncertainties);
    if (report.next_session_goal) {
      target.append(withCopy("h4", pair("Next session goal", "下次練習目標")),
        withCopy("p", report.next_session_goal, "ai-goal"));
    }
  }

  const errors = {
    not_configured: pair("Set OPENAI_API_KEY on the local server and restart the preview.", "請在本機伺服器設定 OPENAI_API_KEY，再重新啟動預覽。"),
    invalid_model_report: pair("The AI response could not be verified. The original report is available.", "AI 回覆未能通過驗證。仍可查看原始報告。"),
    invalid_session: pair("This session could not be submitted. The preview accepts up to 60 shots and four club groups.", "無法提交這組資料。預覽最多接受 60 球和四組球桿。"),
    session_too_large: pair("This session exceeds the preview’s upload limit.", "這組資料超出預覽的上傳上限。"),
  };
  const genericError = pair("The AI preview is unavailable. You can still use the original report.", "AI 預覽暫時無法使用。仍可查看原始報告。");
  let controls;
  let payload;
  let request;
  const translate = node => { if (window.LANG_GET?.() === "zh") window.__zhDeco(node); };

  function mount() {
    if (controls) return controls;
    const root = document.getElementById("p2");
    const hero = root.querySelector(".hero");
    const grid = element("div", "ai-preview-grid");
    const original = element("div", "ai-original-report");
    const side = element("aside", "ai-side card");
    const existing = [...root.children].filter(node => node !== hero);
    original.append(...existing);
    grid.append(original, side);
    root.append(grid);
    side.append(withCopy("h2", pair("AI Analysis Preview", "AI 分析預覽")),
      withCopy("p", pair("Choosing Send to OpenAI sends anonymized shot measurements, selected settings, and assessment results to an external API. Filenames, names, and raw CSVs are excluded.",
        "選擇傳送至 OpenAI 後，匿名化的擊球量測、所選設定和評估結果會傳到外部 API。傳送內容不含檔名、姓名或原始 CSV。"), "mut"),
      withCopy("p", pair("Shot numbers refer to this session after import and filtering.", "球號以匯入及篩選後的順序為準。"), "mut"));
    const source = element("select");
    source.id = "ai-source-mode";
    for (const [value, label] of [
      ["unknown", pair("Unknown", "未知")],
      ["trackman_indoor", pair("TrackMan indoors", "室內 TrackMan")],
      ["trackman_outdoor", pair("TrackMan outdoors", "室外 TrackMan")],
    ]) {
      const option = element("option");
      option.value = value;
      option.dataset.reportEn = label.en;
      option.dataset.reportZh = label.zh;
      option.textContent = label.en;
      source.append(option);
    }
    const sourceLabel = withCopy("label", pair("Measurement source", "量測來源"));
    sourceLabel.htmlFor = source.id;
    const button = withCopy("button", pair("Send to OpenAI and analyze", "傳送至 OpenAI 並分析"), "btn");
    button.type = "button";
    const status = element("p", "mut");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    const result = element("div", "ai-result");
    side.append(sourceLabel, source, button, status, result);
    const setStatus = copy => {
      status.replaceChildren(...(copy ? [bilingual(copy)] : []));
      translate(status);
    };
    button.addEventListener("click", async () => {
      if (!payload || request) return;
      const controller = new AbortController();
      request = controller;
      button.disabled = true;
      result.replaceChildren();
      setStatus(pair("Checking the AI interpretation…", "正在核對 AI 解讀…"));
      try {
        const response = await fetch("/api/ai-analysis", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payload, context: { ...payload.context, source_mode: source.value } }),
          signal: controller.signal,
        });
        const body = await response.json();
        if (request !== controller || controller.signal.aborted) return;
        if (!response.ok) {
          setStatus(errors[body.error] ?? genericError);
          return;
        }
        setStatus(null);
        renderReport(result, body);
        translate(result);
      } catch {
        if (!controller.signal.aborted) setStatus(genericError);
      } finally {
        if (request === controller) {
          request = null;
          button.disabled = false;
        }
      }
    });
    document.getElementById("again").addEventListener("click", () => request?.abort());
    controls = { source, button, result, setStatus };
    return controls;
  }

  const originalDraw = drawPhase3A;
  drawPhase3A = function (decision, duplicates) {
    originalDraw(decision, duplicates);
    try {
      const { source, button, result, setStatus } = mount();
      request?.abort();
      request = null;
      result.replaceChildren();
      setStatus(null);
      source.value = "unknown";
      button.disabled = false;
      payload = window.AIGolfPayload.makePayload({
        inputs: outcomeInputs(), decision, impact: phase3bEvidence(decision),
        hand, level, mode, shape, height: traj, sourceMode: "unknown", flags: readingFlags, category: cat,
        isWedge: club => radCat(club) === "wedge",
        benchmarks: {
          landing_fraction: ACCURACY_LIMITS.landingFraction, landing_pass: ACCURACY_LIMITS.passRate,
          carry_fraction: CONSISTENCY_RULES.carryFraction, goal_match: GOAL_MATCH_RATE,
          start: PATTERN_LIMITS.startDegrees, spin_axis: PATTERN_LIMITS.spinAxisDegrees,
        },
      });
    } catch {
      payload = null;
      controls?.setStatus(genericError);
    }
  };
})();
