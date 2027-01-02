// Writing your own home: paste a post to have the fields filled, or fill them by hand; then photos and a description.
import { useEffect, useState } from 'react';
import { deletePost, me, readPost, sendPhoto, sendPost } from './api.js';
import { DISTRICTS, EMPTY, fromHome, GROUPS, phonesOf, toHome, TYPES } from './fields.js';
import './posting.css';

const MOST_PHOTOS = 8;
const WHY = {
  offline: 'Không nối được máy chủ. Thử lại sau.', no_address: 'Chưa có địa chỉ.', posting_off: 'Đăng tin đang tắt trên máy này.',
  too_many: 'Quá nhiều ảnh chưa gửi. Thử lại sau.', not_a_picture: 'Tệp này không phải ảnh.', too_many_requests: 'Thử lại sau một lúc.', not_found: 'Không còn tin này.',
};
const why = error => WHY[error.message] ?? 'Không làm được. Kiểm tra lại các mục.';
const grouped = digits => (digits === '' || digits === undefined ? '' : Number(digits).toLocaleString('vi-VN'));

function Field({ f, value, set, filled }) {
  const name = <span className="po-name">{f.label}</span>, mark = filled ? ' is-filled' : '';
  if (f.kind === 'yes') return (
    <div className={'po-yes' + mark} role="group" aria-label={f.label}>
      {name}
      {[[true, 'Có'], [false, 'Không']].map(([v, word]) => (
        <button type="button" key={word} aria-pressed={value === v} onClick={() => set(value === v ? undefined : v)}>{word}</button>
      ))}
    </div>
  );
  if (f.kind === 'pick') return (
    <label className={'po-field' + mark}>{name}
      <select value={value ?? ''} onChange={e => set(e.target.value)}>
        <option value="">—</option>
        {f.options.map(([v, words]) => <option key={v} value={v}>{words}</option>)}
      </select>
    </label>
  );
  if (f.kind === 'date') return (
    <div className={'po-field' + mark}>{name}
      <span className="po-box">
        <input type="date" aria-label={f.label} value={value && value !== 'now' ? value : ''} onChange={e => set(e.target.value)} />
        <button type="button" className="po-now" aria-pressed={value === 'now'} onClick={() => set(value === 'now' ? '' : 'now')}>Ở ngay</button>
      </span>
    </div>
  );
  const money = f.kind === 'money';
  return (
    <label className={'po-field' + mark}>{name}
      <span className="po-box">
        <input inputMode={money || f.kind === 'count' ? 'numeric' : 'decimal'} value={money ? grouped(value) : value ?? ''}
          onChange={e => set(money ? e.target.value.replace(/\D/g, '').slice(0, 10) : e.target.value.replace(f.kind === 'count' ? /\D/g : /[^\d.,]/g, ''))} />
        {f.unit && <em>{f.unit}</em>}
      </span>
    </label>
  );
}

export default function Posting() {
  const [who, setWho] = useState(undefined);                 // undefined = asking
  const [form, setForm] = useState(EMPTY), [filled, setFilled] = useState({});
  const [paste, setPaste] = useState(''), [reading, setReading] = useState(false), [readSay, setReadSay] = useState('');
  const [description, setDescription] = useState(''), [photos, setPhotos] = useState([]), [loading, setLoading] = useState(0);
  const [sending, setSending] = useState(false), [error, setError] = useState(''), [sent, setSent] = useState(null), [editing, setEditing] = useState(null);

  useEffect(() => { document.title = 'Gada · Đăng tin'; me().then(setWho, e => setWho({ error: why(e) })); }, []);

  const set = key => value => { setForm(f => ({ ...f, [key]: value })); setFilled(f => ({ ...f, [key]: false })); };

  // fills only what is empty or was filled this way before: nothing typed is overwritten
  const fill = async () => {
    setReading(true); setReadSay('');
    try {
      const found = fromHome((await readPost(paste)).home);
      const take = Object.keys(found).filter(k => filled[k] || form[k] === undefined || form[k] === '' || (k === 'type' && form.type === EMPTY.type));
      setForm(f => ({ ...f, ...Object.fromEntries(take.map(k => [k, found[k]])) }));
      setFilled(f => ({ ...f, ...Object.fromEntries(take.map(k => [k, true])) }));
      setReadSay(take.length ? `Đã điền ${take.length} mục (tô vàng). Hãy kiểm tra lại.` : 'Không đọc được thêm gì.');
    } catch (e) { setReadSay(why(e)); }
    setReading(false);
  };

  const choose = async e => {
    const files = [...e.target.files].slice(0, MOST_PHOTOS - photos.length);
    e.target.value = '';
    setError(''); setLoading(n => n + files.length);
    for (const file of files) {
      try { const got = await sendPhoto(file); setPhotos(p => [...p, got]); } catch (err) { setError(why(err.message ? err : new Error('not_a_picture'))); }
      setLoading(n => n - 1);
    }
  };

  const submit = async e => {
    e.preventDefault();
    const phones = phonesOf(form.phone);
    if (!phones.length || !phones.every(p => /^0\d{9,10}$/.test(p))) return setError('Số điện thoại chưa đúng.');
    if (!form.address.trim()) return setError(WHY.no_address);
    setSending(true); setError('');
    try {
      const done = await sendPost(editing, { home: toHome(form), description, photos: photos.map(p => p.name) });
      setEditing(done.id); setSent(done);
    } catch (err) { setError(why(err)); }
    setSending(false);
  };

  const again = () => { setForm(EMPTY); setFilled({}); setPaste(''); setReadSay(''); setDescription(''); setPhotos([]); setEditing(null); setSent(null); setError(''); };
  const remove = async () => {
    if (!confirm('Xoá tin này?')) return;
    try { await deletePost(editing); again(); } catch (err) { setError(why(err)); }
  };

  const page = body => (
    <div className="po-page">
      <header className="po-top"><a href="#/">← Trang chủ</a><h1>Đăng tin cho thuê</h1>{who?.user && <span>{who.user.name}</span>}</header>
      {body}
    </div>
  );
  if (who === undefined) return page(<p className="po-note">Đang tải…</p>);
  if (!who.user) return page(<p className="po-note">{who.error ?? WHY.posting_off}</p>);
  if (sent) return page(
    <section className="po-card po-sent" role="status">
      <h2>{sent.status === 'published' ? 'Tin đã lên bản đồ.' : sent.status === 'hidden' ? 'Số điện thoại này đang bị chặn.' : 'Đã gửi. Tin đang chờ duyệt.'}</h2>
      <div className="po-actions">
        <button type="button" onClick={() => setSent(null)}>Sửa tin</button>
        <button type="button" onClick={remove}>Xoá tin</button>
        <button type="button" className="po-main" onClick={again}>Đăng tin khác</button>
      </div>
      {error && <p className="po-error" role="alert">{error}</p>}
    </section>
  );

  return page(
    <form className="po-form" onSubmit={submit} noValidate>
      {who.reader && (
        <details className="po-card po-paste">
          <summary>Có sẵn bài đăng? Dán vào để tự điền</summary>
          <textarea rows={6} maxLength={5000} value={paste} onChange={e => setPaste(e.target.value)} placeholder="Dán nội dung bài đăng ở đây" aria-label="Nội dung bài đăng" />
          <div className="po-actions">
            <button type="button" className="po-main" disabled={!paste.trim() || reading} onClick={fill}>{reading ? 'Đang đọc…' : 'Tự điền'}</button>
            <span role="status">{readSay}</span>
          </div>
        </details>
      )}

      <section className="po-card">
        <h2>Tin của bạn</h2>
        <div className={'po-types' + (filled.type ? ' is-filled' : '')} role="group" aria-label="Loại tin">
          {TYPES.map(([v, words]) => <button type="button" key={v} aria-pressed={form.type === v} onClick={() => set('type')(v)}>{words}</button>)}
        </div>
        <div className="po-grid">
          <label className={'po-field po-wide' + (filled.address ? ' is-filled' : '')}><span className="po-name">Địa chỉ *</span>
            <input value={form.address} maxLength={200} onChange={e => set('address')(e.target.value)} placeholder="Số nhà, ngõ, đường, phường" />
          </label>
          <label className={'po-field' + (filled.district ? ' is-filled' : '')}><span className="po-name">Quận</span>
            <select value={form.district} onChange={e => set('district')(e.target.value)}>
              <option value="">—</option>
              {DISTRICTS.map(d => <option key={d}>{d}</option>)}
            </select>
          </label>
          <label className={'po-field' + (filled.phone ? ' is-filled' : '')}><span className="po-name">Số điện thoại *</span>
            <input type="tel" value={form.phone} onChange={e => set('phone')(e.target.value)} />
          </label>
        </div>
      </section>

      {GROUPS.map(([title, fields]) => (
        <section className="po-card" key={title}>
          <h2>{title}</h2>
          <div className="po-grid">{fields.map(f => <Field key={f.key} f={f} value={form[f.key]} set={set(f.key)} filled={filled[f.key]} />)}</div>
        </section>
      ))}

      <section className="po-card">
        <h2>Mô tả thêm</h2>
        <textarea rows={6} maxLength={5000} value={description} onChange={e => setDescription(e.target.value)} aria-label="Mô tả thêm"
          placeholder="Kể thêm những điều các mục trên chưa nói được: giờ giấc, hàng xóm, nội quy, gần trường hay bến xe nào, ánh sáng, vì sao cho thuê…" />
      </section>

      <section className="po-card">
        <h2>Ảnh <small>{photos.length}/{MOST_PHOTOS}</small></h2>
        <div className="po-photos">
          {photos.map(p => (
            <figure key={p.name}><img src={p.url} alt="" />
              <button type="button" aria-label="Bỏ ảnh" onClick={() => setPhotos(all => all.filter(x => x !== p))}>×</button>
            </figure>
          ))}
          {photos.length < MOST_PHOTOS && (
            <label className="po-add">{loading ? 'Đang tải…' : '+ Thêm ảnh'}<input type="file" accept="image/*" multiple disabled={loading > 0} onChange={choose} /></label>
          )}
        </div>
      </section>

      <div className="po-send">
        {error && <p className="po-error" role="alert">{error}</p>}
        <button type="submit" className="po-main" disabled={sending || loading > 0}>{sending ? 'Đang gửi…' : editing ? 'Lưu thay đổi' : 'Đăng tin'}</button>
      </div>
    </form>
  );
}
