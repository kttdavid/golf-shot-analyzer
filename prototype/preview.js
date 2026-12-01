/* Loaded only by the local opt-in server. The original report still renders first. */
(function () {
  const pair = (en, zh) => ({ en, zh });
  const gemini = document.currentScript?.dataset.provider === "gemini";
  const providerName = gemini ? "Google Gemini" : "OpenAI";
  const keyName = gemini ? "GEMINI_API_KEY" : "OPENAI_API_KEY";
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
    const block = (parent, item, className) => {
      parent.append(withCopy("p", item.copy, className));
      if (item.citations.length) {
        const list = element("ul", "ai-citations");
        for (const cite of item.citations) list.append(withCopy("li", cite));
        parent.append(list);
      }
    };
    const heading = label => {
      target.append(withCopy("h4", label));
    };
    heading(pair("Your Ball Flight", "你的球路"));
    block(target, report.main_problem);
    heading(pair("What the Data Shows", "數據顯示什麼"));
    for (const item of report.evidence) block(target, item);
    for (const item of report.physics_interpretation) {
      const label = item.level === "supported_association"
        ? pair("Evidence-supported association", "有證據支持的關聯")
        : pair("Plausible physical relationship", "可能的物理關聯");
      target.append(withCopy("b", label, "ai-evidence-label"));
      block(target, item);
    }
    if (report.uncertainties.length) {
      target.append(withCopy("b", pair("Uncertainty", "不確定性"), "ai-evidence-label"));
      for (const item of report.uncertainties) block(target, item);
    }
    heading(pair("What to Improve", "改善重點"));
    if (!report.improvement_focuses.length) {
      target.append(withCopy("p", pair("No improvement focus from this sample.", "這組球目前沒有需要優先改善的項目。")));
    }
    for (const item of report.improvement_focuses) block(target, item, "ai-focus");
    if (report.next_session_goal) {
      heading(pair("Next Session Goal", "下次練習目標"));
      block(target, report.next_session_goal, "ai-goal");
    }
  }

  const errors = {
    not_configured: pair(`Set ${keyName} on the local server and restart the preview.`, `請在本機伺服器設定 ${keyName}，再重新啟動預覽。`),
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
    original.append(withCopy("h2", pair("Rule-Based Report", "規則分析報告")), ...existing);
    grid.append(original, side);
    root.append(grid);
    side.append(withCopy("h2", pair("AI Analysis Preview", "AI 分析預覽")),
      withCopy("p", pair(`Sending for analysis shares anonymized shot measurements, selected settings, and assessment results with ${providerName}. Filenames, names, and raw CSVs are excluded.`,
        `傳送分析後，${providerName} 會收到匿名化的擊球量測、所選設定和評估結果。傳送內容不含檔名、姓名或原始 CSV。`), "mut"));
    if (gemini) side.append(withCopy("p", pair("Google may use free-tier requests to improve its products. Use a synthetic CSV for your first test.",
      "Google 可能會使用免費方案的請求內容來改善產品。首次測試請使用合成 CSV。"), "mut"));
    side.append(withCopy("p", pair("Shot numbers refer to this session after import and filtering.", "球號以匯入及篩選後的順序為準。"), "mut"));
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
    const button = withCopy("button", pair(`Send to ${providerName} and analyze`, `傳送至 ${providerName} 並分析`), "btn");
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
