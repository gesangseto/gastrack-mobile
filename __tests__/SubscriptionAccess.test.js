import React from 'react';
import {act, create} from 'react-test-renderer';
import {Alert, AppState, TouchableOpacity} from 'react-native';
import {getProfile, getSysConfig, removeProfile, setProfile, setSysConfig} from '../src/storage';

jest.mock('expo/virtual/env', () => ({env: {}}));
jest.mock('@react-navigation/native-stack', () => ({
  createNativeStackNavigator: () => ({Navigator: 'Navigator', Screen: 'Screen'}),
}));
jest.mock('../src/resource/Configuration', () => ({fetchSysConfig: jest.fn().mockResolvedValue(null)}));
jest.mock('../src/resource/Subscription', () => ({getSubscriptionStatus: jest.fn()}));
// Isolate native screens, inspect routes available to stack actions.
for (const path of require('fs').readFileSync(require.resolve('../src/config/Router'), 'utf8')
  .matchAll(/from '(\.\.\/screens\/[^']+)'/g)) {
  jest.doMock(path[1].replace('../screens/', '../src/screens/'), () => 'Page');
}
jest.mock('@react-native-vector-icons/lucide', () => 'Icon');
jest.mock('../src/resource/Login', () => ({...jest.requireActual('../src/resource/Login'), loginSeller: jest.fn()}));
const Router = require('../src/config/Router').default;
const LoginView = jest.requireActual('../src/screens/LoginView').default;
const {loginSeller} = require('../src/resource/Login');
const {getSubscriptionStatus} = require('../src/resource/Subscription');
let tree;
const routes = () => tree.root.findAllByType('Screen').map(screen => screen.props.name);
const active = () => ({active: true, end_date: new Date(Date.now() + 1500).toISOString()});
async function mount(id = 12) {
  setProfile({id, token: 'session', subscription: active()});
  await act(async () => {tree = create(<Router />);});
}
beforeEach(() => {
  jest.useFakeTimers();
  getSubscriptionStatus.mockReset().mockResolvedValue(null);
});
afterEach(() => {
  act(() => tree.unmount());
  removeProfile();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test.each([0, '0'])('Super Admin %p keeps access without polling', async id => {
  await mount(id);
  act(() => jest.advanceTimersByTime(60000));
  expect(routes()).toContain('TabView');
  expect(getSubscriptionStatus).not.toHaveBeenCalled();
});

test('forms wait for config and ignore previous session responses', async () => {
  const {fetchSysConfig} = require('../src/resource/Configuration');
  let finish;
  fetchSysConfig.mockReturnValueOnce(new Promise(resolve => {finish = resolve;}));
  await mount();
  expect(routes()).not.toContain('TabView');
  fetchSysConfig.mockResolvedValueOnce({country: 'new'});
  await act(async () => {setProfile({id: 12, token: 'new', subscription: active()});});
  await act(async () => {finish({country: 'old'});});
  expect(getSysConfig()).toEqual({country: 'new'});
  expect(routes()).toContain('TabView');
});

test('failed bootstrap cannot reuse stale server config', async () => {
  setSysConfig({country: 'old'});
  await mount();
  expect(getSysConfig()?.country).toBeUndefined();
  expect(routes()).toContain('TabView');
});

test('resume after expiry logs out before refreshing', async () => {
  const listener = jest.spyOn(AppState, 'addEventListener');
  await mount();
  jest.setSystemTime(Date.now() + 2000);
  await act(async () => {listener.mock.calls.at(-1)[1]('active');});
  expect(routes()).toEqual(['LoginView']);
  expect(getSubscriptionStatus).toHaveBeenCalledTimes(1);
});

test('deadline logs out offline, expired login stays restricted until renewal', async () => {
  const listener = jest.spyOn(AppState, 'addEventListener');
  await mount();
  expect(routes()).toContain('PaymentCustomerDetail');
  act(() => jest.advanceTimersByTime(1500));
  expect(routes()).toEqual(['LoginView']);
  expect(getProfile()).toBeNull();
  getSubscriptionStatus.mockResolvedValue({active: false});
  await act(async () => {
    setProfile({id: 12, token: 'fresh', subscription: {active: false}});
  });
  expect(routes()).toEqual(['SubscriptionView']);
  const resume = listener.mock.calls.at(-1)[1];
  getSubscriptionStatus.mockResolvedValueOnce(active());
  await act(async () => {
    resume('active');
    resume('active');
  });
  expect(getSubscriptionStatus).toHaveBeenCalledTimes(3);
  expect(routes()).toContain('TabView');
  act(() => jest.advanceTimersByTime(1500));
  expect(routes()).toEqual(['LoginView']);
});

test('expired login submits once and ignores old HTTP 401 and pending status', async () => {
  let finish;
  getSubscriptionStatus.mockReturnValueOnce(new Promise(resolve => {finish = resolve;}));
  await mount();
  act(() => jest.advanceTimersByTime(1500));
  const replace = jest.fn();
  let login;
  act(() => {login = create(<LoginView navigation={{replace}} />);});
  const field = placeholder => login.root.findByProps({placeholder}).props;
  act(() => {
    field('Username').onChangeText('admin');
    field('Password').onChangeText('test');
  });
  loginSeller.mockResolvedValue({id: 12, token: 'fresh', subscription: {active: false}});
  await act(async () => {
    const submit = field('Password').onSubmitEditing;
    await Promise.all([submit(), submit()]);
    finish(active());
  });
  act(() => login.unmount());
  const {handleError} = require('../src/config/apiResponse');
  const response = {status: 401, config: {headers: {token: 'session'}}};
  expect(() => handleError(Object.assign(new Error('late'), {response}))).toThrow('late');
  expect(loginSeller).toHaveBeenCalledTimes(1);
  expect(replace).not.toHaveBeenCalled();
  expect(getProfile().token).toBe('fresh');
  expect(routes()).toEqual(['SubscriptionView']);
});

test('inactive server status logs out previously active session', async () => {
  getSubscriptionStatus.mockResolvedValueOnce({active: false});
  await mount();
  expect(routes()).toEqual(['LoginView']);
});

jest.mock('react-native-device-info', () => ({getBrand: () => '', getModel: () => ''}));
jest.mock('react-native-toast-message', () => ({show: jest.fn()}));
jest.mock('../src/config/RootNavigation', () => ({navigateReplace: jest.fn()}));

jest.mock('@react-navigation/native', () => ({useFocusEffect: jest.fn()}));
jest.mock('../src/layouts/Header', () => 'Header');

test('Settings logout clears session before backend replies', async () => {
  const {LogoutButton} = jest.requireActual('../src/screens/Settings/SettingsView');
  const client = require('../src/config/Api').default;
  const adapter = jest.fn(() => new Promise(() => {}));
  const previous = client.defaults.adapter;
  client.defaults.adapter = adapter;
  try {
    setProfile({token: 'session'});
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    act(() => {tree = create(<LogoutButton />);});
    tree.root.findByType(TouchableOpacity).props.onPress();
    act(() => {alert.mock.calls[0][2][1].onPress();});
    expect(getProfile()).toBeNull();
    setProfile({token: 'new'});
    await act(async () => {});
    expect(adapter.mock.calls[0][0].headers.token).toBe('session');
  } finally {
    client.defaults.adapter = previous;
  }
});

describe.each(['Api', 'Api.web'])('%s', name => {
  const client = require(`../src/config/${name}`).default;
  const respond = (status_code, message) => client.get('/protected', {
    adapter: async config => ({config, data: {status_code, message}}),
  }).catch(error => error.response);
  test('logout preserves captured token after new login', async () => {
    await mount();
    const {config} = await client.post('/api/v1/authentication/logout', {}, {
      headers: {token: 'old'}, adapter: async request => ({config: request}),
    });
    expect(config.headers.token).toBe('old');
  });
  test('only status GET is passive', async () => {
    await mount();
    const headers = async (method, url) => (await client.request({
      method, url, adapter: async config => ({config}),
    })).config.headers;
    const url = '/api/v1/subscription/status';
    expect(await headers('get', url)).toMatchObject({'X-Subscription-Passive': '1', token: 'session'});
    expect((await headers('post', url))['X-Subscription-Passive']).toBeUndefined();
    expect((await headers('get', '/protected'))['X-Subscription-Passive']).toBeUndefined();
  });
  test('401 expires old token', async () => {
    await mount();
    await act(async () => {await respond('401', 'SUBSCRIPTION_EXPIRED');});
    expect(routes()).toEqual(['LoginView']);
  });
  test('403 logs out previously active admin', async () => {
    await mount();
    await act(async () => {await respond(403, 'SUBSCRIPTION_EXPIRED');});
    expect(routes()).toEqual(['LoginView']);
  });
  test('403 keeps inactive login restricted without stale unlock', async () => {
    let finish;
    getSubscriptionStatus.mockReturnValueOnce(new Promise(resolve => {finish = resolve;}));
    setProfile({id: 12, token: 'session', subscription: {active: false}});
    await act(async () => {tree = create(<Router />);});
    await act(async () => {await respond(403, 'SUBSCRIPTION_EXPIRED');});
    expect(getProfile()?.token).toBe('session');
    expect(routes()).toEqual(['SubscriptionView']);
    await act(async () => {finish(active());});
    expect(routes()).toEqual(['SubscriptionView']);
    expect(getSubscriptionStatus).toHaveBeenCalledTimes(1);
    await act(async () => {await respond(401, 'Unauthorized');});
    expect(routes()).toEqual(['LoginView']);
  });
});
