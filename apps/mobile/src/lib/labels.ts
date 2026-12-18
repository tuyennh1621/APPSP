import type { VenueStatus } from '@booking-sport/shared';

export const VENUE_STATUS_LABEL: Record<VenueStatus, string> = {
  pending: 'Chờ duyệt',
  active: 'Đang hoạt động',
  hidden: 'Đã ẩn',
};

/** Thứ tự hiển thị T2 → CN; giá trị theo quy ước 0 = Chủ nhật. */
export const WEEK_DAYS = [
  { value: 1, label: 'T2' },
  { value: 2, label: 'T3' },
  { value: 3, label: 'T4' },
  { value: 4, label: 'T5' },
  { value: 5, label: 'T6' },
  { value: 6, label: 'T7' },
  { value: 0, label: 'CN' },
];
