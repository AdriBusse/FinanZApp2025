import React from 'react';
import {
  FlatList,
  StyleSheet,
  TextInput,
  TouchableOpacity,
} from 'react-native';
import renderer from 'react-test-renderer';
import { useQuery } from '@apollo/client/react';
import FormBottomSheet from '../src/components/FormBottomSheet';
import CreateExpenseTransactionSheet from '../src/components/organisms/expenses/CreateExpenseTransactionSheet';
import { GET_EXPENSE_CATEGORIES_BY_USAGE } from '../src/queries/GetExpenseCategories';

const mockNavigate = jest.fn();

jest.mock('@apollo/client/react', () => ({ useQuery: jest.fn() }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
}));

beforeEach(() => {
  mockNavigate.mockClear();
  jest.mocked(useQuery).mockReset();
});

const categories = [
  'Groceries',
  'Transport',
  'Dining',
  'Bills',
  'Health',
  'Gifts',
].map((name, index) => ({
  id: String(index + 1),
  name,
  icon: 'tag',
  color: '#22c55e',
}));

test('shows five ranked shortcuts and submits a category picked from More', async () => {
  jest.mocked(useQuery).mockReturnValue({
    data: { getExpenseCategories: categories },
    loading: true,
  } as ReturnType<typeof useQuery>);
  const onCreate = jest.fn();
  const onClose = jest.fn();
  let component!: renderer.ReactTestRenderer;

  await renderer.act(async () => {
    component = renderer.create(
      <CreateExpenseTransactionSheet
        open
        onClose={onClose}
        onCreate={onCreate}
      />,
    );
  });
  expect(useQuery).toHaveBeenCalledWith(GET_EXPENSE_CATEGORIES_BY_USAGE, {
    skip: false,
    fetchPolicy: 'cache-and-network',
  });
  const tiles = () =>
    component.root
      .findAllByType(TouchableOpacity)
      .filter(tile => tile.props.accessibilityLabel);
  expect(tiles().map(tile => tile.props.accessibilityLabel)).toEqual([
    ...categories.slice(0, 5).map(category => category.name),
    'All categories',
  ]);

  renderer.act(() => tiles()[0].props.onPress());
  expect(tiles()[0].props.accessibilityState.selected).toBe(true);
  renderer.act(() => tiles()[5].props.onPress());
  const list = component.root.findByType(FlatList);
  expect(
    list.props.data.map((category: { name: string }) => category.name),
  ).toEqual(['No category', ...categories.map(category => category.name)]);
  renderer.act(() => {
    list.props.renderItem({ item: categories[5] }).props.onPress();
  });
  expect(tiles()[0].props.accessibilityState.selected).toBe(false);
  expect(tiles()[5].props.accessibilityLabel).toBe(
    'All categories, selected Gifts',
  );

  const [amount, title] = component.root.findAllByType(TextInput);
  renderer.act(() => {
    amount.props.onChangeText('12.50');
    title.props.onChangeText('Birthday gift');
  });
  await renderer.act(async () => {
    await component.root.findByType(FormBottomSheet).props.onSubmit();
  });
  expect(onCreate).toHaveBeenCalledWith(
    12.5,
    'Birthday gift',
    '6',
    expect.any(Number),
    false,
  );
  renderer.act(() => component.unmount());
});

test('shows five plus tiles on an empty account and navigates to CreateCategory', async () => {
  jest.mocked(useQuery).mockReturnValue({
    data: { getExpenseCategories: [] },
    loading: false,
  } as ReturnType<typeof useQuery>);
  const onClose = jest.fn();
  let component!: renderer.ReactTestRenderer;

  await renderer.act(async () => {
    component = renderer.create(
      <CreateExpenseTransactionSheet open onClose={onClose} />,
    );
  });

  const tiles = component.root
    .findAllByType(TouchableOpacity)
    .filter(tile => tile.props.accessibilityLabel);
  expect(tiles.map(tile => tile.props.accessibilityLabel)).toEqual([
    'Create category',
    'Create category',
    'Create category',
    'Create category',
    'Create category',
    'All categories',
  ]);

  renderer.act(() => tiles[0].props.onPress());
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(mockNavigate).toHaveBeenCalledWith('CreateCategory');
  renderer.act(() => component.unmount());
});

test('fills empty slots with plus tiles when fewer than five categories exist', async () => {
  jest.mocked(useQuery).mockReturnValue({
    data: { getExpenseCategories: categories.slice(0, 2) },
    loading: false,
  } as ReturnType<typeof useQuery>);
  const onClose = jest.fn();
  let component!: renderer.ReactTestRenderer;

  await renderer.act(async () => {
    component = renderer.create(
      <CreateExpenseTransactionSheet open onClose={onClose} />,
    );
  });

  const tiles = component.root
    .findAllByType(TouchableOpacity)
    .filter(tile => tile.props.accessibilityLabel);
  expect(tiles.map(tile => tile.props.accessibilityLabel)).toEqual([
    'Groceries',
    'Transport',
    'Create category',
    'Create category',
    'Create category',
    'All categories',
  ]);

  renderer.act(() => tiles[2].props.onPress());
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(mockNavigate).toHaveBeenCalledWith('CreateCategory');
  renderer.act(() => component.unmount());
});

test('does not show plus tiles while initial category query is still loading without cache', async () => {
  jest.mocked(useQuery).mockReturnValue({
    data: undefined,
    loading: true,
  } as ReturnType<typeof useQuery>);
  let component!: renderer.ReactTestRenderer;

  await renderer.act(async () => {
    component = renderer.create(
      <CreateExpenseTransactionSheet open onClose={jest.fn()} />,
    );
  });

  const tiles = component.root
    .findAllByType(TouchableOpacity)
    .filter(tile => tile.props.accessibilityLabel);
  expect(tiles.map(tile => tile.props.accessibilityLabel)).toEqual([
    'All categories',
  ]);
  renderer.act(() => component.unmount());
});

test('shows a glowing border on amount and title inputs while focused', async () => {
  jest.mocked(useQuery).mockReturnValue({
    data: { getExpenseCategories: [] },
    loading: false,
  } as ReturnType<typeof useQuery>);
  let component!: renderer.ReactTestRenderer;

  await renderer.act(async () => {
    component = renderer.create(
      <CreateExpenseTransactionSheet open onClose={jest.fn()} />,
    );
  });

  const [amountInput, titleInput] = component.root.findAllByType(TextInput);
  const getStyle = (testID: string) =>
    StyleSheet.flatten(component.root.findByProps({ testID }).props.style);

  expect(getStyle('amount-input-container').borderColor).toBe('transparent');
  expect(getStyle('title-input-container').borderColor).toBe('transparent');

  renderer.act(() => amountInput.props.onFocus());
  expect(getStyle('amount-input-container')).toMatchObject({
    borderColor: '#60a5fa',
    boxShadow: expect.any(String),
  });
  expect(getStyle('title-input-container').borderColor).toBe('transparent');

  renderer.act(() => {
    amountInput.props.onBlur();
    titleInput.props.onFocus();
  });
  expect(getStyle('amount-input-container').borderColor).toBe('transparent');
  expect(getStyle('title-input-container')).toMatchObject({
    borderColor: '#60a5fa',
    boxShadow: expect.any(String),
  });

  renderer.act(() => titleInput.props.onBlur());
  expect(getStyle('title-input-container').borderColor).toBe('transparent');
  renderer.act(() => component.unmount());
});
