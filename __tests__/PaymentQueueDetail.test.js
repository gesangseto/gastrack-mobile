import React from 'react';
import {act, create} from 'react-test-renderer';
import {TouchableOpacity} from 'react-native';
import Screen from '../src/screens/Payment/PaymentCustomerDetail';
import api from '../src/config/Api';
import Toast from 'react-native-toast-message';
jest.mock('@react-native-vector-icons/lucide', () => 'Icon');
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: cb => require('react').useEffect(
    () => mockFocused ? cb() : undefined, [cb, mockFocused],
  ),
}));
jest.mock('../src/config/RootNavigation', () => ({}));
jest.mock('../src/config/Api', () => ({get: jest.fn(), post: jest.fn()}));
jest.mock('../src/storage', () => ({}));
jest.mock('react-native-toast-message', () => ({show: jest.fn()}));
jest.mock('../src/layouts/Header', () => 'Header');
jest.mock('../src/helper/downloadInvoice', () => ({}));
jest.mock('../src/components/ImageThumbnail', () => 'ImageThumbnail');
jest.mock('../src/components/SegmentedTabs', () => 'SegmentedTabs');

let mockFocused = true;
const sendButton = view => view.root.findAllByType(TouchableOpacity)
  .find(node => node.props.onPress?.name === 'handleSendInvoice');

test('summary load blocks invoice button and handler', async () => {
  api.get.mockReturnValueOnce(new Promise(() => {})).mockResolvedValue({data: {data: []}});
  api.post.mockClear();
  let view;
  try {
    await act(async () => {
      view = create(<Screen route={{params: {customer_id: 11, session_id: 22}}} />);
    });
    const {disabled, onPress} = sendButton(view).props;
    await act(async () => onPress());
    expect(api.post).not.toHaveBeenCalled();
    expect(disabled).toBe(true);
  } finally {
    await act(async () => view?.unmount());
  }
});

test('late pre-blur summary cannot replace refocused invoice status', async () => {
  let resolve;
  api.get.mockReturnValueOnce(new Promise(done => {resolve = done;}))
    .mockResolvedValue({data: {data: []}});
  const screen = () => <Screen route={{params: {customer_id: 11, session_id: 22}}} />;
  let view;
  try {
    await act(async () => {view = create(screen());});
    mockFocused = false;
    await act(async () => view.update(screen()));
    mockFocused = true;
    api.get.mockResolvedValueOnce({data: {data: [{invoice_status: 'queued'}]}});
    await act(async () => view.update(screen()));
    expect(JSON.stringify(view.toJSON(), ['children'])).toContain('Sedang dikirim');
    await act(async () => resolve({data: {data: [{invoice_status: 'failed'}]}}));
    expect(sendButton(view).props.disabled).toBe(true);
  } finally {
    mockFocused = true;
    await act(async () => view?.unmount());
  }
});

test.each([
  ['queued', 'sent', 'Terkirim'],
  ['processing', 'failed', 'Gagal'],
  ['queued', 'skipped', 'Dilewati'],
  ['skipped', null, 'Belum terkirim'],
])('detail %s lalu %s', async (status, end, label) => {
  jest.useFakeTimers();
  Toast.show.mockClear();
  api.get.mockResolvedValue({data: {data: []}});
  const message = 'Pengiriman dijadwalkan mulai pukul 07:00 WIB.';
  api.post.mockResolvedValue({data: {data: [{status}], message}});
  let view;
  try {
    await act(async () => {
      view = create(<Screen route={{params: {customer_id: 11, session_id: 22}}} />);
    });
    const button = () => sendButton(view);
    const text = () => JSON.stringify(view.toJSON(), ['children']);
    await act(async () => button().props.onPress());
    expect(Toast.show).toHaveBeenCalledTimes(1);
    expect(Toast.show.mock.calls[0][0].type).toBe(end ? 'info' : 'error');
    if (end) {
      expect(Toast.show.mock.calls[0][0].text1).toBe(
        status === 'queued' ? 'Tagihan masuk antrean' : 'Sedang dikirim',
      );
      expect(Toast.show.mock.calls[0][0].text2).toBe(message);
    }
    expect(button().props.disabled).toBe(Boolean(end));
    if (end) {
      expect(text()).toContain('Sedang dikirim');
      api.get.mockResolvedValue({data: {data: [{invoice_status: end,
        invoice_sent_at: '2027-01-01T01:00:00Z', invoice_attempt_at: '2027-01-01T01:00:00Z',
        invoice_error: end === 'sent' ? null : 'alasan uji'}]}});
      await act(async () => jest.advanceTimersByTime(5000));
      expect(text()).not.toContain('Sedang dikirim');
      if (end !== 'sent') {expect(text()).toContain('alasan uji');}
    }
    expect(text()).toContain(label);
    expect(button().props.disabled).toBe(false);
  } finally {
    await act(async () => view?.unmount());
    jest.useRealTimers();
  }
});
