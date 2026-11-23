/**
 * CSS → Tailwind translator for the DropZone class migration.
 *
 * Only values that map **exactly** onto the default Tailwind v4 scale are
 * translated. Anything else (odd pixel values, custom colours, gradients) is
 * reported as `null` so the caller can refuse the conversion instead of
 * silently changing the rendered result.
 */

/** Tailwind default spacing scale == value in rem * 4. */
const SPACING = new Map([
  ['0', '0'],
  ['1px', 'px'],
  ['2px', '0.5'],
  ['4px', '1'],
  ['6px', '1.5'],
  ['8px', '2'],
  ['10px', '2.5'],
  ['12px', '3'],
  ['14px', '3.5'],
  ['16px', '4'],
  ['20px', '5'],
  ['24px', '6'],
  ['28px', '7'],
  ['32px', '8'],
  ['36px', '9'],
  ['40px', '10'],
  ['44px', '11'],
  ['48px', '12'],
  ['56px', '14'],
  ['64px', '16'],
  ['80px', '20'],
  ['96px', '24'],
]);

const FONT_SIZE = new Map([
  ['12px', 'xs'],
  ['14px', 'sm'],
  ['16px', 'base'],
  ['18px', 'lg'],
  ['20px', 'xl'],
  ['24px', '2xl'],
  ['30px', '3xl'],
  ['36px', '4xl'],
]);

const RADIUS = new Map([
  ['2px', 'sm'],
  ['4px', ''],
  ['6px', 'md'],
  ['8px', 'lg'],
  ['12px', 'xl'],
  ['16px', '2xl'],
  ['24px', '3xl'],
  ['9999px', 'full'],
  ['50%', 'full'],
]);

const DISPLAY = new Map([
  ['flex', 'flex'],
  ['grid', 'grid'],
  ['block', 'block'],
  ['inline', 'inline'],
  ['inline-flex', 'inline-flex'],
  ['inline-grid', 'inline-grid'],
  ['inline-block', 'inline-block'],
  ['none', 'hidden'],
  ['contents', 'contents'],
]);

const ALIGN = new Map([
  ['center', 'center'],
  ['flex-start', 'start'],
  ['start', 'start'],
  ['flex-end', 'end'],
  ['end', 'end'],
  ['baseline', 'baseline'],
  ['stretch', 'stretch'],
]);

const JUSTIFY = new Map([
  ['center', 'center'],
  ['flex-start', 'start'],
  ['start', 'start'],
  ['flex-end', 'end'],
  ['end', 'end'],
  ['space-between', 'between'],
  ['space-around', 'around'],
  ['space-evenly', 'evenly'],
]);

const FONT_WEIGHT = new Map([
  ['400', 'normal'],
  ['500', 'medium'],
  ['600', 'semibold'],
  ['700', 'bold'],
  ['800', 'extrabold'],
  ['900', 'black'],
]);

const TEXT_ALIGN = new Map([
  ['left', 'left'],
  ['center', 'center'],
  ['right', 'right'],
  ['start', 'start'],
  ['end', 'end'],
  ['justify', 'justify'],
]);

const POSITION = new Map([
  ['relative', 'relative'],
  ['absolute', 'absolute'],
  ['fixed', 'fixed'],
  ['sticky', 'sticky'],
  ['static', 'static'],
]);

const OVERFLOW = new Map([
  ['hidden', 'hidden'],
  ['auto', 'auto'],
  ['visible', 'visible'],
  ['scroll', 'scroll'],
  ['clip', 'clip'],
]);

const OBJECT_FIT = new Map([
  ['cover', 'cover'],
  ['contain', 'contain'],
  ['fill', 'fill'],
  ['none', 'none'],
  ['scale-down', 'scale-down'],
]);

const TRANSFORM_TEXT = new Map([
  ['uppercase', 'uppercase'],
  ['lowercase', 'lowercase'],
  ['capitalize', 'capitalize'],
  ['none', 'normal-case'],
]);

const WHITESPACE = new Map([
  ['nowrap', 'nowrap'],
  ['normal', 'normal'],
  ['pre', 'pre'],
]);

const CURSOR = new Map([
  ['pointer', 'pointer'],
  ['default', 'default'],
  ['not-allowed', 'not-allowed'],
  ['text', 'text'],
  ['grab', 'grab'],
  ['wait', 'wait'],
]);

const PREFIX = {
  gap: 'gap',
  'row-gap': 'gap-y',
  'column-gap': 'gap-x',
  'margin-top': 'mt',
  'margin-right': 'mr',
  'margin-bottom': 'mb',
  'margin-left': 'ml',
  'padding-top': 'pt',
  'padding-right': 'pr',
  'padding-bottom': 'pb',
  'padding-left': 'pl',
};

const spacing = (prefix, value) => {
  if (value === '0') return prefix + '-0';
  if (value === 'auto') return prefix + '-auto';
  const step = SPACING.get(value);
  return step === undefined ? null : `${prefix}-${step}`;
};

/**
 * Expand `padding`/`margin` shorthand into longhands before translating.
 *
 * Order matters: Tailwind emits `py-*` before `px-*`, so emitting them per
 * shorthand entry would let a `py` value overwrite an earlier `px` value for
 * the same side. Expanding to `-top/-right/-bottom/-left` removes the conflict
 * entirely, and 4-value shorthands are preserved exactly.
 */
function expandShorthand(property, value) {
  const parts = value.split(/\s+/);
  const [top, right = top, bottom = top, left = right] =
    parts.length === 1 ? [parts[0]]
      : parts.length === 2 ? [parts[0], parts[1]]
      : parts.length === 3 ? [parts[0], parts[1], parts[2], parts[1]]
      : [parts[0], parts[1], parts[2], parts[3]];
  return [
    [property + '-top', top],
    [property + '-right', right],
    [property + '-bottom', bottom],
    [property + '-left', left],
  ];
}

/**
 * Translate one declaration. Returns an array of utility classes, or `null`
 * when the declaration has no exact Tailwind equivalent.
 */
export function translate(property, value) {
  const prop = property.trim().toLowerCase();
  const val = value.trim().replace(/\s+/g, ' ');
  const fail = () => null;

  switch (prop) {
    case 'display': {
      const name = DISPLAY.get(val);
      return name ? [name] : fail();
    }
    case 'align-items': {
      const name = ALIGN.get(val);
      return name ? ['items-' + name] : fail();
    }
    case 'justify-content': {
      const name = JUSTIFY.get(val);
      return name ? ['justify-' + name] : fail();
    }
    case 'justify-items': {
      const name = ALIGN.get(val);
      return name ? ['justify-items-' + name] : fail();
    }
    case 'justify-self': {
      const name = ALIGN.get(val);
      return name ? ['justify-self-' + name] : fail();
    }
    case 'align-self': {
      const name = ALIGN.get(val);
      return name ? ['self-' + name] : fail();
    }
    case 'flex-direction': {
      if (val === 'column') return ['flex-col'];
      if (val === 'row') return ['flex-row'];
      if (val === 'column-reverse') return ['flex-col-reverse'];
      if (val === 'row-reverse') return ['flex-row-reverse'];
      return fail();
    }
    case 'flex-wrap': {
      if (val === 'wrap') return ['flex-wrap'];
      if (val === 'nowrap') return ['flex-nowrap'];
      if (val === 'wrap-reverse') return ['flex-wrap-reverse'];
      return fail();
    }
    case 'flex': {
      if (val === '1' || val === '1 1 0%') return ['flex-1'];
      if (val === 'auto' || val === '1 1 auto') return ['flex-auto'];
      if (val === 'initial' || val === '0 1 auto') return ['flex-initial'];
      if (val === 'none') return ['flex-none'];
      if (/^0 0 auto$/.test(val)) return ['flex-none'];
      return fail();
    }
    case 'flex-grow': {
      if (val === '1') return ['grow'];
      if (val === '0') return ['grow-0'];
      return fail();
    }
    case 'flex-shrink': {
      if (val === '1') return ['shrink'];
      if (val === '0') return ['shrink-0'];
      return fail();
    }
    case 'gap':
    case 'row-gap':
    case 'column-gap':
    case 'margin-top':
    case 'margin-right':
    case 'margin-bottom':
    case 'margin-left':
    case 'padding-top':
    case 'padding-right':
    case 'padding-bottom':
    case 'padding-left': {
      const cls = spacing(PREFIX[prop], val);
      return cls ? [cls] : fail();
    }
    case 'padding':
    case 'margin':
      // Shorthands are expanded to longhands by translateDeclarations first.
      return fail();
    case 'font-size': {
      const name = FONT_SIZE.get(val);
      return name ? ['text-' + name] : fail();
    }
    case 'font-weight': {
      const name = FONT_WEIGHT.get(val);
      return name ? ['font-' + name] : fail();
    }
    case 'text-align': {
      const name = TEXT_ALIGN.get(val);
      return name ? ['text-' + name] : fail();
    }
    case 'text-transform': {
      const name = TRANSFORM_TEXT.get(val);
      return name ? [name] : fail();
    }
    case 'white-space': {
      const name = WHITESPACE.get(val);
      return name ? ['whitespace-' + name] : fail();
    }
    case 'position': {
      const name = POSITION.get(val);
      return name ? [name] : fail();
    }
    case 'overflow': {
      const name = OVERFLOW.get(val);
      return name ? ['overflow-' + name] : fail();
    }
    case 'overflow-x': {
      const name = OVERFLOW.get(val);
      return name ? ['overflow-x-' + name] : fail();
    }
    case 'overflow-y': {
      const name = OVERFLOW.get(val);
      return name ? ['overflow-y-' + name] : fail();
    }
    case 'object-fit': {
      const name = OBJECT_FIT.get(val);
      return name ? ['object-' + name] : fail();
    }
    case 'cursor': {
      const name = CURSOR.get(val);
      return name ? ['cursor-' + name] : fail();
    }
    case 'border-radius': {
      const name = RADIUS.get(val);
      if (name === undefined) return fail();
      return [name === '' ? 'rounded' : 'rounded-' + name];
    }
    case 'width': {
      if (val === '100%') return ['w-full'];
      if (val === 'auto') return ['w-auto'];
      const cls = spacing('w', val);
      return cls ? [cls] : fail();
    }
    case 'height': {
      if (val === '100%') return ['h-full'];
      if (val === 'auto') return ['h-auto'];
      const cls = spacing('h', val);
      return cls ? [cls] : fail();
    }
    case 'min-width': {
      if (val === '0') return ['min-w-0'];
      if (val === '100%') return ['min-w-full'];
      return fail();
    }
    case 'min-height': {
      if (val === '0') return ['min-h-0'];
      if (val === '100%') return ['min-h-full'];
      return fail();
    }
    case 'max-width': {
      if (val === '100%') return ['max-w-full'];
      if (val === 'none') return ['max-w-none'];
      return fail();
    }
    case 'max-height': {
      if (val === '100%') return ['max-h-full'];
      if (val === 'none') return ['max-h-none'];
      return fail();
    }
    case 'z-index': {
      // Tailwind only ships 0/10/20/30/40/50 plus arbitrary values.
      const IN_SCALE = new Set(['0', '10', '20', '30', '40', '50', 'auto']);
      if (IN_SCALE.has(val)) return ['z-' + val];
      if (/^-?\d+$/.test(val)) return ['z-[' + val + ']'];
      return fail();
    }
    case 'opacity': {
      const numeric = Number(val);
      if (!Number.isFinite(numeric) || numeric < 0 || numeric > 1) return fail();
      return ['opacity-' + Math.round(numeric * 100)];
    }
    case 'letter-spacing': {
      if (val === '0') return ['tracking-normal'];
      const em = /^([\d.]+)em$/.exec(val);
      if (!em) return fail();
      const map = { '0.025': 'wide', '0.05': 'wider', '0.1': 'widest' };
      const name = map[em[1]];
      return name ? ['tracking-' + name] : fail();
    }
    case 'top':
    case 'right':
    case 'bottom':
    case 'left': {
      if (val === '0') return [prop + '-0'];
      if (val === 'auto') return [prop + '-auto'];
      const step = SPACING.get(val);
      if (step !== undefined) return [prop + '-' + step];
      if (/^-?[\d.]+(px|rem|em|%)/.test(val)) return [prop + '-[' + val + ']'];
      return fail();
    }
    case 'line-height': {
      const map = { '1': 'none', '1.25': 'tight', '1.375': 'snug', '1.5': 'normal', '1.625': 'relaxed', '2': 'loose' };
      const name = map[val];
      return name ? ['leading-' + name] : fail();
    }
    case 'border-style': {
      if (val === 'none') return ['border-0'];
      if (val === 'solid') return [];
      return fail();
    }
    case 'border-width': {
      return val === '1px' ? ['border'] : fail();
    }
    case 'box-sizing': {
      if (val === 'border-box') return ['box-border'];
      if (val === 'content-box') return ['box-content'];
      return fail();
    }
    case 'pointer-events': {
      if (val === 'none') return ['pointer-events-none'];
      if (val === 'auto') return ['pointer-events-auto'];
      return fail();
    }
    case 'text-decoration': {
      if (val === 'none') return ['no-underline'];
      if (val === 'underline') return ['underline'];
      return fail();
    }
    case 'font-style': {
      if (val === 'normal') return ['not-italic'];
      if (val === 'italic') return ['italic'];
      return fail();
    }
    case 'visibility': {
      if (val === 'hidden') return ['invisible'];
      if (val === 'visible') return ['visible'];
      return fail();
    }
    default:
      return fail();
  }
}

/** Translate a whole declaration block; `null` if any declaration fails. */
export function translateDeclarations(declarations) {
  const classes = [];
  for (const [property, value] of declarations) {
    const entries =
      property === 'padding' || property === 'margin'
        ? expandShorthand(property, value)
        : [[property, value]];
    for (const [prop, val] of entries) {
      const translated = translate(prop, val);
      if (translated === null) return null;
      classes.push(...translated);
    }
  }
  return [...new Set(classes)];
}
