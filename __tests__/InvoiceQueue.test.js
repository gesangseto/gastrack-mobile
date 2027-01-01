import api from '../src/config/Api';
import Toast from 'react-native-toast-message';
import {sendInvoice} from '../src/resource/Payment';
jest.mock('../src/config/Api', () => ({post: jest.fn()}));
jest.mock('../src/storage', () => ({}));
jest.mock('react-native-toast-message', () => ({show: jest.fn()}));
test.each(['queued', 'skipped', 'processing'])('invoice %s is not sent', async status => {
  Toast.show.mockClear();
  api.post.mockResolvedValue({data: {data: [{status}], message: 'info'}});
  const result = await sendInvoice({}, false);
  expect(Toast.show).not.toHaveBeenCalled();
  expect(result.status).toBe(status);
  expect(result.message).toBe('info');
});
test('empty response is not a successful send', async () => {
  api.post.mockResolvedValue({data: {data: []}});
  expect((await sendInvoice({}, false)).error).toBe(true);
});
