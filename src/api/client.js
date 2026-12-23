const TOKEN_KEY = 'jaskar_auth_token_v1';
const DEVICE_FP_KEY = 'jaskar_device_fp_v1';
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function getDeviceFingerprint() {
  try {
    let fp = localStorage.getItem(DEVICE_FP_KEY);
    if (!fp) {
      fp = `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(DEVICE_FP_KEY, fp);
    }
    return fp;
  } catch {
    return 'dev-browser';
  }
}

function buildUrl(path) {
  return `${API_BASE}${path}`;
}

function getStoredToken() {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

function setStoredToken(token) {
  try {
    if (token) {
      sessionStorage.setItem(TOKEN_KEY, token);
    } else {
      sessionStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function request(path, options = {}) {
  const token = getStoredToken();
  const res = await fetch(buildUrl(path), {
    credentials: 'include',
    ...options,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Device-Fingerprint': getDeviceFingerprint(),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/api/auth/login' && path !== '/api/login') {
    setStoredToken('');
  }
  if (!res.ok) {
    throw new Error(data.error || data.message || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getStats: () => request('/api/stats'),
  getAdmins: () => request('/api/admins'),
  getPublicReviews: () => request('/api/reviews/public'),

  // Auth
  getMe: () => request('/api/auth/me'),
  login: async (username, password) => {
    const data = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    if (data?.token) setStoredToken(data.token);
    return data;
  },
  logout: async () => {
    setStoredToken('');
    return request('/api/auth/logout', { method: 'POST' });
  },

  // Upload
  uploadPhoto: (filename, dataUrl) =>
    request('/api/upload', {
      method: 'POST',
      body: JSON.stringify({ filename, dataUrl }),
    }),

  // Orders & Tracking
  getOrders: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'Semua') qs.set('status', params.status);
    if (params.ticket) qs.set('ticket', params.ticket);
    if (params.date) qs.set('date', params.date);
    const str = qs.toString();
    return request(`/api/orders${str ? `?${str}` : ''}`);
  },
  trackOrder: (ticketCode) =>
    request(`/api/orders/track/${encodeURIComponent(ticketCode)}`),
  createOrder: (payload) =>
    request('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  cancelOrder: (orderId) =>
    request(`/api/orders/${orderId}/cancel`, { method: 'PATCH' }),

  // Reviews
  submitReview: (payload) =>
    request('/api/reviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Notifications & Inbox
  getNotifications: () => request('/api/notifications'),
  readAllNotifications: () =>
    request('/api/notifications/read-all', { method: 'PATCH' }),
  readNotification: (id) =>
    request(`/api/notifications/${id}/read`, { method: 'PATCH' }),

  getThreads: () => request('/api/threads'),
  readAllThreads: () => request('/api/threads/read-all', { method: 'PATCH' }),
  readThread: (id) => request(`/api/threads/${id}/read`, { method: 'PATCH' }),
  sendThreadMessage: (id, text) =>
    request(`/api/threads/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),

  // Admin
  getAdminDashboard: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'Semua') qs.set('status', params.status);
    if (params.ticket) qs.set('ticket', params.ticket);
    if (params.date) qs.set('date', params.date);
    if (params.reviewRating && params.reviewRating !== 'Semua') {
      qs.set('reviewRating', params.reviewRating);
    }
    if (params.reviewMember && params.reviewMember !== 'Semua') {
      qs.set('reviewMember', params.reviewMember);
    }
    if (params.reviewPackage && params.reviewPackage !== 'Semua') {
      qs.set('reviewPackage', params.reviewPackage);
    }
    if (params.reviewTicket) qs.set('reviewTicket', params.reviewTicket);
    const str = qs.toString();
    return request(`/api/admin/dashboard${str ? `?${str}` : ''}`);
  },
  requestMembers: (orderId, memberIds, note = '') =>
    request(`/api/admin/orders/${orderId}/request-member`, {
      method: 'POST',
      body: JSON.stringify({ memberIds, note }),
    }),
  assignMember: (orderId, memberId) =>
    request(`/api/admin/orders/${orderId}/assign`, {
      method: 'POST',
      body: JSON.stringify({ memberId }),
    }),
  updateOrderStatus: (orderId, payload) =>
    request(`/api/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  createMember: (payload) =>
    request('/api/admin/members', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateMemberStatus: (memberId, statusAvail) =>
    request(`/api/admin/members/${memberId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ statusAvail }),
    }),
  moderateReview: (reviewId, payload) =>
    request(`/api/admin/reviews/${reviewId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  addServiceRating: (payload) =>
    request('/api/admin/service-ratings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateServiceRating: (id, payload) =>
    request(`/api/admin/service-ratings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteServiceRating: (id) =>
    request(`/api/admin/service-ratings/${id}`, {
      method: 'DELETE',
    }),
  askAdminBot: (message) =>
    request('/api/admin/bot', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),
  updateBotConfig: (payload) =>
    request('/api/admin/bot/config', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  setDutyAdmin: (adminId) =>
    request('/api/admin/duty-admin', {
      method: 'PATCH',
      body: JSON.stringify({ adminId }),
    }),
  updateAdminPpob: (id, payload) =>
    request(`/api/admin/ppob/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  createBackup: () => request('/api/admin/backup', { method: 'POST' }),

  // JASKAR PULSA (PPOB)
  getPpobTransactions: () => request('/api/ppob/transactions'),
  createPpobTransaction: (payload) =>
    request('/api/ppob/transactions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getPpobFavorites: () => request('/api/ppob/favorites'),
  savePpobFavorite: (payload) =>
    request('/api/ppob/favorites', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deletePpobFavorite: (id) =>
    request(`/api/ppob/favorites/${id}`, { method: 'DELETE' }),

  // Jasa Lainnya (Custom Requests)
  getCustomRequests: (code) =>
    request(`/api/custom-requests${code ? `?code=${encodeURIComponent(code)}` : ''}`),
  createCustomRequest: (payload) =>
    request('/api/custom-requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  customerApproveCustomRequest: (id, approved) =>
    request(`/api/custom-requests/${id}/customer-approve`, {
      method: 'PATCH',
      body: JSON.stringify({ approved }),
    }),
  adminUpdateCustomRequest: (id, payload) =>
    request(`/api/admin/custom-requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Payments (QRIS & CASH)
  getPaymentConfig: () => request('/api/payment-config'),
  getPublicConfig: () => request('/api/public-config'),
  updateWhatsappConfig: (payload) =>
    request('/api/admin/whatsapp-config', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  updatePaymentConfig: (payload) =>
    request('/api/admin/payment-config', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  submitPayment: (payload) =>
    request('/api/payments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  adminVerifyPayment: (id, payload) =>
    request(`/api/admin/payments/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  memberConfirmCash: (id, issueNote = '') =>
    request(`/api/member/payments/${id}/confirm-cash`, {
      method: 'PATCH',
      body: JSON.stringify({ issueNote }),
    }),

  // Customer Bot
  getBotConfig: () => request('/api/bot/config'),
  askCustomerBot: (message) =>
    request('/api/bot/chat', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  // Member
  getMemberDashboard: () => request('/api/member/dashboard'),
  toggleMyAvailability: (available) =>
    request('/api/member/availability', {
      method: 'PATCH',
      body: JSON.stringify({ available }),
    }),
  respondToRequest: (orderId, response, note = '') =>
    request(`/api/member/requests/${orderId}/respond`, {
      method: 'POST',
      body: JSON.stringify({ response, note }),
    }),

  // JASKAR DRIVER (Mitra Pengemudi)
  getDriverDashboard: () => request('/api/driver/dashboard'),
  updateDriverStatus: (payload) =>
    request('/api/driver/status', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  updateDriverLocation: (payload) =>
    request('/api/driver/location', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateDriverProfile: (payload) =>
    request('/api/driver/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  respondDriverAssignment: (assignmentId, action, reason = '') =>
    request(`/api/driver/assignments/${assignmentId}/respond`, {
      method: 'POST',
      body: JSON.stringify({ action, reason }),
    }),
  verifyDriverFace: (payload) =>
    request('/api/driver/face-verify', {
      method: 'POST',
      body: JSON.stringify({ ...payload, deviceFingerprint: getDeviceFingerprint() }),
    }),
  updateDriverTripStatus: (orderId, status) =>
    request(`/api/driver/orders/${orderId}/trip-status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Admin Driver Management & Assignment
  getAdminDrivers: () => request('/api/admin/drivers'),
  createAdminDriver: (payload) =>
    request('/api/admin/drivers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAdminDriver: (id, payload) =>
    request(`/api/admin/drivers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  resetDriverVerification: (id, reason = '') =>
    request(`/api/admin/drivers/${id}/reset-verification`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  manualVerifyDriver: (id, notes = '') =>
    request(`/api/admin/drivers/${id}/manual-verify`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    }),
  getAdminDriverHistory: (id) => request(`/api/admin/drivers/${id}/history`),
  getOrderDriverCandidates: (orderId) =>
    request(`/api/admin/orders/${orderId}/driver-candidates`),
  assignDriverToOrder: (orderId, payload) =>
    request(`/api/admin/orders/${orderId}/assign-driver`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
