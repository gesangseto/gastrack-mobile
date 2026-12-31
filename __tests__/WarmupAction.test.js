import React from 'react';
import {act, create} from 'react-test-renderer';
import {TouchableOpacity} from 'react-native';
import WarmupAction from '../src/screens/Notification/WarmupAction';
import {setWarmupSkipped} from '../src/resource/Whatsapp';
import LoadingButton from '../src/components/LoadingButton';
jest.mock('../src/resource/Whatsapp', () => ({
  setWarmupSkipped: jest.fn(async () => true),
}));
jest.mock('@react-native-vector-icons/lucide', () => 'Icon');
test('non-admin confirms skip once; restore and eligibility', async () => {
  const status = {
    warmup_skipped: false,
    warmup_ceiling: 100,
    connected: true,
    phone_number: '62811111111:1@s.whatsapp.net',
    warmup_started_on: '2026-12-31',
    warmup_complete: false,
  };
  const refresh = jest.fn();
  const render = extra => (
    <WarmupAction status={{...status, ...extra}} refresh={refresh} />
  );
  let tree;
  await act(async () => {
    tree = create(render({}));
  });
  const press = () =>
    tree.root.findAllByType(TouchableOpacity)[0].props.onPress();
  const button = () => tree.root.findByType(LoadingButton).props;
  await act(async () => press());
  expect(button().disabled).toBe(true);
  await act(async () =>
    tree.root.findByProps({accessibilityRole: 'checkbox'}).props.onPress(),
  );
  expect(button().disabled).toBe(false);
  await act(async () => {
    const save = button().onPress;
    await Promise.all([save(), save()]);
  });
  expect(setWarmupSkipped).toHaveBeenCalledTimes(1);
  expect(setWarmupSkipped).toHaveBeenCalledWith('62811111111', true);
  expect(refresh).toHaveBeenCalled();
  await act(async () =>
    tree.update(render({warmup_complete: true, warmup_skipped: true})),
  );
  await act(async () => press());
  await act(async () => button().onPress());
  expect(setWarmupSkipped).toHaveBeenLastCalledWith('62811111111', false);
  for (const extra of [{connected: false}, {warmup_complete: true}]) {
    await act(async () => tree.update(render(extra)));
    expect(tree.toJSON()).toBeNull();
  }
  await act(async () => tree.unmount());
});
