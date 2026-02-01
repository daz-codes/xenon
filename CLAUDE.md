# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Xenon is a CSP-safe variant of Helium that works without `unsafe-eval`. It uses jexpr for expression parsing instead of `new Function()`, making it suitable for environments with strict Content Security Policies.

## Commands

```bash
npm test          # Run tests in watch mode (Vitest)
npm run test:ui   # Run tests with interactive UI dashboard
npm run test:run  # Run tests once (CI mode)
```

## Architecture

### Core Concepts

- **CSP-safe**: Uses jexpr expression parser instead of `new Function()`
- **Helium-based**: Built on top of Helium using `createHelium()` factory
- **Attribute prefix**: Uses `@xenon`, `data-xenon`, and `data-xe-*` attributes

### How It Works

Xenon is a thin wrapper (~100 lines) around Helium that provides:

1. **jexpr expression engine**: Parses and evaluates expressions without `eval()`
2. **Preprocessor**: Transforms `++`/`--` operators that jexpr doesn't support
3. **Custom scope**: Proxy-based scope for transparent state access

### File Structure

- `xenon.js` - Main library (thin wrapper around Helium)
- `jexpr.js` - Expression parser/evaluator (vendored, BSD-3-Clause)
- `xenon.test.js` - Xenon-specific tests
- `jexpr.test.js` - Expression parser tests

### Dependencies

- `helium` - The core reactive library that Xenon extends

## Key Differences from Helium

| Aspect | Helium | Xenon |
|--------|--------|-------|
| Expression eval | `new Function()` | jexpr parser |
| CSP requirement | `unsafe-eval` | None |
| Root attribute | `@helium` / `data-helium` | `@xenon` / `data-xenon` |
| Attribute prefix | `data-he-*` | `data-xe-*` |

## Local Development with Helium

To develop xenon alongside a local copy of helium:

```bash
# In the helium directory
cd ../helium
npm link

# In the xenon directory
cd ../xenon
npm link helium
```

This links your local helium so changes are reflected immediately.

## Testing Patterns

```javascript
describe('Feature', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    container.setAttribute('data-xenon', '');
    document.body.appendChild(container);
  });

  afterEach(() => {
    xenonTeardown();
    document.body.innerHTML = '';
  });

  it('should work', async () => {
    container.innerHTML = '<div @text="count"></div>';
    await xenon({ count: 5 });
    expect(container.querySelector('div').textContent).toBe('5');
  });
});
```

## jexpr Limitations

The jexpr parser doesn't support:
- `++`/`--` operators (preprocessed automatically)
- Optional chaining `?.`
- Template literals
- Some complex JavaScript expressions

For these cases, use explicit syntax:
- `count++` → automatically transformed to `(count = count + 1) - 1`
- `obj?.prop` → use `obj && obj.prop` or ternary
