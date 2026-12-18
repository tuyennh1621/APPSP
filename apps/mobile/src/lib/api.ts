import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { AuthResponse } from '@booking-sport/shared';

import { API_URL } from './config';
import { saveTokens, type StoredTokens } from './token-storage';

export const api = axios.create({ baseURL: `${API_URL}/api`, timeout: 20_000 });

// Token giữ trong bộ nhớ để mỗi request không phải đọc lại SecureStore
let tokens: StoredTokens | null = null;
let onSessionExpired: () => void = () => {};

export function setTokens(next: StoredTokens | null) {
  tokens = next;
}

export function setOnSessionExpired(fn: () => void) {
  onSessionExpired = fn;
}

api.interceptors.request.use((config) => {
  if (tokens?.accessToken) config.headers.Authorization = `Bearer ${tokens.accessToken}`;
  return config;
});

// Nhiều request cùng gặp 401 thì chỉ gọi /auth/refresh một lần
let refreshing: Promise<StoredTokens | null> | null = null;

async function refreshTokens(): Promise<StoredTokens | null> {
  if (!tokens?.refreshToken) return null;
  try {
    const { data } = await axios.post<AuthResponse>(`${API_URL}/api/auth/refresh`, {
      refreshToken: tokens.refreshToken,
    });
    const next = { accessToken: data.accessToken, refreshToken: data.refreshToken };
    tokens = next;
    await saveTokens(next);
    return next;
  } catch {
    return null;
  }
}

/** Lấy token mới ngay (vd. sau khi đổi quyền) để access token mang role mới. */
export async function forceRefresh(): Promise<boolean> {
  refreshing ??= refreshTokens().finally(() => {
    refreshing = null;
  });
  return !!(await refreshing);
}

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const config = error.config as RetriableConfig | undefined;
    const isAuthCall = config?.url?.startsWith('/auth/');
    if (error.response?.status !== 401 || !config || config._retried || isAuthCall) {
      throw error;
    }
    config._retried = true;
    refreshing ??= refreshTokens().finally(() => {
      refreshing = null;
    });
    const next = await refreshing;
    if (!next) {
      onSessionExpired();
      throw error;
    }
    config.headers.Authorization = `Bearer ${next.accessToken}`;
    return api(config);
  }
);

/** Lấy thông báo lỗi dễ đọc từ lỗi API để hiện lên màn hình. */
export function getErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    if (!err.response) return 'Không kết nối được máy chủ. Kiểm tra mạng hoặc địa chỉ API.';
    const data = err.response.data as { message?: string; issues?: { message: string }[] } | undefined;
    return data?.issues?.[0]?.message ?? data?.message ?? `Lỗi ${err.response.status}`;
  }
  return err instanceof Error ? err.message : 'Đã có lỗi xảy ra';
}
