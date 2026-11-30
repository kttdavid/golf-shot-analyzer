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

## Phase 3 design contract

Phase 3 consumes the Phase 1 Ball Flight Pattern, Goal Match and Accuracy results, applicable Performance reference comparisons, and the Phase 2 Consistency results. Accuracy and Performance are evidence dimensions. The finding type has exactly two values, `PATTERN_PROBLEM` and `CONSISTENCY_PROBLEM`. A Phase 1 assessment can flag a goal mismatch or an accuracy failure even when the evidence falls short of the Phase 3 recurrence rule.

The planned flow is **assessments → findings → priority selection → report and coaching**. Replace eligibility checks embedded in `rowPriority` and `outcomePriorities` with a classifier that accepts structured assessment data and returns findings and the session classification. The priority selector consumes the findings. The practice-plan renderer uses the selected priorities and their evidence for player-facing explanations.

### Classify findings

Evaluate comparable shots within the same club and intended outcome or reference. For a `PATTERN_PROBLEM`, count valid, eligible shots with the **same undesirable outcome**. Apply the relevant assessment’s data coverage requirements, then require strictly more than 70% of eligible shots to show that outcome. Use `10 × matchingShots > 7 × eligibleShots` so exactly 7 of 10 fails the gate and 8 of 10 passes. The denominator includes every valid shot assessed against that reference, including shots that achieved the intended result. Record valid and total counts so missing readings are visible.

| Observable outcome | Evidence and reference |
| --- | --- |
| Same-side target misses | Count left and right misses independently using Phase 1 landing Accuracy and the applicable target corridor. |
| Undesirable ball-flight shape | Compare each Phase 1 shot shape with the intended shape or an applicable shape reference. Count each recurring unwanted shape individually, so a mix of hooks and slices cannot qualify as one pattern. |
| Launch or flight repeatedly too low or too high | Use a reference appropriate to the measured quantity and shot intent. Count low and high outcomes independently. |
| Carry repeatedly too short | Use an explicit intended carry or a justified personal or club-specific carry target. Carry variation about the session mean supplies consistency evidence. |

For each Phase 2 consistency verdict of `FAIL`, emit a `CONSISTENCY_PROBLEM` for that metric and scope. Use its existing inclusive benchmark, including Max − Min for Flight Height and Mean ± Tolerance for other metrics, with all valid readings. `PASS` and `INSUFFICIENT_DATA` do not generate a finding for that assessment. Pattern recurrence applies only to Pattern Problems.

Each finding records its type, club and intent/reference scope, observable outcome or metric, benchmark, and supporting measurements. Pattern evidence includes the repeated outcome, counts, and supporting shot IDs. Consistency evidence includes the Phase 2 method, observed spread, and tolerance. Derive the session classification from the presence of confirmed findings across scopes. The four results are `PATTERN_PROBLEM`, `CONSISTENCY_PROBLEM`, `BOTH`, and `NEITHER`. Keep assessment coverage alongside the classification so `NEITHER` can also describe a session with insufficient evidence.

### Select priorities

Use confirmed Pattern and Consistency findings as the candidate pool. Rank actionable improvement focuses by relevance to the intended outcome, measured severity, recurrence, and evidence quality. Use a stable tie-breaker and select zero to two priorities. Club-delivery and contact measurements can support the explanation for an observable problem. Each priority must trace to one or more confirmed findings.

Group findings by the same underlying observable improvement focus before taking the top two. For example, consistently low flight and excessive flight-height variation can support one height priority for the same club and goal. Shape and landing findings can share a priority when the shot-level evidence supports one improvement focus. A shared measurement or overlap in shot IDs alone is insufficient to merge distinct problems, such as short carry and same-side misses. Keep the underlying findings available in the report even when a single priority covers them.

### Acceptance cases for implementation

| Case | Expected result |
| --- | --- |
| Exactly 7 of 10, then 8 of 10, show the same referenced miss | The first misses the Pattern gate. The second passes it. |
| Eight of 10 miss, four left and four right | No same-side Pattern Problem. Any Consistency Problem comes from the Phase 2 verdict. |
| A tight cluster stays short of a justified carry target | Pattern Problem with passing carry consistency. The same readings without an applicable carry reference supply only descriptive or consistency evidence. |
| One valid unusual shot makes Flight Height or another metric fail | Consistency Problem with the shot included. A consistency failure alone need not earn a priority. |
| Referenced directional misses recur and flight height exceeds its range limit | Session classification is `BOTH`, with separate findings for direction and height. |
| Assessable shots meet their references and pass consistency | Session classification is `NEITHER`, with zero practice priorities. |
| An assessment has insufficient eligible readings | Record the coverage gap and emit no finding for that assessment. |
| Two findings support one observable focus, with another independent problem present | Retain all findings and return at most two distinct priorities. |

Keep the existing Phase 1 and Phase 2 assessment regressions. During Phase 3 implementation, verify any changed practice priorities against the new findings and recurrence gate.

## Existing practice rules before Phase 3

| 項目 | 練習條件 |
| --- | --- |
| 慣用球路的方向 | 起飛、彎曲與落點一起判讀。每球目標區為自身 carry 左右各 5%。額外偏離至少 1 碼或 carry 的 1% 取較大值，才算明顯出界。若至少兩球且達有落點資料球數的 15% 明顯出界，整組進區低於 70% 時可列為方向重點。有至少五筆落點時，反覆往同側明顯出界也可觸發。判斷至少使用半數球的落點。 |
| 指定球形 | 選擇直球、Draw 或 Fade 後，至少三球且半數以上有同球的起飛方向與旋轉軸，才評估是否達成。符合球形的比例低於 70% 才形成球形重點。 |
| Carry 距離 | 至少四筆且至少半數球有 carry。在平均 carry 的 ±5% 內不足 70%，且至少兩球偏離中位數超過 5%，才進入練習清單。單次異常也計入整組穩定度。 |
| 彈道高度 | 練習清單沿用原有的高度跨度與重複性條件。穩定度取至少五筆有效最高點的最大值減最小值，範圍等於或小於程度上限即通過。高度目標另外依至少三筆可分類且至少一半球有資料，按 70% 達成率判斷。 |
| 擊球品質 | 至少五球及至少半數有擊球點資料。桿速接近平常、擊球點離中心至少 10 mm，而且球速、carry、擊球效率至少有兩項下降，需要有多球重複出現這樣的損失或多球偏離同一側的擊球區。 |

## 再比較可能原因

- **方向**比較明顯失誤與進區球。依同球的起飛角度、旋轉軸與落點，估計起飛與彎曲各自對偏離的影響。Face to path、桿面角和 D-plane 只在與這些球路結果相符時支持原因。左右兩側各有足夠例子時，可以解釋兩種偏差。接觸位置要有相近桿面與路徑、不同擊球點和旋轉軸的對照。讀值方向相反而且擊球點偏離參考區時，報告提示複核。
- **高度與距離**先找相近球速或桿速的可比較球，核對動態仰角、擊球點、入射角、最低點及對應的起飛、轉速或擊球效率。兩組獨立對照可以支持量測線索。可用對照少時，報告將可用的單組比較或多次超出球桿參考的最低點標為初步線索。低飛單球先檢查垂直擊球點，再檢查動態仰角與 Spin Loft。
- **資料品質**匯入時辨認欄名與單位、保留空白資料為缺值、核對可疑桿速，左手用相同規則判斷後以實際方向顯示。未確認桿種仍可判斷落點與 carry。球桿專屬的參考範圍需要已知桿種。

## 一份練習清單

摘要、**What to work on**、原因區、下次練習都從最終清單產生。清單最多兩項，同一球桿的同一主要因素可連到多個結果，仍只占一項。每項原因卡可放多個有證據的因素。只有球路證據時，原因區會請使用者補充可比較的桿頭讀數。其他量測留在詳細區。

每項練習都給一個可執行的對照方法，並說明觀察到的數據。D-plane 傾角和實測旋轉軸同方向但大小不同時，Face to path 仍可作為方向線索，彎幅需要複核。Carry 優先把短球和距離窗口內的球配對，區分桿速、觸球效率、起飛角和轉速改變。讀值不足時，練習會說明下一組球要記錄什麼，以及如何對照。

## 發版檢查

`npm run check` 會先執行完整的報告驗收，再產生並驗證部署檔。驗收使用七份 CSV 和左右手鏡像、順序變更、缺值、重複列、邊界球、指定球形與量測矛盾等變體。第一階段另外交叉驗證桿種、程度、指定球形和慣用手，並測試落點、球形與目標達成彼此獨立的情況。每份 CSV 報告都驗證練習區、原因區及下次練習的項目和順序。資料檔只供本機測試，部署檔只包含網站資產。
