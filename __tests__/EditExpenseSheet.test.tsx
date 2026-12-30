import React from 'react';
import { TextInput } from 'react-native';
import renderer from 'react-test-renderer';
import { print } from 'graphql';
import FormBottomSheet from '../src/components/FormBottomSheet';
import EditExpenseSheet from '../src/components/organisms/expenses/EditExpenseSheet';
import { GETEXPENSE } from '../src/queries/GetExpense';

const mockUpdateExpense = jest.fn();

jest.mock('../src/hooks/useExpenses', () => ({
  useExpenses: () => ({
    updateExpense: mockUpdateExpense,
  }),
}));

beforeEach(() => {
  mockUpdateExpense.mockReset();
  mockUpdateExpense.mockResolvedValue(undefined);
});

test('GETEXPENSE queries spendingLimit and monthlyRecurring', () => {
  const queryText = print(GETEXPENSE);
  expect(queryText).toContain('spendingLimit');
  expect(queryText).toContain('monthlyRecurring');
});

test('loads existing spendingLimit and submits updated spendingLimit (including comma decimals and clearing)', async () => {
  const onUpdate = jest.fn().mockResolvedValue(undefined);
  const onClose = jest.fn();
  const expense = {
    id: 'exp-1',
    title: 'Groceries',
    currency: '€',
    archived: false,
    monthlyRecurring: true,
    spendingLimit: 300,
  };
  let component!: renderer.ReactTestRenderer;

  await renderer.act(async () => {
    component = renderer.create(
      <EditExpenseSheet
        open
        onClose={onClose}
        onUpdate={onUpdate}
        expense={expense}
      />,
    );
  });

  const getLimitInput = () =>
    component.root
      .findAllByType(TextInput)
      .find(input => input.props.placeholder === 'e.g. 300')!;

  expect(getLimitInput().props.value).toBe('300');

  // Update spending limit with comma decimal
  renderer.act(() => {
    getLimitInput().props.onChangeText('450,4');
  });

  await renderer.act(async () => {
    await component.root.findByType(FormBottomSheet).props.onSubmit();
  });

  expect(mockUpdateExpense).toHaveBeenCalledWith(
    'exp-1',
    'Groceries',
    '€',
    false,
    true,
    450,
  );
  expect(onUpdate).toHaveBeenCalledTimes(1);
  expect(onClose).toHaveBeenCalledTimes(1);

  // Clear spending limit -> submits null
  renderer.act(() => {
    getLimitInput().props.onChangeText('');
  });
  await renderer.act(async () => {
    await component.root.findByType(FormBottomSheet).props.onSubmit();
  });
  expect(mockUpdateExpense).toHaveBeenLastCalledWith(
    'exp-1',
    'Groceries',
    '€',
    false,
    true,
    null,
  );

  renderer.act(() => component.unmount());
});
