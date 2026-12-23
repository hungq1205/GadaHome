export const S = ({ s = 18, w = 1.8, children, ...p }) => (
  <svg aria-hidden="true" width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" {...p}>{children}</svg>
);
export const Spark = p => <S {...p} fill="currentColor" stroke="none"><path d="M10 5l1.9 5.1L17 12l-5.1 1.9L10 19l-1.9-5.1L3 12l5.1-1.9z" /><path d="M18.5 2.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" /></S>;
export const Search = p => <S {...p}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></S>;
export const Sliders = p => <S {...p}><path d="M4 8h8M18 8h2M4 16h2M12 16h8" /><circle cx="15" cy="8" r="2.6" /><circle cx="9" cy="16" r="2.6" /></S>;
export const Bed = p => <S {...p}><path d="M3 18v-7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7M3 15h18M7 9V6h10v3" /></S>;
export const Chev = p => <S {...p}><path d="M9 5l7 7-7 7" /></S>;
export const X = p => <S {...p}><path d="M6 6l12 12M18 6L6 18" /></S>;
export const Home = p => <S {...p}><path d="M3 10.5L12 3l9 7.5" /><path d="M5.5 9.5V20h13V9.5" /></S>;
export const MapI = p => <S {...p}><path d="M9 4L3.5 6.5v13L9 17l6 3 5.5-2.5v-13L15 7z" /><path d="M9 4v13M15 7v13" /></S>;
export const Cal = p => <S {...p}><rect x="4" y="5.5" width="16" height="15" rx="3" /><path d="M8 3v4M16 3v4M4 10.5h16" /></S>;
export const Heart = p => <S {...p}><path d="M12 20S4 15 4 9.5A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.5C20 15 12 20 12 20z" /></S>;
export const People = p => <S {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.5a6.5 6.5 0 0 1 3.5 5.5" /></S>;
export const Gear = p => <S {...p}><circle cx="12" cy="12" r="3" /><path d="M12 2.8l1.3 2.7 3-.5 .9 2.8 2.8.9-.5 3 2.7 1.3-2.7 1.3.5 3-2.8.9-.9 2.8-3-.5L12 23.2" transform="translate(0 -1)" /><path d="M12 2.8l-1.3 2.7-3-.5-.9 2.8-2.8.9.5 3-2.7 1.3 2.7 1.3-.5 3 2.8.9.9 2.8 3-.5L12 23.2" transform="translate(0 -1)" /></S>;
export const User = p => <S {...p}><circle cx="12" cy="8" r="4" /><path d="M4 20a8 8 0 0 1 16 0" /></S>;
