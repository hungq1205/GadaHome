// Tailwind is only used by the hero (ported from a Tailwind page). Preflight is scoped in src/hero/hero-preflight.css.
module.exports = { content: ['./src/hero/**/*.{js,jsx}'], corePlugins: { preflight: false }, theme: { extend: {} }, plugins: [] };
