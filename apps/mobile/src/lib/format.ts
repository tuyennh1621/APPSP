/** 150000 -> "150.000đ" */
export function formatVND(value: number): string {
  return `${Math.round(value).toLocaleString('vi-VN')}đ`;
}

/** 1234 -> "1,2 km", 850 -> "850 m" */
export function formatDistance(meters: number): string {
  return meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

const WEEKDAY = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

/** Ngày hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD (khớp cách server lưu ngày). */
export function vnToday(): string {
  const vn = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return vn.toISOString().slice(0, 10);
}

/** n ngày tiếp theo tính từ hôm nay (giờ VN), kèm nhãn hiển thị. */
export function nextDays(n: number): { date: string; weekday: string; label: string }[] {
  const start = new Date(`${vnToday()}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(start.getTime() + i * 86_400_000);
    const date = d.toISOString().slice(0, 10);
    return {
      date,
      weekday: i === 0 ? 'Hôm nay' : WEEKDAY[d.getUTCDay()],
      label: `${d.getUTCDate()}/${d.getUTCMonth() + 1}`,
    };
  });
}

/** "2026-12-20" -> "CN, 20/12/2026" */
export function formatDateVN(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  return `${WEEKDAY[d.getUTCDay()]}, ${d.getUTCDate()}/${d.getUTCMonth() + 1}/${d.getUTCFullYear()}`;
}
