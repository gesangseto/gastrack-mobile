import React from 'react';
import {act, create} from 'react-test-renderer';
import Screen from '../src/screens/MessageTemplate/MessageTemplateEdit';
import {getListTemplateVariable} from '../src/resource/MessageTemplate';
jest.mock('@react-navigation/native', () => ({useFocusEffect: cb => require('react').useEffect(cb, [cb])}));
jest.mock('../src/layouts/Header', () => 'Header');
jest.mock('../src/config/RootNavigation', () => ({}));
jest.mock('../src/components/InputText', () => 'InputText');
jest.mock('../src/components/LoadingButton', () => 'LoadingButton');
jest.mock('../src/resource/MessageTemplate', () => ({getListTemplateVariable: jest.fn()}));
test('editor requests only variables for the current trigger', async () => {
  getListTemplateVariable.mockImplementation(async ({for_trigger}) =>
    [{key: for_trigger === 'request_payment' ? 'amount' : 'quantity'}]);
  const form = trigger_event => <Screen route={{params: {item: {trigger_event}}}} />;
  let view;
  await act(async () => {view = create(form('request_payment'));});
  expect(getListTemplateVariable).toHaveBeenCalledWith({for_trigger: 'request_payment'}, false);
  const text = () => JSON.stringify(view.toJSON(), ['children']);
  expect(text()).toContain('{{amount}}');
  await act(async () => view.update(form('item_request')));
  expect(text()).not.toContain('{{amount}}');
  expect(text()).toContain('{{quantity}}');
  await act(async () => view.unmount());
});
