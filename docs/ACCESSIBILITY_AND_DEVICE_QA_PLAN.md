# FireBuddy accessibility and supported-device QA plan

**Status:** test plan; no human accessibility certification or real-device sign-off is implied.

## Scope

Review the public information portal, staff sign-in and read-only dashboard projections. Any future operational panel remains disabled until its own authorization and safety gates pass.

## Keyboard and assistive technology

- Every interactive control is reachable by keyboard in logical order.
- Focus is visible and is not trapped outside modal/dialog boundaries.
- Headings, landmarks, fieldsets, legends and labels expose meaningful semantics.
- Radio groups, checkboxes, pagination and status changes announce their purpose and state.
- Error, loading, empty, stale and unavailable states use appropriate live-region semantics.
- Color is not the sole carrier of severity, status or authorization state.
- Zoom/text scaling to 200% does not hide actions or force horizontal page scrolling.
- Reduced-motion preferences are respected.
- Screen-reader review covers NVDA + Firefox/Chrome and VoiceOver + Safari on supported Apple hardware where available.

## Visual and responsive checks

- Narrow phone: 320–360 CSS px.
- Typical phone: 375–430 CSS px.
- Tablet: 768–1024 CSS px.
- Desktop: 1280 CSS px and wider.
- Portrait and landscape orientation.
- Long translated labels, large text, high-contrast mode and browser zoom.
- Touch targets, spacing, sticky headers, scroll regions and keyboard overlays.

## Browser matrix

- Chromium desktop and mobile viewport.
- Firefox desktop.
- WebKit/Safari desktop and mobile viewport.
- Real Android and iOS devices for critical navigation, form and map interactions.

Viewport emulation is not a substitute for real-device testing.

## Acceptance evidence

For each browser/device, record:
- OS/browser/device model and version.
- Viewport, zoom and text-scale settings.
- Test operator and date.
- Keyboard-only results.
- Screen-reader results.
- Contrast and reflow issues.
- Screenshots or short recordings without personal or operational data.
- Defects, severity, owner and retest evidence.

## Safety-specific checks

- Unauthorized staff see no cached operational records.
- A failed backend never falls back to synthetic records while showing an authorized/live label.
- The citizen portal clearly states it is information-only and not an emergency reporting service.
- Consent preview controls explicitly say selections are local-only and not recorded.
- No disabled SOS, dispatch, responder notification or caller tracking action becomes keyboard-accessible through hidden or stale UI.

## Release boundary

A completed plan is not a completed accessibility review. Independent assistive-technology and real-device results must be recorded before a release decision.
