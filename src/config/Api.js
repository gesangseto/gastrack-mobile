import axios from 'axios';
import DeviceInfo from 'react-native-device-info';
import {handleResponse, handleError} from './apiResponse';
import {getEndpoint, getProfile} from '../storage';

const generateToken = () => {
  let profile = getProfile();
  // Token berasal dari respons login Backend (sys_authentication).
  // Tanpa token → string kosong (request akan ditolak backend dengan 401).
  return profile?.token || 'ax771p65T5CykAeTWXD4Js0pLr2lyDSz';
};

const $axios = axios.create();
$axios.defaults.timeout = 60000;
$axios.interceptors.request.use(
  config => {
    let url = getEndpoint();
    let deviceProfile = `Android App: ${DeviceInfo.getBrand()}, ${DeviceInfo.getModel()}`;
    config.baseURL = url;
    config.headers = {
      ...config.headers, // ini penting agar header khusus per request tidak tertimpa
      token: config.headers.token || generateToken(),
      'User-Type': deviceProfile,
    };

    if (config.method === 'get' && config.url === '/api/v1/subscription/status') {
      config.headers['X-Subscription-Passive'] = '1';
    }
    return config;
  },
  error => {
    return Promise.reject(error);
  },
);

$axios.interceptors.response.use(handleResponse, handleError);

export default $axios;
