import React from 'react';
import {act, create} from 'react-test-renderer';
import {FlatList, TextInput, TouchableOpacity} from 'react-native';
import Screen from '../src/screens/Notification/NotificationQueueView';
import {getListNotificationQueue} from '../src/resource/NotificationQueue';
jest.mock('@react-native-vector-icons/lucide', () => 'Icon');
jest.mock('../src/layouts/Header', () => 'Header');
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: cb => require('react').useEffect(cb, [cb]),
}));
jest.mock('../src/resource/NotificationQueue', () => ({
  getListNotificationQueue: jest.fn(),
  getNotificationQueueSummary: async () => [],
}));
test.each(['scheduled', 'manual'])('ignore stale %s queue response', async source => {
  jest.useFakeTimers();
  let view, resolve;
  const result = trigger_event => ({rows: [{id: 1, status: 'sent', payload: {trigger_event}}], total: 1});
  getListNotificationQueue.mockResolvedValueOnce(result('initial'))
    .mockReturnValueOnce(new Promise(done => {resolve = done;}))
    .mockResolvedValueOnce(result('latest'));
  try {
    await act(async () => {view = create(<Screen />);});
    const refresh = () => {view.root.findByType(FlatList).props.refreshControl.props.onRefresh();};
    if (source === 'scheduled') {
      await act(async () => jest.advanceTimersByTime(15000));
      await act(async () => refresh());
    } else {
      await act(async () => refresh());
      await act(async () => view.root.findAllByType(TouchableOpacity)[3].props.onPress());
      expect(getListNotificationQueue).toHaveBeenLastCalledWith(expect.objectContaining({status: 'sent'}));
    }
    const text = () => JSON.stringify(view.toJSON(), ['children']);
    expect(text()).toContain('latest');
    await act(async () => resolve(result('obsolete')));
    expect(text()).toContain('latest');
  } finally {
    await act(async () => view?.unmount());
    jest.useRealTimers();
  }
});

test('trigger, jadwal, pencarian dan refresh status antrean', async () => {
  jest.useFakeTimers();
  getListNotificationQueue.mockClear();
  let view;
  const row = {id: 1, payload: {trigger_event: 'item_packing'},
    next_attempt_at: '2027-01-01T00:00:00Z', status: 'pending'};
  getListNotificationQueue.mockResolvedValueOnce({rows: [row], total: 1})
    .mockResolvedValue({rows: [{...row, status: 'sent'}], total: 1});
  try {
    await act(async () => {view = create(<Screen />);});
    const json = () => JSON.stringify(view.toJSON(), ['children']);
    expect(json()).toContain('Jadwal');
    await act(async () => view.root.findByType(TextInput).props.onChangeText('packing'));
    expect(json()).toContain('item_packing');
    await act(async () => jest.advanceTimersByTime(15000));
    expect(getListNotificationQueue).toHaveBeenCalledTimes(2);
    expect(json()).not.toContain('Jadwal');
    expect(json()).toContain('item_packing');
  } finally {
    await act(async () => view?.unmount());
    jest.useRealTimers();
  }
});
