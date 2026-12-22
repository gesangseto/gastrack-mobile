import $axios from '../config/Api';

export const getSubscriptionStatus = async () => {
  try {
    const response = await $axios.get('/api/v1/subscription/status');
    return response.data?.data?.[0] || null;
  } catch (_) {
    return null;
  }
};

export const getSubscriptionPlans = async () => {
  try {
    const response = await $axios.get('/api/v1/subscription/plan', {
      params: {status: 'Active'},
    });
    return response.data?.data || [];
  } catch (_) {
    return [];
  }
};

export const getSubscriptionPayments = async () => {
  try {
    const response = await $axios.get('/api/v1/subscription/payment');
    return response.data?.data || [];
  } catch (_) {
    return [];
  }
};

export const createSubscriptionPayment = async planId => {
  try {
    const response = await $axios.put('/api/v1/subscription/payment', {
      plan_id: planId,
    });
    if (response.data?.error) return {error: response.data.message};
    return {payment: response.data?.data?.[0] || null};
  } catch (error) {
    return {error: error.response?.data?.message || 'Gagal membuat pembayaran'};
  }
};
