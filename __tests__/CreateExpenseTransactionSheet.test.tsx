import React from 'react';
import { FlatList, TextInput, TouchableOpacity } from 'react-native';
import renderer from 'react-test-renderer';
import { useQuery } from '@apollo/client/react';
import FormBottomSheet from '../src/components/FormBottomSheet';
import CreateExpenseTransactionSheet from '../src/components/organisms/expenses/CreateExpenseTransactionSheet';
import { GET_EXPENSE_CATEGORIES_BY_USAGE } from '../src/queries/GetExpenseCategories';

jest.mock('@apollo/client/react', () => ({ useQuery: jest.fn() }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn() }),
}));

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
