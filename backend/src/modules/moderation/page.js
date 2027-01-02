// Everything from a post is put on the page with textContent, never as HTML.
const $ = id => document.getElementById(id);
const el = (tag, props = {}, children = []) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const REASONS = { rented: 'Đã cho thuê', wrong: 'Sai thông tin', scam: 'Nghi lừa đảo', remove: 'Chủ tin xin gỡ' };
const SAID = { published: 'Đã đăng.', rejected: 'Đã bỏ tin.', saved: 'Đã lưu.', settled: 'Đã xử lý.',
  needs_point: 'Chưa đăng được: tin chưa có vị trí. Sửa địa chỉ hoặc dán toạ độ.', needs_contact: 'Chưa đăng được: không có cách liên hệ.',
  bad_point: 'Toạ độ phải là "vĩ độ, kinh độ" trong Hà Nội.', not_found: 'Không còn tin này.', wrong_token: 'Sai mã.', too_many_requests: 'Thử lại sau một lúc.', 'Bad Request': 'Kiểm tra lại: giá và diện tích chỉ nhập số.' };

const call = async (path, body) => {
  const res = await fetch(path, {
    method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
    headers: { authorization: 'Bearer ' + (sessionStorage.getItem('token') ?? ''), ...(body && { 'content-type': 'application/json' }) },
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, data };
};
const link = (href, words) => /^https:\/\//.test(href ?? '') ? el('a', { href, textContent: words, target: '_blank', rel: 'noopener noreferrer' }) : '';

// only pictures kept on this server, so reviewing asks no other site for anything
const pictures = list => (list ?? []).flatMap(u => { try { const { pathname } = new URL(u); return pathname.startsWith('/photos/') ? [el('img', { src: pathname, alt: '' })] : []; } catch { return []; } });

const FIELDS = [['address', 'Địa chỉ'], ['district', 'Quận'], ['price_from', 'Giá từ (đồng/tháng)'], ['price_to', 'Giá đến'], ['area_m2', 'Diện tích (m²)'], ['point', 'Toạ độ mới (vĩ độ, kinh độ)']];
const NUMBERS = new Set(['price_from', 'price_to', 'area_m2']);

function card(l, buttons, editable, typed) {
  const inputs = {};
  const form = editable ? FIELDS.map(([key, words]) => el('label', {}, [words, inputs[key] = el('input', {
    name: l.id + ':' + key, defaultValue: l[key] ?? '', inputMode: NUMBERS.has(key) ? 'numeric' : 'text',
  })])) : [];
  for (const input of Object.values(inputs)) if (typed.has(input.name)) input.value = typed.get(input.name);
  // only what was changed is sent, so approving does not turn every value into a hand edit
  const edit = () => Object.fromEntries(Object.entries(inputs).filter(([key, input]) => input.value !== String(l[key] ?? ''))
    .map(([key, input]) => [key, !NUMBERS.has(key) ? input.value : !input.value.trim() ? null : Number.isFinite(Number(input.value)) ? Number(input.value) : input.value]));
  return el('article', {}, [
    el('strong', { textContent: [l.kind, l.address ?? 'chưa có địa chỉ', l.district].filter(Boolean).join(' · ') }),
    ...(l.reports ?? []).map(r => el('p', { className: 'note', textContent: (REASONS[r.reason] ?? r.reason) + (r.note ? ': ' + r.note : '') })),
    el('p', { textContent: (l.lat === null ? 'Chưa có vị trí. ' : 'Vị trí theo ' + l.place_match + '. ') + 'SĐT: ' + (l.phones.join(', ') || 'không có') }),
    el('p', { textContent: l.posted_at ? 'Đăng ngày ' + new Date(l.posted_at).toLocaleDateString('vi-VN') : 'Không rõ ngày đăng' }),
    ...(Date.now() - Date.parse(l.posted_at) > 30 * 86400000 ? [el('p', { className: 'note', textContent: 'Quá 30 ngày nên sẽ không hiện trên bản đồ.' })] : []),
    el('p', {}, [link(l.post_url, 'Bài đăng'), ' ', link(l.poster_url, 'Người đăng'), ' ',
      link(l.lat === null ? '' : `https://www.openstreetmap.org/?mlat=${l.lat}&mlon=${l.lon}#map=17/${l.lat}/${l.lon}`, 'Xem vị trí')]),
    el('pre', { textContent: l.text ?? '' }),
    el('div', { className: 'photos' }, pictures(l.photos)),
    ...form,
    ...buttons.map(([action, words, main]) => el('button', {
      textContent: words, className: main ? 'main' : '',
      onclick: async () => {
        if (action === 'block' && !confirm('Gỡ mọi tin có số này và chặn số?')) return;
        if (action === 'approve' && l.blocked && !confirm('Số này đang bị chặn. Đăng lại sẽ bỏ chặn số. Đăng?')) return;
        const { ok, data } = await call('/review/listings/' + l.id, { action, ...(editable && { edit: edit() }) });
        $('say').textContent = SAID[data.result ?? data.error] ?? 'Không làm được.';
        if (ok) await load();          // on a refusal the typed words stay; load() keeps them too
      },
    })),
  ]);
}

async function load() {
  const { ok, data } = await call('/review/queue');
  if (!ok) { $('say').textContent = SAID[data.error] ?? 'Không tải được.'; $('enter').hidden = false; return; }
  $('enter').hidden = true;
  // words typed and not yet saved stay when the lists are drawn again
  const typed = new Map([...document.querySelectorAll('article input')].filter(i => i.value !== i.defaultValue).map(i => [i.name, i.value]));
  const part = (title, list, buttons, editable) => list.length ? [el('h2', { textContent: title }), ...list.map(l => card(l, buttons, editable, typed))] : [];
  $('queue').replaceChildren(
    ...part(`Bị báo cáo (${data.reported.length})`, data.reported, [['keep', 'Giữ tin'], ['hide', 'Gỡ tin', true], ['block', 'Gỡ và chặn số']], false),
    ...part(`Chờ duyệt (${data.waiting})`, data.held, [['approve', 'Đăng', true], ['save', 'Lưu'], ['reject', 'Bỏ']], true),
    ...part('Đã gỡ gần đây', data.hidden, [['approve', 'Đăng lại']], false));
  if (!$('queue').children.length) $('queue').append(el('p', { textContent: 'Không còn gì chờ.' }));
}

$('enter').onsubmit = event => { event.preventDefault(); sessionStorage.setItem('token', $('token').value); $('say').textContent = ''; load(); };
if (sessionStorage.getItem('token')) load();
