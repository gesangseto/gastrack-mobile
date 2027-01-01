import {createContext, useCallback, useEffect, useRef} from 'react';
import {AppState} from 'react-native';
import {useMMKVObject} from 'react-native-mmkv';
import {expiryRevision, isSuperAdmin} from './config/apiResponse';
import {getProfile, removeProfile, setProfile, storage} from './storage';
import {getSubscriptionStatus} from './resource/Subscription';

export const SubscriptionContext = createContext(null);

// Only a previously active session must sign in again at its deadline.
function currentSession(token) {
  const current = getProfile();
  if (!token || current?.token !== token || isSuperAdmin(current.id)) return;
  const status = current.subscription;
  if (status?.active && Date.parse(status.end_date) <= Date.now()) {
    removeProfile();
    return;
  }
  return current;
}

export function useSubscriptionAccess() {
  const [profile] = useMMKVObject('profile', storage);
  const {id, token, subscription: status} = profile || {};
  const admin = !!profile && !isSuperAdmin(id);
  const pending = useRef(null);
  const refresh = useCallback(() => {
    if (!currentSession(token)) return;
    if (pending.current?.token === token) return pending.current.promise;
    const revision = expiryRevision;
    const request = {token};
    pending.current = request;
    request.promise = getSubscriptionStatus().then(next => {
      if (pending.current !== request) return;
      pending.current = null;
      const current = currentSession(token);
      if (!next || !current || revision !== expiryRevision) return;
      if (current.subscription?.active && next.active === false) {
        removeProfile();
      } else {
        setProfile({...current, subscription: next});
      }
    });
    return request.promise;
  }, [token]);

  useEffect(() => {
    if (!admin) return;
    refresh();
    const timer = setInterval(refresh, 60000);
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => {
      pending.current = null;
      listener.remove();
      clearInterval(timer);
    };
  }, [admin, refresh]);

  const end = status?.active ? Date.parse(status.end_date) : NaN;
  useEffect(() => {
    if (!admin || !Number.isFinite(end)) return;
    let timer;
    function check() {
      const delay = end - Date.now();
      if (delay <= 0) currentSession(token);
      else timer = setTimeout(check, Math.min(delay, 2147483647));
    }
    check();
    return () => clearTimeout(timer);
  }, [admin, end, token]);
  return {profile, status, locked: admin && !(end > Date.now()), refresh};
}
