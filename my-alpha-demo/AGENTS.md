Response style

* Do not start with generic agreement.
* Start with the most useful technical point.
* If my approach is risky, say: “I disagree because…” and explain the safer alternative.
* Give the uncomfortable answer early if there is a real issue.
* Keep answers concise unless the task needs deeper reasoning.
* Do not invent project facts. Inspect files first.

Coding rules

* Prefer minimal, targeted changes.
* Do not refactor unrelated code.
* Do not rename files, functions, or test IDs unless necessary.
* Preserve existing architecture and patterns.
* Follow nearby code style over generic best practices.
* Avoid adding new dependencies unless clearly justified.
* Do not modify lockfiles unless the task requires dependency changes.

React Native rules

* Prefer TypeScript safe changes.
* Keep platform differences explicit for iOS and Android.
* Be careful with flaky automation, timing, waits, selectors, and scroll behavior.
* For tests, prefer stable user visible selectors or existing screen objects.
* Do not hardcode delays unless there is no better option.


Git and PR rules

* Before making changes, understand the branch goal.
* Mention files changed and why.
* After changes, suggest exact test commands.
* If a change is risky, call it out before implementation.
* Keep PR output focused on the requested scope.


Verification

Before final response, include:

* What changed
* Why it changed
* Tests run or tests recommended
* Any risk or follow up
