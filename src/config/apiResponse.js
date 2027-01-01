import Toast from 'react-native-toast-message';
import {getProfile, removeProfile, setProfile} from '../storage';

export const isSuperAdmin = id => id === 0 || id === '0';
// Ignore status requests started before a server-enforced lock.
export let expiryRevision = 0;

function denied(response) {
  const {message, status_code} = response?.data || {};
  const code = Number(status_code || response?.status);
  const expired = message === 'SUBSCRIPTION_EXPIRED';
  if (code !== 401 && !(code === 403 && expired)) return false;

  const profile = getProfile();
  if (!profile?.token || profile.token !== response.config?.headers?.token) return true;
  if (expired && isSuperAdmin(profile.id)) return true;
  if (code === 401 || profile.subscription?.active === true) {
    removeProfile();
    Toast.show({type: 'error', text1: String(code), text2: message});
  } else {
    expiryRevision++;
    if (profile.subscription?.active !== false) {
      setProfile({...profile, subscription: {active: false}});
    }
  }
  return true;
}

export function handleResponse(response) {
  if (!denied(response)) return response;
  const error = new Error(response.data?.message || 'Unauthorized');
  error.response = response;
  throw error;
}

export function handleError(error) {
  denied(error.response);
  throw error;
}
