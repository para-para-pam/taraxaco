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
- File import must remain usable with keyboard and assistive technology (picker path required even when drag-and-drop is available).

## Accessibility

- Preserve keyboard behavior and visible focus indicators.
- Use semantic HTML.
- Provide accessible labels for controls.
- Maintain sufficient color contrast.
- Support reduced-motion preferences.
- Ensure responsive behavior across screen sizes.

## Visual design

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
