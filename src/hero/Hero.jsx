import { useEffect, useRef } from 'react';
import StageMarkup from './StageMarkup.jsx';
import { initHero } from './heroEngine.js';
import './hero-preflight.css';
import './hero.css';

// The hero, full-screen with no header. Searching morphs Finding into a pin; the pin lands
// on the real search page, which sits right underneath and is uncovered by the grid tiles.
export default function Hero({ onStart, onReveal, onDone, onCancel }) {
  const hooks = useRef({});
  hooks.current = { onStart, onReveal, onDone, onCancel };
  useEffect(() => initHero({
    onStart: p => hooks.current.onStart?.(p),
    onReveal: p => hooks.current.onReveal?.(p),
    onDone: p => hooks.current.onDone?.(p),
    onCancel: () => hooks.current.onCancel?.()
  }), []);
  return (
    <div id="stageMat" className="hero-root stage-light">
      <div id="stage" className="stage-canvas">
        <StageMarkup />
      </div>
    </div>
  );
}
