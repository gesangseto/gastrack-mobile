import Toast from 'react-native-toast-message';
import $axios from '../config/Api';

const whatsappUrl = '/api/v1/helper/whatsapp';
const sessionUrl = '/api/v1/helper/whatsapp-session';

// Status koneksi WhatsApp (session tunggal 'main')
export const fetchWhatsAppStatus = async (useAlert = false) => {
  return new Promise(resolve => {
    $axios
      .get(`${whatsappUrl}/status`, {timeout: 8000})
      .then(result => {
        const data = result.data;
        if (data.error) {
          if (useAlert) {
            Toast.show({type: 'error', text1: 'Error', text2: data.message});
          }
          return resolve(false);
        }
        return resolve(data.data?.[0] || null);
      })
      .catch(e => {
        if (useAlert) {
          Toast.show({type: 'error', text1: 'Error', text2: e.message});
        }
        return resolve(false);
      });
  });
};

// Ambil QR WhatsApp untuk pairing (null jika sudah login)
export const fetchWhatsAppQR = async (useAlert = false) => {
  return new Promise(resolve => {
    $axios
      .get(`${whatsappUrl}/qr`, {timeout: 20000})
      .then(result => {
        const data = result.data;
        if (data.error) {
          if (useAlert) {
            Toast.show({type: 'error', text1: 'Error', text2: data.message});
          }
          return resolve(false);
        }
        return resolve(data.data?.[0] || null);
      })
      .catch(e => {
        if (useAlert) {
          Toast.show({type: 'error', text1: 'Error', text2: e.message});
        }
        return resolve(false);
      });
  });
};

export const setWarmupSkipped = async (phone, skipped) => {
  try {
    const {data} = await $axios.post(`${whatsappUrl}/warmup/skip`, {
      phone_number: phone, skipped, confirmed: true,
    });
    if (data.error || data.data?.[0]?.warmup_skipped !== skipped) {
      throw new Error(data.message || 'Status belum berubah.');
    }
    return true;
  } catch (error) {
    Toast.show({type: 'error', text1: 'Gagal mengubah pemanasan', text2: error.message});
    return false;
  }
};

// Simpan session baru via PUT
export const createWhatsAppSession = async (params = {}) => {
  return new Promise(resolve => {
    $axios
      .put(sessionUrl, params)
      .then(result => {
        const data = result.data;
        if (data.error) {
          Toast.show({type: 'error', text1: 'Error', text2: data.message});
          return resolve(false);
        }
        return resolve(data.data?.[0] || null);
      })
      .catch(e => {
        Toast.show({type: 'error', text1: 'Error', text2: e.message});
        return resolve(false);
      });
  });
};

// Hapus session WhatsApp secara permanen (auth state dan key).
// Kirim DELETE ke /whatsapp/session/destroy.
export const deleteWhatsAppSession = async (params = {}) => {
  return new Promise(resolve => {
    $axios
      .delete(`${whatsappUrl}/session/destroy`, {data: params})
      .then(result => {
        const data = result.data;
        if (data.error) {
          Toast.show({type: 'error', text1: 'Error', text2: data.message});
          return resolve(false);
        }
        return resolve(true);
      })
      .catch(e => {
        Toast.show({type: 'error', text1: 'Error', text2: e.message});
        return resolve(false);
      });
  });
};
