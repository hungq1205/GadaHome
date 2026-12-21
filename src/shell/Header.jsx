import { useEffect, useRef } from 'react';
import { popIn, squish } from '../lib/motion.js';

// Shared by the hero and the search page, so the layout never changes between them.
export default function Header({ q, onQ, savedCount, onLogo }) {
  const badge = useRef(null), prev = useRef(savedCount);
  useEffect(() => {
    if (prev.current === savedCount) return;
    const was = prev.current; prev.current = savedCount;
    if (savedCount && badge.current) (was ? squish(badge.current) : popIn(badge.current));
  }, [savedCount]);
  return (
    <header className="top">
      <a href="#/" className="logo" onClick={onLogo}><span className="ringo" aria-hidden="true" />gada</a>
      <nav className="nav">
        <a href="#/" className="ink">Khám phá</a>
        <a href="#/search" aria-current="page" className="cur">Thuê nhà<span aria-hidden="true" /></a>
        <a href="#/" className="ink">Ở ghép</a>
        <a href="#/" className="ink">Đăng tin</a>
      </nav>
      <div className="tools">
        <label className="find">
          <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
          <input type="search" aria-label="Tìm nhà, căn hộ, phòng trọ" placeholder="Tìm nhà, căn hộ, phòng trọ…" value={q} onChange={e => onQ(e.target.value)} />
        </label>
        <button className="iconbtn" aria-label={'Tin đã lưu: ' + savedCount}>
          <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M12 20S4 15 4 9.5A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.5C20 15 12 20 12 20z" /></svg>
          <span className="badge" ref={badge} aria-hidden="true" style={{ visibility: savedCount ? '' : 'hidden' }}>{savedCount}</span>
        </button>
        <a href="#/" className="ink login">Đăng nhập</a>
        <span className="avatar" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="8" r="4" /><path d="M4 20a8 8 0 0 1 16 0" /></svg></span>
      </div>
    </header>
  );
}
