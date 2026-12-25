import { create } from 'zustand';
import type { AuthResponse, LoginInput, PublicUser, RegisterInput } from '@booking-sport/shared';

import { api, forceRefresh, setOnSessionExpired, setTokens } from '@/lib/api';
import { clearTokens, loadTokens, saveTokens } from '@/lib/token-storage';

type Status = 'loading' | 'signedIn' | 'signedOut';

interface AuthState {
  status: Status;
  user: PublicUser | null;
  /** Đọc token đã lưu khi mở app và kiểm tra còn hợp lệ không. */
  hydrate: () => Promise<void>;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => Promise<void>;
  /** Làm mới token + thông tin user (dùng khi quyền thay đổi, vd. vừa thành chủ sân). */
  reloadUser: () => Promise<void>;
  /** Dùng phiên đăng nhập mới do server trả về (sau đặt lại/đổi mật khẩu). */
  applyAuth: (data: AuthResponse) => Promise<void>;
}

async function applySession(data: AuthResponse) {
  const tokens = { accessToken: data.accessToken, refreshToken: data.refreshToken };
  setTokens(tokens);
  await saveTokens(tokens);
}

export const useAuth = create<AuthState>((set) => ({
  status: 'loading',
  user: null,

  hydrate: async () => {
    try {
      const saved = await loadTokens();
      if (!saved) return set({ status: 'signedOut' });
      setTokens(saved);
      // Access token hết hạn thì interceptor tự refresh rồi gọi lại
      const { data } = await api.get<PublicUser>('/users/me');
      set({ status: 'signedIn', user: data });
    } catch {
      setTokens(null);
      await clearTokens();
      set({ status: 'signedOut', user: null });
    }
  },

  login: async (input) => {
    const { data } = await api.post<AuthResponse>('/auth/login', input);
    await applySession(data);
    set({ status: 'signedIn', user: data.user });
  },

  register: async (input) => {
    const { data } = await api.post<AuthResponse>('/auth/register', input);
    await applySession(data);
    set({ status: 'signedIn', user: data.user });
  },

  applyAuth: async (data) => {
    await applySession(data);
    set({ status: 'signedIn', user: data.user });
  },

  reloadUser: async () => {
    await forceRefresh();
    const { data } = await api.get<PublicUser>('/users/me');
    set({ user: data });
  },

  logout: async () => {
    setTokens(null);
    await clearTokens();
    set({ status: 'signedOut', user: null });
  },
}));

// Refresh token hết hạn hoặc bị thu hồi -> về màn hình đăng nhập
setOnSessionExpired(() => {
  void useAuth.getState().logout();
});
