# Golf Shot Analyzer 報告判定規則

## Phase 1 regression baseline

| Case | Expected result |
| --- | --- |
| Seven existing CSV fixtures | Preserve landing counts 8/11 (7-iron), 11/11 (9-iron), 6/10 and 4/10 (8-iron), 5/10 (Driver), 5/11 (unknown), and 7/10 (Hybrid). Preserve normal-mode priorities and existing missing-data, mirrored, reordered, and boundary behaviors. |
| Existing 9-iron goals | Draw remains a match. Straight remains a mismatch. Landing remains 11/11 for either goal. |
| Existing explicit Draw and mixed Driver cases | Preserve the Draw mismatch and the separate direction and distance findings where already covered. |
| Straight contradiction | Start +0.25° with spin axis +1.0° is Straight on the chart and matches a Straight goal. The prior goal mismatch is the regression. |
| Pattern, Goal Match, Accuracy | Shape uses launch direction and spin axis only. Start within ±0.5° and spin axis within ±1° is Straight, with inclusive edges. A near-line start may also curve into a Draw or Fade. Missing launch or spin leaves shape unknown. Landing uses the existing ±5% of carry corridor and does not determine shape. |
| Independent outcomes | An accurate draw may fail a Straight goal. A Draw that lands outside the corridor may still match a Draw goal. Tight misses, balanced spread, one extreme miss, and combined problems retain distinct counts and coverage. |

After normalizing handedness, a start beyond ±0.5° with neutral spin is a Push or Pull. With spin beyond ±1°, a start on the same side as the curve is a Slice or Hook. A start near the line or on the opposite side is a Fade or Draw. Landing position does not change these labels. A session needs at least three usable readings covering at least half its shots for either Goal Match or Accuracy. A match or pass requires at least 70% of the eligible shots for that assessment.

## Phase 2 consistency rules

The version 3 evaluator uses every valid reading for that club and metric. Flight height uses `TOTAL_RANGE` and passes when the highest peak minus the lowest is within the inclusive range limit. Other metrics use `MEAN_BAND` and pass when every reading is within the inclusive mean ± tolerance band. Each result identifies its method and verdict. If there are too few readings or the tolerance needs a missing reference value, the verdict is `INSUFFICIENT_DATA`.

| Metric | Tolerance and coverage |
| --- | --- |
| Carry | ±5% of mean carry. Four positive readings covering at least half the session. |
| Peak height | Five positive readings. Total range limits are 6 yards for Beginner through 10–19 handicap and unknown level, 4 yards for 0–9, and 3 yards for Tour. |
| Launch direction, club delivery, and swing geometry | Four valid readings. Existing handicap and club-category tolerances apply, including the configured limits for each strike axis and for swing radius. |
| Landing offset and ball speed | Four valid readings. The configured percentages use mean carry and mean ball speed, respectively. |

Unusual shots count toward consistency. A recorded club-speed reading flagged for review counts in the report’s consistency verdict. The existing diagnosis can set the speed aside for its comparisons. Strike distance requires both strike coordinates on a shot. Practice priority selection continues to apply the existing recurrence and relevance rules.

## Phase 3A outcome priorities (V1)

The live report evaluates **Landing Accuracy**, **Ball-Flight Consistency**, and **Goal Match** independently. Pattern describes the observed shape using the Phase 1 classifier. Landing and shape-goal results retain their Phase 1 gates. Height reference still comes from the existing club and Club Speed table. Phase 2 geometry and delivery consistency readings remain available as measurements.

### Findings and observations

A `PATTERN_PROBLEM` requires the same undesirable outcome on strictly more than 70% of eligible shots. Use `10 × matching shots > 7 × eligible shots` with the applicable assessment coverage. Count left and right landing misses separately. Count each off-goal shape separately. Height uses the selected goal and the applicable Club Speed reference. Formal short carry requires a justified carry target. The current setup collects shape and height goals and has no carry target input.

Every official Phase 2 `FAIL` yields a `CONSISTENCY_PROBLEM` for its metric. Flight Height uses Max − Min. The other configured metrics retain Mean ± Tolerance. All valid readings from accepted shots remain in those calculations. Diagnostic baselines and declared suspect readings affect only Phase 3 evidence eligibility. Phase 3 keeps observations separate, so `NEITHER` can coexist with an eligible improvement priority.

### V1 materiality and diagnostic baselines

These are product policy thresholds for distinguishing outcome deviations. They are separate from official Phase 1 and Phase 2 limits and apply across club and player levels. Thresholds are inclusive. Fractional magnitude uses the applicable shot or reference as shown.

| Outcome | Excess measured from | Meaningful | Severe |
| --- | --- | --- | --- |
| Carry | Justified target or the group's median carry | Greater of 5 yd or 5% of reference | Greater of 12 yd or 10% |
| Landing | The edge of the shot's ±5% carry corridor | Greater of 1 yd or 1% of carry | Greater of 5 yd or 5% |
| Start direction | The Phase 1 neutral ±0.5° boundary when Straight is selected | 1° | 3° |
| Curvature | The Phase 1 neutral ±1° spin axis boundary when Straight is selected, with independent same-shot lateral evidence | 3° | 8° |
| Height | The adverse edge of the selected flight band, or a diagnostic median if the same shot has a consequential short carry | Greater of 6 ft or 10% of reference | Greater of 12 ft or 20% |

For example, a 7 Iron at 80 mph has a 75–100 ft medium band. Its low-side severity limits are 7.5 and 15 ft below the 75 ft edge. A 67.5 ft shot is meaningful and a 60 ft shot is severe. A 74.9 ft shot falls outside the medium band but contributes no priority-eligible height evidence. Assessments and formal findings still use the full categorical goal results. Height priority recurrence counts the material shots, and the explicit-goal slot requires eligible evidence. The median of stable comparison shots has a separate role. A height observation without a goal can support the associated short-carry evidence.

For each club and outcome, start at the applicable target or all-eligible median. Separate meaningful misses and retain admissible baseline shots. Verify the subset with the applicable consistency or corridor rule. Recompute the median once and require identical baseline membership. Require at least the metric minimum and 70% of all shots in scope to call the baseline sufficient. One miss is isolated. Two through `floor(30% × scope size)` are intermittent. A stable subgroup with at least 60% of the scope can support a general consistency focus when it falls short of the 70% baseline. When material deviations occur without a stable subgroup, use broad inconsistency. Same-outcome Pattern recurrence is a separate determination.

### Repeatability

Require paired Start Direction and Spin Axis on at least seven shots and at least 70% of the club group. Reuse Phase 1 neutral and signed start/curve bins. Compare bins with at least two shots and 20% of eligible shots each. Within a bin, check deterministic tails of the same minimum size for angular magnitude differences, including boundary ties without assigning the same shot to both tails.

Require a median start-direction gap of at least 2° or a median spin-axis gap of at least 6°. Independently corroborate the separation with at least two same-shot lateral readings per group and a median signed lateral gap of at least 5% of median carry among corroborating shots. Use comparable sources within each comparison. A properly declared tracked Curve supplies direct displacement from the initial launch line. The alternate route proxy is `offline − carry × tan(start direction)` in yards, with Start Direction converted to radians and Carry and Offline from that shot. A modeled endpoint declared in the CSV does not corroborate the angular readings. The proxy estimates start-to-landing bend. There is no official Spin Axis consistency tolerance.

Optional CSV columns are `curve_yd`, `curve_yds`, `curve_ft`, or `curve_m`, or `curve` with `curve_unit` of `yd`, `ft`, or `m`. Signed numbers use physical right positive and left negative, with `L` and `R` suffixes also accepted. To use Curve as direct evidence, declare `curve_source=measured` or `tracked` and `curve_reference=initial_launch_line` or `launch_line`. These fields state the export's provenance. Conflicting Curve aliases are withheld from direct corroboration. An `offline_source` of modeled, estimated, derived, or calculated disqualifies it as proxy evidence. `suspect_fields` accepts a semicolon- or pipe-separated list of flagged ball-flight measurement columns. Legacy files can run without any of these columns. With sufficient angular readings and inadequate corroboration, report angular separation descriptively.

### Priority and report

Select up to two eligible observable outcomes. Accept measured meaningful or severe outcomes, eligible goal mismatches, and independently corroborated repeatability. Use the same signed shots to group linked Start Direction, Curvature, goal mismatch, and Landing evidence. Keep a separately supported flight-path problem visible when landing alone does not describe it. Keep unrelated carry and direction outcomes distinct. The ranking is consequence band, explicit goal relevance, recurrence fraction, then fixed outcome and club order. Use carry before landing for an otherwise tied display order. When the first two would exclude every eligible explicit goal, reserve the second slot for the highest-ranked eligible goal. Retain unselected observations and official results elsewhere in the report.

Generate both report languages from the same decision. Each selected card shows measured evidence. Phase 3B can append a Primary Impact Factor and relevant geometry to an existing card. It leaves the Phase 3A decision and priority order intact. The existing legacy report path remains a regression reference during the migration.

## Phase 3B impact and geometry evidence

Evaluate Centeredness of Contact, Face Angle, Club Path, Attack Angle, Dynamic Loft and Club Speed against the existing priority. Use same-club affected shots and the Phase 3A baseline when available. For a shape goal, use shots that met that same goal. For repeatability, compare the two corroborated flight routes as peers. For a formal Pattern, assess on-goal coverage separately for each factor and its required ball-flight measurements. If there are fewer than two disjoint usable pairs for that factor, Phase 3B can compare closer misses with worse misses when their target gaps separate beyond the existing meaningful-deviation scale. Label closer misses as such and never count those pairs toward a Primary Impact Factor. When no factor can be recommended, retain any relevant directional outcome goal using the established club- and speed-appropriate flight references. The straight-start goal can support a limited, target-guided face direction when the measured face, path, strike and start agree.

Report three levels. An **Observed Change** is a trustworthy paired difference with its actual values. A **Supported Association** requires a resolved delivery departure beyond the observed baseline and the existing coaching band, plus a compatible, resolved same-shot flight response. The band is a conservative evidence screen and leaves the official verdict intact. Several associations can coexist. Show one **Primary Impact Factor** only after two independent comparisons support it and the other delivery readings are covered and within their observed stable baseline. Competing factors or contradictory comparable shots can leave Primary **Not Determined**. Preserve the observations, associations and uncertainty explanation in that case.

Recommend up to two supported Impact Factors after Phase 3A chooses the outcomes. A matching formal Pattern finding and repeated comparisons can support a directional change toward on-goal measurements. A related formal Consistency finding and repeated comparisons can support reducing variation. Combining both requires independent variation within the affected pattern group. One credible comparison can justify provisional observation. When evidence falls short, keep the Phase 3A outcome as the next-session objective. Display Primary, uncertainty and Swing Geometry under Technical Analysis.

### Phase 3B.1 player presentation

Show **Your Ball Flight**, **What the Data Shows**, **What to Improve** and **Next Session Goal** for each selected priority. Present the ball-flight improvement first. The next-session goal reuses the applicable landing corridor, goal-match rate, consistency tolerance, or flight-repeatability reference. A carry card may include a separate height check when its short misses all have measured Apex and Club Speed and fall below the existing height reference. This check does not set a player height intention. Keep provisional factor tracking in Technical Analysis.

Distinguish measured observations, supported relationships and the Primary Impact Factor. Link the example for each supported relationship to the compared shots and the response measured on that pair. Describe factors moving together only where the same affected shot and reference shot support a common response. Identify separate evidence when the pairs or measured responses differ. This presentation does not change eligibility, evidence levels or which factors the engine selected.

Check baseline stability with the existing Phase 2 settings for that metric and use the observed range of eligible baseline values to compare controls. This does not update official Phase 2 calculations. Use the reported decimal precision to distinguish resolved changes and detect conflicting Face-to-Path readings. The proposed numerical comparison windows are for review and are inactive.

Preserve both strike axes. A single measured coordinate is an observation. Radial centeredness requires both coordinates. Distance associations can use ball-speed changes. The wood strike rules also evaluate local longitudinal and vertical flight responses and heel/toe gear effect. Landing evidence separates projected start, lateral bend and measured landing. Face-to-Path supplies a corroborating direction and cannot stand in for Spin Axis. A reconstructed bend remains an estimate. The engine does not calculate exact 3D Spin Loft from Dynamic Loft minus Attack Angle.

For a known non-wedge club, compare measured launch with the envelope supported by local Face Angle and Club Path. Allow overlap at reported measurement precision. Measurements outside that envelope remain observable and flag a conflict for directional attribution. A wood face-center value and off-center strike cannot establish the local face orientation without additional geometry.

Level A geometry requires at least two independent comparisons. Level B is a preliminary clue with linked measured delivery and ball flight. These clues can appear when Primary is unresolved. Withhold radius geometry when its comparison falls outside the available club reference or the measurement source is suspect. Keep independent Low Point evidence and official numerical checks when applicable. See [Phase 3B evidence and QA](qa/phase-3b-evidence.md) for source conventions, the corrected fixtures and the proposed matching windows.

## Historical practice rules before Phase 3A

| 項目 | 練習條件 |
| --- | --- |
| 慣用球路的方向 | 起飛、彎曲與落點一起判讀。每球目標區為自身 carry 左右各 5%。額外偏離至少 1 碼或 carry 的 1% 取較大值，才算明顯出界。若至少兩球且達有落點資料球數的 15% 明顯出界，整組進區低於 70% 時可列為方向重點。有至少五筆落點時，反覆往同側明顯出界也可觸發。判斷至少使用半數球的落點。 |
| 指定球形 | 選擇直球、Draw 或 Fade 後，至少三球且半數以上有同球的起飛方向與旋轉軸，才評估是否達成。符合球形的比例低於 70% 才形成球形重點。 |
| Carry 距離 | 至少四筆且至少半數球有 carry。在平均 carry 的 ±5% 內不足 70%，且至少兩球偏離中位數超過 5%，才進入練習清單。單次異常也計入整組穩定度。 |
| 彈道高度 | 練習清單沿用原有的高度跨度與重複性條件。穩定度取至少五筆有效最高點的最大值減最小值，範圍等於或小於程度上限即通過。高度目標另外依至少三筆可分類且至少一半球有資料，按 70% 達成率判斷。 |
| 擊球品質 | 至少五球及至少半數有擊球點資料。桿速接近平常、擊球點離中心至少 10 mm，而且球速、carry、擊球效率至少有兩項下降，需要有多球重複出現這樣的損失或多球偏離同一側的擊球區。 |

## 舊版原因分析

- **方向**比較明顯失誤與進區球。依同球的起飛角度、旋轉軸與落點，估計起飛與彎曲各自對偏離的影響。Face to path、桿面角和 D-plane 只在與這些球路結果相符時支持原因。左右兩側各有足夠例子時，可以解釋兩種偏差。接觸位置要有相近桿面與路徑、不同擊球點和旋轉軸的對照。讀值方向相反而且擊球點偏離參考區時，報告提示複核。
- **高度與距離**先找相近球速或桿速的可比較球，核對動態仰角、擊球點、入射角、最低點及對應的起飛、轉速或擊球效率。兩組獨立對照可以支持量測線索。可用對照少時，報告將可用的單組比較或多次超出球桿參考的最低點標為初步線索。低飛單球先檢查垂直擊球點，再檢查動態仰角與 Spin Loft。
- **資料品質**匯入時辨認欄名與單位、保留空白資料為缺值、核對可疑桿速，左手用相同規則判斷後以實際方向顯示。未確認桿種仍可判斷落點與 carry。球桿專屬的參考範圍需要已知桿種。

## 舊版練習清單

摘要、**What to work on**、原因區、下次練習都從最終清單產生。清單最多兩項，同一球桿的同一主要因素可連到多個結果，仍只占一項。每項原因卡可放多個有證據的因素。只有球路證據時，原因區會請使用者補充可比較的桿頭讀數。其他量測留在詳細區。

每項練習都給一個可執行的對照方法，並說明觀察到的數據。D-plane 傾角和實測旋轉軸同方向但大小不同時，Face to path 仍可作為方向線索，彎幅需要複核。Carry 優先把短球和距離窗口內的球配對，區分桿速、觸球效率、起飛角和轉速改變。讀值不足時，練習會說明下一組球要記錄什麼，以及如何對照。

## 發版檢查

`npm run check` 會先執行完整的報告驗收，再產生並驗證部署檔。驗收使用七份 CSV 和左右手鏡像、順序變更、缺值、重複列、邊界球、指定球形與量測矛盾等變體。第一階段另外交叉驗證桿種、程度、指定球形和慣用手，並測試落點、球形與目標達成彼此獨立的情況。舊版報告測試仍驗證原本的行為。第三階段 A 另外驗證診斷基準、嚴重程度邊界、球路重現性、優先排序和雙語報告。資料檔只供本機測試，部署檔只包含網站資產。
