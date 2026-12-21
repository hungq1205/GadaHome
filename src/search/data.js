// Listings (from Search.dc.html). Coordinates are approximate.
export const DATA = [
  { id: 'a', img: 'b6bd8dc59acb3677602153af0ce03217', ll: [21.0690, 105.8245], name: 'Nhà gỗ Tây Hồ', addr: 'Tô Ngọc Vân, Tây Hồ', price: '18 triệu', n: 4, m2: 210, cars: 2, wc: 3, extra: 'Sân vườn', owner: 'Chị Hạnh', rating: '4,8', reviews: '13 đánh giá', alt: 'Nhà gỗ mái dốc lúc chạng vạng', desc: 'Nhà nguyên căn mái dốc, phòng khách trần cao, cửa kính lớn nhìn ra sân vườn. Nội thất gỗ đầy đủ, phù hợp gia đình hoặc nhóm bạn ở chung.' },
  { id: 'b', img: '108d715ce8ba46468173fb609c2db248', ll: [21.0560, 105.8660], hot: true, name: 'Nhà vườn Long Biên', addr: 'Ngọc Thụy, Long Biên', price: '14,5 triệu', n: 3, m2: 180, cars: 1, wc: 2, extra: 'Sân vườn', owner: 'Anh Quân', rating: '4,6', reviews: '8 đánh giá', alt: 'Nhà hiện đại ốp gỗ tối màu bên cây cổ thụ', desc: 'Nhà hiện đại hai tầng, phòng rộng, trần cao và cửa kính lớn đón nhiều ánh sáng tự nhiên. Nội thất hoàn thiện theo phong cách tối giản, có sân sau để ăn ngoài trời.' },
  { id: 'c', img: '07fd2fc35cef3dc3aeeec9074bfad811', ll: [21.0628, 105.8302], name: 'Nhà hiên trắng', addr: 'Đặng Thai Mai, Tây Hồ', price: '16 triệu', n: 4, m2: 240, cars: 1, wc: 3, extra: 'Hiên rộng', owner: 'Cô Lan', rating: '4,9', reviews: '21 đánh giá', alt: 'Nhà hai tầng ốp ván xám có hiên trắng', desc: 'Nhà hai tầng có hiên rộng bao quanh và sân cỏ phía trước. Bốn phòng ngủ thoáng, bếp và phòng ăn liền nhau, khu phố yên tĩnh.' },
  { id: 'd', img: '479d3fc3799e5f074d865dab4b737b7e', ll: [20.9772, 105.7905], name: 'Nhà phố Hà Đông', addr: 'Văn Quán, Hà Đông', price: '22 triệu', n: 5, m2: 300, cars: 2, wc: 4, extra: 'Hồ bơi', owner: 'Anh Tùng', rating: '4,7', reviews: '11 đánh giá', alt: 'Nhà trắng hiện đại nhiều tầng cạnh hồ bơi', desc: 'Nhà ba tầng mặt tiền kính, ban công ở mỗi tầng và hồ bơi nhỏ ở sân trước. Năm phòng ngủ khép kín, phù hợp gia đình nhiều thế hệ.' },
  { id: 'e', img: '054bc20fc75b17dba97c4ed1d3fef55b', ll: [21.0335, 105.7895], name: 'Nhà sân vườn Cầu Giấy', addr: 'Trần Thái Tông, Cầu Giấy', price: '20 triệu', n: 4, m2: 260, cars: 1, wc: 3, extra: 'Hồ bơi', owner: 'Chị Mai', rating: '4,8', reviews: '16 đánh giá', alt: 'Nhà trắng mái bằng, cửa kính lớn nhìn ra sân', desc: 'Nhà một tầng mái bằng, toàn bộ mặt trước là cửa kính trượt mở ra sân lát đá. Phòng khách liền bếp, gần các toà văn phòng khu Cầu Giấy.' }
];
export const INSIDE = ['d6224c5936fb89af545cb57ae7f76192', 'a84b752735b240a1948266de1287c81e', 'a97f83ad861c4e4d73768853129c77aa'];
const FEATS = { a: { pet: 1, furn: 1, yard: 1 }, b: { furn: 1, yard: 1 }, c: { pet: 1, yard: 1 }, d: { furn: 1 }, e: { furn: 1, yard: 1 } };

export const img = h => `url(./assets/${h}.jpg)`;
export const cost = d => parseFloat(d.price.replace(',', '.'));
export const money = n => String(n).replace('.', ',') + ' triệu';
const plain = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

export const DEFAULT_FILTERS = { type: 'house', room: null, am: {}, lo: 10, hi: 25, q: '' };
export const matches = (f, d) => f.type === 'house'
  && (f.room === null || (f.room === '4+' ? d.n >= 4 : d.n === Number(f.room)))
  && (!f.am.park || d.cars > 0)
  && ['pet', 'furn', 'yard'].every(k => !f.am[k] || !!(FEATS[d.id] || {})[k])
  && cost(d) >= f.lo && cost(d) <= f.hi
  && plain(f.q).split(/\s+/).every(w => plain(d.name + ' ' + d.addr).includes(w));
