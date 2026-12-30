// Icons only the search page uses. The rest come from the front page.
import { S } from '../home/icons.jsx';
export { Spark, Search, Sliders, Bed, Chev, X, Heart, People } from '../home/icons.jsx';
export const Down = p => <S {...p}><path d="M6 9l6 6 6-6" /></S>;
export const Pin = p => <S {...p}><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z" /><circle cx="12" cy="10" r="2.5" /></S>;
export const Plus = p => <S {...p}><path d="M12 5v14M5 12h14" /></S>;
export const Minus = p => <S {...p}><path d="M5 12h14" /></S>;
export const All = p => <S {...p}><path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15" /><circle cx="12" cy="12" r="2.4" /></S>;
export const Phone = p => <S {...p}><path fill="currentColor" stroke="none" d="M6 3h4l1.5 5-2.5 1.5a12 12 0 0 0 5.5 5.5L16 12.5l5 1.5v4a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z" /></S>;
export const Msg = p => <S {...p}><path d="M5 5h14v11H10l-5 4zM9 9h6M9 12h4" /></S>;
export const Check = p => <S {...p}><path d="M5 13l4.5 4.5L19 7" /></S>;
export const Spin = p => <S {...p} className="spin"><circle cx="12" cy="12" r="9" opacity=".3" /><path d="M21 12a9 9 0 0 0-9-9" /></S>;
export const Star = p => <S {...p}><path fill="currentColor" stroke="none" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z" /></S>;
export const House = p => <S {...p}><path d="M3 11l9-7 9 7v9H3zM10 20v-6h4v6" /></S>;
export const Apt = p => <S {...p}><path d="M5 21V4h9v17M14 10h5v11M3 21h18M8 8h3M8 12h3M8 16h3" /></S>;
export const Room = p => <S {...p}><path d="M6 21V4h12v17M4 21h16M14.5 12v1.5" /></S>;
export const Arrow = p => <S {...p}><path d="M5 12h14M13 6l6 6-6 6" /></S>;
