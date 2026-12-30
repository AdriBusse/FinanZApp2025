import React from 'react';
import { Text, TouchableOpacity } from 'react-native';
import renderer from 'react-test-renderer';
import Categories from '../src/screens/Categories';

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();
const mockUseExpenses = jest.fn();

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({
    navigate: mockNavigate,
    goBack: mockGoBack,
  }),
}));

jest.mock('../src/hooks/useExpenses', () => ({
  useExpenses: (...args: any[]) => mockUseExpenses(...args),
}));

beforeEach(() => {
  mockNavigate.mockReset();
  mockGoBack.mockReset();
  mockUseExpenses.mockReset();
});

const readText = (node: renderer.ReactTestInstance) => {
  const children = node.props.children;
  return Array.isArray(children) ? children.join('') : String(children ?? '');
};

test('renders cached categories without full-screen spinner during background refetch and navigates to edit on tap', () => {
  const categories = [
    { id: '1', name: 'Groceries', icon: 'tag', color: '#22c55e' },
    { id: '2', name: 'Transport', icon: 'car', color: '#3b82f6' },
  ];
  mockUseExpenses.mockReturnValue({
    categoriesQuery: {
      data: { getExpenseCategories: categories },
      loading: true,
      error: undefined,
      refetch: jest.fn().mockResolvedValue(undefined),
    },
    deleteCategory: jest.fn(),
  });

  let component!: renderer.ReactTestRenderer;
  renderer.act(() => {
    component = renderer.create(<Categories />);
  });

  const texts = component.root.findAllByType(Text).map(readText);
  expect(texts).toContain('Categories');
  expect(texts).toContain('2 categories');
  expect(texts).toContain('Groceries');
  expect(texts).toContain('Transport');

  const groceriesTile = component.root
    .findAllByType(TouchableOpacity)
    .find(btn =>
      btn.findAllByType(Text).some(node => readText(node) === 'Groceries'),
    );
  expect(groceriesTile).toBeDefined();
  renderer.act(() => groceriesTile!.props.onPress());
  expect(mockNavigate).toHaveBeenCalledWith('CreateCategory', {
    category: categories[0],
  });

  renderer.act(() => component.unmount());
});

test('shows empty state with Create Category button and direct FAB navigation', () => {
  mockUseExpenses.mockReturnValue({
    categoriesQuery: {
      data: { getExpenseCategories: [] },
      loading: false,
      error: undefined,
      refetch: jest.fn().mockResolvedValue(undefined),
    },
    deleteCategory: jest.fn(),
  });

  let component!: renderer.ReactTestRenderer;
  renderer.act(() => {
    component = renderer.create(<Categories />);
  });

  const texts = component.root.findAllByType(Text).map(readText);
  expect(texts).toContain('No categories yet');

  const fab = component.root.findByProps({
    accessibilityLabel: 'Create category',
  });
  renderer.act(() => fab.props.onPress());
  expect(mockNavigate).toHaveBeenCalledWith('CreateCategory');

  renderer.act(() => component.unmount());
});
