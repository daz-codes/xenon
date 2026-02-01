/**
 * Xenon - CSP-safe reactive library
 * A variant of Helium that works without unsafe-eval
 */

import { createHelium } from '@daz4126/helium';
import { parse, EvalAstFactory } from './jexpr.js';

const astFactory = new EvalAstFactory();

// Pre-process expressions to handle ++ and -- operators
// Transforms: count++ -> (count = count + 1) - 1  (returns old value)
// Transforms: ++count -> (count = count + 1)      (returns new value)
const preprocess = (expr) => expr
  .replace(/(\$?\w+(?:\.\w+|\[\w+\])*)(\+\+)/g, '($1 = $1 + 1) - 1')
  .replace(/(\$?\w+(?:\.\w+|\[\w+\])*)(\-\-)/g, '($1 = $1 - 1) + 1')
  .replace(/\+\+(\$?\w+(?:\.\w+|\[\w+\])*)/g, '($1 = $1 + 1)')
  .replace(/\-\-(\$?\w+(?:\.\w+|\[\w+\])*)/g, '($1 = $1 - 1)');

// Compile expression cache
const cache = new Map();

// jexpr-based expression engine (CSP-safe)
const jexprEngine = {
  compile(expr, withReturn = true) {
    const processed = preprocess(expr.trim());
    const cacheKey = `${withReturn}:${processed}`;
    if (cache.has(cacheKey)) return cache.get(cacheKey);

    try {
      const ast = parse(processed, astFactory);
      const compiled = {
        execute: (scope) => ast ? ast.evaluate(scope) : undefined,
        getIds: () => ast ? ast.getIds([]) : []
      };
      cache.set(cacheKey, compiled);
      return compiled;
    } catch (e) {
      console.error(`Failed to parse: "${expr}"`, e.message);
      const compiled = {
        execute: () => undefined,
        getIds: () => []
      };
      cache.set(cacheKey, compiled);
      return compiled;
    }
  },

  createScope(ctx) {
    const locals = {
      console,
      Math,
      $: ctx.$,
      $el: ctx.el,
      $event: ctx.event,
      $data: ctx.state,
      $html: ctx.html,
      $FormData: el => new FormData(el),
      $get: ctx.get,
      $post: ctx.post,
      $put: ctx.put,
      $patch: ctx.patch,
      $delete: ctx.del,
      ...ctx.refs
    };
    // Proxy to allow state access and assignment without $data prefix
    return new Proxy(locals, {
      get(t, p) {
        return p in t ? t[p] : ctx.state[p];
      },
      set(t, p, v) {
        if (p in t) t[p] = v;
        else ctx.state[p] = v;
        return true;
      }
    });
  }
};

// Create xenon with jexpr engine and xe-* prefixes
const { helium: xenon, heliumTeardown: xenonTeardown } = createHelium({
  engine: jexprEngine,
  prefix: 'xe',
  rootAttr: 'xenon'
});

// Evaluate helper for testing
const evaluate = (expr, scope) => {
  const compiled = jexprEngine.compile(expr);
  return compiled.execute(scope);
};

// Expose globally
if (typeof window !== 'undefined') {
  window.xenon = xenon;
  window.xenonTeardown = xenonTeardown;
}

// Auto-initialize
if (typeof document !== 'undefined') {
  document.addEventListener("DOMContentLoaded", () => xenon());
  // Turbo integration
  document.addEventListener("turbo:before-render", () => xenonTeardown());
  document.addEventListener("turbo:render", () => xenon());
}

export { xenon, xenonTeardown, evaluate, preprocess };
export default xenon;
