/**
 * Shared Tailwind class contracts for editable UI controls.
 *
 * Keeping literal utility classes in app/ allows Tailwind's source scanner to
 * discover them. Do not construct class names dynamically from partial strings.
 *
 * Spacing and sizing remain owned by individual components. Legacy focus
 * tracing and accessibility rules stay in focus-fields.css / ux-polish.css.
 */
export const uiFieldFrame =
  'w-full rounded-[var(--dz-radius)] border border-border bg-surface text-foreground';

export const uiFieldPlaceholder = 'placeholder:text-muted/75';

export const uiFieldTransition =
  'transition-[border-color,box-shadow,background-color] duration-200';

export const uiFieldInteraction =
  'outline-none disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none';

export const uiFieldError = 'border-red-400';
