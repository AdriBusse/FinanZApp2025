import React from 'react';
import { Text, TextInput, TouchableOpacity } from 'react-native';
import renderer from 'react-test-renderer';
import ExpenseTemplates from '../src/screens/ExpenseTemplates';

const mockUseExpenses = jest.fn();

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: jest.fn() }),
}));

jest.mock('../src/hooks/useExpenses', () => ({
  useExpenses: (...args: any[]) => mockUseExpenses(...args),
}));

beforeEach(() => {
  mockUseExpenses.mockReset();
});

const readText = (node: renderer.ReactTestInstance) => {
  const children = node.props.children;
  return Array.isArray(children) ? children.join('') : String(children ?? '');
};

test('omits edit button on template rows and opens template details on press', async () => {
  const templates = [
    {
      id: 'tpl-1',
      describtion: 'Monthly Rent',
      amount: 950,
      category: { id: 'cat-1', name: 'Housing' },
    },
  ];
  mockUseExpenses.mockReturnValue({
    expenseTemplatesQuery: {
      data: {
        getExpenseTransactionTemplates: templates,
      },
      refetch: jest.fn().mockResolvedValue({
        data: { getExpenseTransactionTemplates: templates },
      }),
    },
    categoriesQuery: {
      data: {
        getExpenseCategories: [
          { id: 'cat-1', name: 'Housing', icon: 'home', color: '#3b82f6' },
        ],
      },
      refetch: jest.fn().mockResolvedValue({ data: {} }),
    },
    createTemplate: jest.fn(),
    updateTemplate: jest.fn(),
    deleteTemplate: jest.fn(),
  });

  let component!: renderer.ReactTestRenderer;
  await renderer.act(async () => {
    component = renderer.create(<ExpenseTemplates />);
  });

  const root = component.root;
  expect(
    root.findAllByProps({ accessibilityLabel: 'Edit template' }),
  ).toHaveLength(0);
  expect(root.findAllByProps({ accessibilityLabel: 'Edit' })).toHaveLength(0);

  const row = root
    .findAllByType(TouchableOpacity)
    .find(btn =>
      btn.findAllByType(Text).some(node => readText(node) === 'Monthly Rent'),
    );
  expect(row).toBeDefined();

  renderer.act(() => row!.props.onPress());

  const inputs = root.findAllByType(TextInput);
  expect(inputs.some(input => input.props.value === 'Monthly Rent')).toBe(true);
  expect(inputs.some(input => input.props.value === '950')).toBe(true);

  renderer.act(() => component.unmount());
});
