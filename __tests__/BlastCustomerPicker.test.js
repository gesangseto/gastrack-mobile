import React from 'react';
import {FlatList, TextInput} from 'react-native';
import {act, create} from 'react-test-renderer';
import BlastCustomerPicker from '../src/components/BlastCustomerPicker';
import SegmentedTabs from '../src/components/SegmentedTabs';
import LoadingButton from '../src/components/LoadingButton';

jest.mock('@react-native-vector-icons/lucide', () => 'Icon');

test('checklist memisahkan invoice sukses per nominal, dan memilih sesuai filter', () => {
  const rows = [
    {customer_id: 1, customer_name: 'Ana', remaining_amount: 50},
    {customer_id: 2, customer_name: 'Budi', remaining_amount: 50, invoice_sent_at: '2026-12-20', invoice_sent_amount: '50.00', invoice_status: 'failed'},
    {customer_id: 3, customer_name: 'Cici', remaining_amount: 30, invoice_sent_at: '2026-12-20', invoice_sent_amount: 50},
    {customer_id: 4, customer_name: 'Dian', remaining_amount: 20, invoice_sent_at: '2026-12-20'},
  ];
  const confirm = jest.fn();
  let view;
  act(() => { view = create(<BlastCustomerPicker visible customers={rows} onConfirm={confirm} />); });
  const list = () => view.root.findByType(FlatList).props;
  const visibleIds = () => list().data.map(c => c.customer_id);
  const send = () => view.root.findByType(LoadingButton).props;
  expect(visibleIds()).toEqual([1, 3]);
  act(() => list().renderItem({item: rows[0]}).props.onPress());
  act(() => view.root.findByType(SegmentedTabs).props.onChange('sent'));
  expect(visibleIds()).toEqual([2, 4]);
  expect(send().disabled).toBe(true);
  act(() => view.root.findByType(TextInput).props.onChangeText('budi'));
  expect(visibleIds()).toEqual([2]);
  act(() => list().renderItem({item: rows[1]}).props.onPress());
  act(() => send().onPress());
  expect(confirm).toHaveBeenCalledWith([2]);
  act(() => view.unmount());
});
