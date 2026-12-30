// Approximate centre of each district and how far from it an address can still belong to it (km).
// Used only to choose between streets that share a name, and as the pin when nothing else is known.
export const DISTRICTS: Record<string, { lat: number; lon: number; km: number }> = {
  'Ba Đình':      { lat: 21.036, lon: 105.820, km: 3.5 },
  'Hoàn Kiếm':    { lat: 21.029, lon: 105.852, km: 2.5 },
  'Đống Đa':      { lat: 21.016, lon: 105.826, km: 3.5 },
  'Hai Bà Trưng': { lat: 21.006, lon: 105.857, km: 3.5 },
  'Cầu Giấy':     { lat: 21.033, lon: 105.790, km: 3.5 },
  'Tây Hồ':       { lat: 21.069, lon: 105.820, km: 4.5 },
  'Thanh Xuân':   { lat: 20.996, lon: 105.812, km: 3.5 },
  'Hoàng Mai':    { lat: 20.975, lon: 105.855, km: 5 },
  'Long Biên':    { lat: 21.040, lon: 105.890, km: 7 },
  'Hà Đông':      { lat: 20.962, lon: 105.767, km: 6 },
  'Nam Từ Liêm':  { lat: 21.015, lon: 105.765, km: 5 },
  'Bắc Từ Liêm':  { lat: 21.065, lon: 105.765, km: 6 },
  'Thanh Trì':    { lat: 20.945, lon: 105.840, km: 7 },
  'Gia Lâm':      { lat: 21.015, lon: 105.945, km: 10 },
  'Đông Anh':     { lat: 21.140, lon: 105.845, km: 11 },
  'Hoài Đức':     { lat: 21.015, lon: 105.705, km: 8 },
};
