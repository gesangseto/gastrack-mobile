import React from 'react';
import {act, create} from 'react-test-renderer';
import Screen from '../src/screens/Notification/NotificationChannelEdit';
import {fetchWhatsAppQR, fetchWhatsAppStatus} from '../src/resource/Whatsapp';
jest.mock('@react-native-vector-icons/lucide', () => 'Icon');
jest.mock('../src/layouts/Header', () => 'Header');
jest.mock('../src/components/InputText', () => 'InputText');
jest.mock('../src/resource/NotificationChannel', () => ({}));
jest.mock('../src/resource/Whatsapp', () => ({
  fetchWhatsAppQR: jest.fn(),
  fetchWhatsAppStatus: jest.fn(),
}));
test.each([
  [{session_state: 'invalid'}, 0, 'Sesi WhatsApp tidak valid'],
  [{session_state: 'read_error'}, 0, 'Gagal membaca sesi'],
  [{connected: false, session_exists: true}, 0, 'Sesi tersimpan'],
  [false, 0, 'Gagal memuat status'],
  [{connected: true}, 0, 'WhatsApp terhubung.'],
  [{connected: false, session_exists: false}, 1, 'Scan QR'],
])('status %j', async (status, requests, text) => {
  fetchWhatsAppStatus.mockResolvedValue(status);
  fetchWhatsAppQR.mockClear().mockResolvedValue({qr_base64: 'test'});
  let view;
  await act(async () => {
    view = create(
      <Screen route={{params: {item: {code: 'default', status: 'Active'}}}} />,
    );
  });
  expect(fetchWhatsAppQR).toHaveBeenCalledTimes(requests);
  expect(JSON.stringify(view.toJSON())).toContain(text);
  act(() => view.unmount());
});
