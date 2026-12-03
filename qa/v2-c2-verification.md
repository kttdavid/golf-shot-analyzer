# V2-C.2 verification

The [approved specification](V2-C.2-UI-UX-Design-Specification.md) is the implementation and acceptance reference. The existing [V2-C.1 entry point](unified-analysis.md) remains the only analysis path. The report now projects verified strengths, chart and coverage facts, current/goal pairs, evidence comparisons and conditional geometry from the same session. It shows the canonical V2-B priorities throughout.

For genuine B48 boundary ties, V2-B exposes the existing factor analysis for each eligible option. The presentation holds the player's selection separately from the engine decision. Applying a choice cannot mutate the ranking or take a slot from an engine-selected priority. Incomparable outcomes still remain unresolved. The selected tie options persist while viewing the current report and reset on a new analysis.

## Automated checks

`npm run check` includes 79 physics tests, 33 V2-B tests, 14 unified report and integration tests, the existing diagnosis suite and 864 generated scenarios, the Worker build and artifact verification. The presentation tests exercise section order, disclosure defaults, supported strengths on difficult sessions, height labels independent of range, measurement ordering and status precedence, and B48 selection propagation.

Run the repeatable real-browser checks with `python scripts/visual-qa-v2c2.py --output /path/to/screenshots` using Python Playwright and Chromium. The harness serves the checked-out static assets through Playwright's request interception and rejects external requests. It uses synthetic CSVs through the normal file input and Analyze button. Desktop and mobile viewport checks include English and Traditional Chinese, full and partial readings, pattern and consistency priorities, isolated and possible factors, equal standing and tied choices. The tie cases supply existing V2-B comparison facts as test inputs to exercise the B48 contract. Ordinary CSV analysis does not receive those injected facts.

## Representative captures

- [Desktop English](screenshots/v2-c2/desktop-en.webp)
- [Mobile Traditional Chinese](screenshots/v2-c2/mobile-zh.webp)

The full-page captures open the measurement, confidence and glossary disclosures so their content can be reviewed. The tests independently assert the default collapsed state and check keyboard activation and dismissal.

## Scientific and presentation limits

- An adequately covered sample with one observed height class can show Low, Mid or High even when its official total-range consistency fails. There is no approved rule for combining adjacent classes or distinguishing a mixed but representative distribution from extreme variability. Mixed classes therefore leave the representative label unestablished while the peak readings and official range remain visible.
- Shape, route and height findings may remain unresolved under the existing quantitative policies. They stay in the report and confidence details. The UI adds no new eligibility, dominance or causal rules.
- Conditional model ranges and inverse solutions remain separate from reported measurements. Unsupported alternatives remain available as evidence to investigate. The report supplies direction only where the existing evidence supports it.
- The dispersion chart keeps the original circle coordinates. Overlapping shots remain individually focusable with the keyboard.
- Synthetic browser fixtures verify presentation and integration. Real TrackMan validation belongs to V2-C.3.
