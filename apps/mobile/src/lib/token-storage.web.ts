/**
 * Trên web không có SecureStore nên dùng localStorage. Chỉ dùng để chạy thử trên trình duyệt;
 * nếu sau này phát hành bản web thật thì nên chuyển refresh token sang cookie httpOnly.
 */
const KEY = 'sportbook.tokens';

export interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export async function loadTokens(): Promise<StoredTokens | null> {
  const raw = storage()?.getItem(KEY);
  return raw ? (JSON.parse(raw) as StoredTokens) : null;
}

export async function saveTokens(tokens: StoredTokens): Promise<void> {
  storage()?.setItem(KEY, JSON.stringify(tokens));
}

export async function clearTokens(): Promise<void> {
  storage()?.removeItem(KEY);
}
