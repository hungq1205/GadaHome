// Hero stage markup (ported from finding-house-hero.html). The hero engine drives it imperatively.
export default function StageMarkup() {
  return (
    <>

        
        <div className="ambient-orb orb-1" style={{'width': '440px', 'height': '440px', 'left': '46%', 'top': '44%', 'background': 'var(--s-aura-1)'}}></div>
        <div className="ambient-orb orb-2" style={{'width': '360px', 'height': '360px', 'left': '58%', 'top': '62%', 'background': 'var(--s-aura-2)'}}></div>
        <div className="focus-spotlight"></div>

        
        <div id="cardsLayer" className="absolute inset-0 z-10 overflow-hidden"></div>

        
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center px-4 pointer-events-none">
          <div className="hero-center-stack w-full max-w-[530px] pointer-events-auto">

            
            <div className="brand-lockup flex items-center justify-center gap-3.5 mb-6">
              <div id="brandIconWrap" className="brand-icon-wrap emblem-pop w-11 h-11 rounded-2xl flex items-center justify-center shadow-md shrink-0 cursor-pointer" style={{'background': 'var(--s-accent-grad)'}} title="HomeSense">
                <svg className="emblem-svg w-5 h-5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 10.5L12 3l9 7.5" />
                  <path d="M5.5 9.5V20h13V9.5" />
                  <path d="M12 11.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z" fill="currentColor" stroke="none" />
                </svg>
              </div>
              <div id="brandTextGroup" className="brand-text-group text-left">
                <h1 id="brandTitle" className="text-2xl sm:text-[28px] font-semibold tracking-tight leading-none" style={{'color': 'var(--s-ink)'}}></h1>
                <p id="brandTagline" className="text-xs sm:text-[13px] font-medium mt-1 tracking-wide" style={{'color': 'var(--s-muted)'}}></p>
              </div>
            </div>

            
            <div className="composer-entrance">
              <div id="composerBar" className="composer-bar">
                
                <div className="finding-fx-layer" aria-hidden="true">
                  <svg className="sparkle-star w-3.5 h-3.5" style={{'--sx': '-96px', '--sy': '-32px', '--dur': '2.1s', '--del': '0ms'}} viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" /></svg>
                  <svg className="sparkle-star w-3 h-3" style={{'--sx': '98px', '--sy': '-28px', '--dur': '2.4s', '--del': '350ms', 'color': 'var(--s-sparkle-2)'}} viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" /></svg>
                  <svg className="sparkle-star w-3.5 h-3.5" style={{'--sx': '88px', '--sy': '34px', '--dur': '2.0s', '--del': '620ms'}} viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" /></svg>
                  <svg className="sparkle-star w-3 h-3" style={{'--sx': '-86px', '--sy': '32px', '--dur': '2.5s', '--del': '900ms', 'color': 'var(--s-sparkle-2)'}} viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" /></svg>
                  <svg className="sparkle-star w-2.5 h-2.5" style={{'--sx': '14px', '--sy': '46px', '--dur': '1.9s', '--del': '200ms'}} viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" /></svg>
                  <svg className="sparkle-star w-2.5 h-2.5" style={{'--sx': '-24px', '--sy': '-44px', '--dur': '2.2s', '--del': '500ms', 'color': 'var(--s-sparkle-2)'}} viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" /></svg>
                  <svg className="sparkle-star w-3 h-3" style={{'--sx': '114px', '--sy': '4px', '--dur': '2.3s', '--del': '740ms'}} viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" /></svg>
                  <svg className="sparkle-star w-3 h-3" style={{'--sx': '-112px', '--sy': '6px', '--dur': '2.6s', '--del': '420ms', 'color': 'var(--s-sparkle-2)'}} viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" /></svg>
                </div>

                
                <div id="textboxPart" className="textbox-part">
                  <div id="composerHalo" className="composer-halo">
                    <div id="composerInner" className="composer-inner">
                      <div className="input-slot">
                        <div id="placeholderLayer" className="placeholder-layer" aria-hidden="true"></div>
                        <div id="typedMirror" className="typed-mirror" aria-hidden="true"></div>
                        <textarea id="promptInput" rows={2} spellCheck={false} />
                      </div>
                      <div id="keystrokeBar" className="keystroke-bar"></div>
                    </div>
                  </div>
                </div>

                
                <button id="btnFind" type="button" className="find-morph-surface" aria-label="Search">
                  <span id="findInner" className="find-inner-fill">
                    <span className="find-sheen" aria-hidden="true"></span>
                    <svg className="find-icon-svg w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="11" cy="11" r="7" />
                      <path d="M21 21l-4.35-4.35" />
                    </svg>
                    <span id="findingTextGroup" className="finding-text-group">
                      <span><span className="f-ch" style={{'--i': '0'}}>F</span><span className="f-ch" style={{'--i': '1'}}>i</span><span className="f-ch" style={{'--i': '2'}}>n</span><span className="f-ch" style={{'--i': '3'}}>d</span><span className="f-ch" style={{'--i': '4'}}>i</span><span className="f-ch" style={{'--i': '5'}}>n</span><span className="f-ch" style={{'--i': '6'}}>g</span></span>
                      <span className="finding-dots" aria-hidden="true"><span></span><span></span><span></span></span>
                    </span>
                  </span>
                </button>
              </div>
            </div>

            
            <div id="tagsWrap" className="tags-wrap flex flex-wrap items-center justify-center gap-2 mt-4"></div>

          </div>
        </div>

        
        <div id="mapLayer" className="map-layer">
          <div id="leafletMap"></div>
        </div>
        <svg id="mapCurtain" className="map-curtain" width="100%" height="100%"></svg>

        
        <div id="morphActor" className="morph-actor" aria-hidden="true"></div>
        <div id="fxLayer" className="fx-layer" aria-hidden="true"></div>

        
        <div id="pinOverlay" className="pin-overlay" aria-hidden="true">
          <div className="hs-pin">
            <div className="hs-pin-shadow"></div>
            <div className="hs-pin-head"></div>
            <div className="hs-pin-icon">
              <div className="roulette-window">
                <div id="rouletteReel" className="roulette-reel">
                  
                  <div className="roulette-cell"><svg className="w-[19px] h-[19px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10.5L12 3l9 7.5" /><path d="M5.5 9.5V20h13V9.5" /></svg></div>
                  
                  <div className="roulette-cell"><svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M9 8h1M14 8h1M9 12h1M14 12h1M9 16h6" /></svg></div>
                  
                  <div className="roulette-cell"><svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="15" r="4" /><path d="M10.85 12.15L19 4M18 5l2 2M15 8l2 2" /></svg></div>
                  
                  <div className="roulette-cell"><svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg></div>
                  
                  <div className="roulette-cell"><svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2L12 2z" /></svg></div>
                  
                  <div className="roulette-cell"><svg className="w-[18px] h-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.35-4.35" /></svg></div>
                </div>
              </div>
            </div>
          </div>
        </div>

    </>
  );
}
