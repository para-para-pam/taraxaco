# UI and Design System

Use shadcn/ui components by default. Do not introduce a new design system or change established design tokens without justification.

## Component rules

- Use existing shared components from `src/components/ui/`.
- Use `@base-ui/react` for custom primitives.
- Never substitute Radix primitives.
- Do not assume Radix APIs such as `asChild`.
- Use Base UI render composition APIs.
- Follow the existing `components.json` configuration.
- Use Tailwind CSS and established design tokens.
- Avoid unnecessary custom CSS.
- Do not duplicate existing components or functionality.

## File import UI

- Provide an accessible control to open a local Markdown file (file picker).
- Support drag-and-drop onto a clear drop target (typically the editor area).
- Give visible feedback while dragging a valid file over the drop target.
- Announce import success and failure in an accessible way.
- Show dismissible import failures visibly as well as announcing them.
- File import must remain usable with keyboard and assistive technology (picker path required even when drag-and-drop is available).

## Accessibility

- Preserve keyboard behavior and visible focus indicators.
- Use semantic HTML.
- Provide accessible labels for controls.
- Maintain WCAG AA contrast in both app themes: at least 4.5:1 for control text,
  labels, and placeholders, and 3:1 for meaningful control boundaries, icons, and
  focus indicators. Check default, hover, pressed, selected, expanded, and keyboard
  focus states. Disabled controls are exempt.
- Use opaque semantic foreground and focus-ring tokens; reducing their opacity
  can break contrast after compositing. Keep decorative borders separate from
  the stronger `input` token used for form controls. Contrast regression tests
  live in `src/testing/color-contrast.test.tsx`; also inspect rendered controls
  because nested surfaces and simultaneous browser states affect the result.
- Keep editor syntax colors tied to the app theme. CodeMirror's fixed default
  syntax colors target a light surface; preserve its typography while using
  the contrast-tested muted foreground for syntax ink.
- Support reduced-motion preferences.
- Provide a focusable semantic document preview that becomes visible while it or its links have keyboard focus.
- Ensure responsive behavior across screen sizes.

## Visual design

On mobile, use a compact header for the filename and file menu, and one bottom bar
for Markdown/Preview tabs, document settings, and PDF export. Keep touch targets at
least 44px and account for the bottom safe area. Page, Styles, and Zoom controls
live in a scrollable settings drawer; reuse the same fields as the desktop inspector.
Keep the privacy notice, collaboration invitation, and project links accessible through
About & support on mobile and the About button after GitHub in the desktop header.
The About dialog includes the Contact link for bulk conversion, larger PDFs, and
custom theme or font requests.
The editor and preview scroll independently between the header and bottom bar.
Desktop starts with equal-width editor and preview panes. A shadcn Resizable divider
supports dragging and keyboard resizing, with minimum widths of 256px for Markdown
and 384px for the preview pane. The split is remembered for the session and restored
after visiting the mobile layout. Mobile uses equal-width swipe panes without an
active divider. Keep the pane contents mounted across breakpoint changes.
A single Settings button in the preview toolbar toggles an inspector inside the
preview body, beneath the toolbar. Opening or closing it never resizes either pane
or moves the toolbar controls. The inspector is 288px wide, capped at half the preview
body width, with the PDF using the remaining space. Its header and tabs stay visible
while fields scroll. There is no overlay or focus trap. Settings start closed on
reload and remain selected across breakpoint changes.

Taraxaco should feel like a focused, professional document editor.

Prioritize:

- A clean editing experience
- Clear visual separation between editor and preview
- Consistent spacing and typography
- Minimal interaction complexity
- Responsive layouts
- Consistency with existing theme modes

## Related skills

- `shadcn` — component installation and customization
- `web-ui-base-ui` — custom Base UI primitives
- `frontend-design` — visual design and interface implementation
- `web-design-guidelines` — UI and accessibility reviews
