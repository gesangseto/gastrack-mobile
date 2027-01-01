import {remainingTime} from '../src/subscriptionTime';

test.each([
  ['2027-01-01T00:30:00+07:00', 1, '6 jam 15 menit'],
  ['2027-01-01T06:15:00+07:00', 1, '30 menit'],
  ['2027-01-01T06:44:45+07:00', 1, 'kurang dari 1 menit'],
  ['2027-01-01T06:45:00+07:00', 0, ''],
  ['2026-12-31T23:59:00+07:00', 1, '1 hari'],
  ['2026-12-30T06:45:00+07:00', 2, '2 hari'],
])('sisa subscription pada %s', (now, days, expected) => {
  const status = {end_date: '2026-12-31T23:45:00Z', days_remaining: days};
  expect(remainingTime(status, Date.parse(now))).toBe(expected);
});

test('recalculates rounded days without fetching a new status', () => {
  const status = {active: true, end_date: '2027-01-01T06:45:00+07:00', days_remaining: 8};
  const end = Date.parse(status.end_date);
  expect(remainingTime(status, end - 86400001)).toBe('2 hari');
  expect(remainingTime(status, end - 86400000)).toBe('1 hari');
  expect(remainingTime(status, Date.parse('2026-12-31T23:59:00+07:00'))).toBe('1 hari');
  expect(remainingTime(status, Date.parse('2027-01-01T00:00:00+07:00'))).toBe('6 jam 45 menit');
});

import React from 'react';
import {act, create} from 'react-test-renderer';
import SettingsView from '../src/screens/Settings/SettingsView';
import SubscriptionView from '../src/screens/Settings/SubscriptionView';
import {SubscriptionContext} from '../src/subscriptionAccess';

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: fn => require('react').useEffect(fn, [fn]),
}));
jest.mock('@react-native-vector-icons/lucide', () => 'Icon');
jest.mock('react-native-toast-message', () => ({}));
jest.mock('../src/config/RootNavigation', () => ({}));
jest.mock('../src/layouts/Header', () => 'Header');
jest.mock('../src/resource/Login', () => ({}));
jest.mock('../src/storage', () => ({getProfile: () => ({})}));
jest.mock('../src/resource/Subscription', () => ({

  getSubscriptionPlans: async () => [],
  getSubscriptionPayments: async () => [],
}));

test('mounted settings and detail stop showing active countdown at expiry', async () => {
  jest.useFakeTimers().setSystemTime(Date.parse('2027-01-01T06:44:00+07:00'));
  let tree;
  try {
    const status = {active: true, end_date: '2027-01-01T06:45:00+07:00', days_remaining: 1};
    await act(async () => {
      tree = create(
        <SubscriptionContext.Provider value={{status}}>
          <SettingsView inline />
          <SubscriptionView inline />
        </SubscriptionContext.Provider>,
      );
    });
    const text = () => JSON.stringify(tree.toJSON());
    expect(text()).toContain('Subscription Aktif');
    expect(text()).toContain('Subscription berakhir dalam 1 menit');
    act(() => jest.advanceTimersByTime(60000));
    expect(text()).not.toMatch(/Subscription Aktif|Subscription berakhir dalam|Segera perpanjang/);
    expect(text()).toContain('Subscription Tidak Aktif');
  } finally {
    act(() => tree?.unmount());
    jest.useRealTimers();
  }
});
