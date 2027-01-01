import React from 'react';
import {act, create} from 'react-test-renderer';
import {FlatList} from 'react-native';
import PaymentTab from '../src/screens/Payment/PaymentTab';
import {getPaymentSummaryList, getPaymentHistory} from '../src/resource/Payment';

jest.mock('@react-native-vector-icons/lucide', () => 'Icon');
jest.mock('react-native-dropdown-picker', () => 'Dropdown');
jest.mock('react-native-toast-message', () => ({show: jest.fn()}));
jest.mock('../src/config/RootNavigation', () => ({}));
jest.mock('../src/components/InputText', () => 'Input');
jest.mock('../src/components/SegmentedTabs', () => 'Tabs');
jest.mock('../src/components/BlastCustomerPicker', () => 'Blast');
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: cb => require('react').useEffect(() => {
    if (mockFocused) return cb();
  }, [cb, mockFocused]),
}));
jest.mock('../src/store/sessionStore', () => ({
  useSessionStore: Object.assign(selector => selector(mockStore), {
    getState: () => mockStore,
  }),
}));
jest.mock('../src/resource/Payment', () => ({
  getPaymentSummaryList: jest.fn(),
  getPaymentHistory: jest.fn(),
  invoiceInQueue: status => status === 'queued',
  sendInvoiceBlast: async () => ({rows: [{status: 'queued'}]}),
}));

const mockStore = {
  sessionList: [{id: 1}, {id: 2}],
  initSessionListFromCache: jest.fn(),
  fetchSessionList: jest.fn(),
};
let view, mockFocused;
const props = type => view.root.findByType(type).props;
const refresh = () => props(FlatList).refreshControl.props;
const bills = (customer_name, invoice_status) => [
  {customer_name, invoice_status, remaining_amount: 1, customer_id: 11},
];

beforeEach(async () => {
  jest.useFakeTimers();
  mockFocused = true;
  mockStore.selectedSession = mockStore.sessionList[0];
  getPaymentSummaryList.mockReset().mockResolvedValue(bills('A'));
  getPaymentHistory.mockReset().mockResolvedValue([]);
  await act(async () => {view = create(<PaymentTab />);});
});
afterEach(async () => {
  await act(async () => view.unmount());
  jest.useRealTimers();
});

test('late post-blast reload cannot replace another session’s bills or history', async () => {
  await act(async () => props('Dropdown').onChangeValue(1));
  const old = Promise.withResolvers();
  getPaymentSummaryList.mockReturnValueOnce(old.promise).mockResolvedValue(bills('B'));
  getPaymentHistory.mockResolvedValueOnce([{id: 1}]).mockResolvedValue([{id: 2}]);
  await act(async () => props('Blast').onConfirm([11]));
  expect(getPaymentHistory).toHaveBeenCalledTimes(2);
  mockStore.selectedSession = mockStore.sessionList[1];
  await act(async () => view.update(<PaymentTab />));
  await act(async () => props('Dropdown').onChangeValue(2));
  await act(async () => old.resolve(bills('late A')));
  expect(props(FlatList).data).toEqual(bills('B'));
  await act(async () => props('Tabs').onChange('Riwayat'));
  expect(props(FlatList).data).toEqual([{id: 2}]);
});

test.each(['focus', 'poll'])('late %s cannot replace manual refresh', async source => {
  const status = source === 'poll' ? 'queued' : undefined;
  const old = Promise.withResolvers();
  getPaymentSummaryList.mockResolvedValueOnce(bills('A', status))
    .mockReturnValueOnce(old.promise).mockResolvedValue(bills('fresh', status));
  await act(async () => props('Dropdown').onChangeValue(1));
  if (source === 'poll') {
    await act(async () => jest.advanceTimersByTime(5000));
  } else {
    mockFocused = false;
    await act(async () => view.update(<PaymentTab />));
    mockFocused = true;
    await act(async () => view.update(<PaymentTab />));
  }
  expect(getPaymentSummaryList).toHaveBeenCalledTimes(2);
  await act(async () => refresh().onRefresh());
  await act(async () => old.resolve(bills('stale', status)));
  expect(props(FlatList).data).toEqual(bills('fresh', status));
});

test('refresh indicator waits for history and ignores superseded completion', async () => {
  await act(async () => props('Dropdown').onChangeValue(1));
  const first = Promise.withResolvers();
  const second = Promise.withResolvers();
  getPaymentHistory.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
  await act(async () => {refresh().onRefresh();});
  await act(async () => {refresh().onRefresh();});
  await act(async () => first.resolve([]));
  expect(refresh().refreshing).toBe(true);
  await act(async () => second.resolve([]));
  expect(refresh().refreshing).toBe(false);
});
