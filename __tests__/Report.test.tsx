import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import Report from '../src/screens/Report';
import ExpenseCategoryPieChart from '../src/components/organisms/expenses/ExpenseCategoryPieChart';
import ExpenseBarChart from '../src/components/organisms/expenses/ExpenseBarChart';

jest.mock('react-native-gifted-charts', () => {
  const ReactLib = require('react');
  return {
    BarChart: (props: any) => ReactLib.createElement('BarChart', props),
  };
});

// Mock useExpenses hook
jest.mock('../src/hooks/useExpenses', () => ({
  useExpenses: () => ({
    expensesQuery: {
      data: {
        getExpenses: [
          {
            id: 'exp-1',
            title: 'July Spending',
            currency: 'EUR',
            createdAt: '2026-07-01T10:00:00Z',
            transactions: [
              {
                id: 'tx-1',
                amount: 158.71,
                createdAt: '2026-07-05T12:00:00Z',
                describtion: 'Grocery shopping',
                category: { id: 'c-1', name: 'Grocery' },
              },
              {
                id: 'tx-2',
                amount: 143.23,
                createdAt: '2026-07-10T14:00:00Z',
                describtion: 'Dinner',
                category: { id: 'c-2', name: 'Restaurants' },
              },
            ],
          },
          {
            id: 'exp-2',
            title: 'June Spending',
            currency: 'EUR',
            createdAt: '2026-06-01T10:00:00Z',
            transactions: [],
          },
        ],
      },
      loading: false,
    },
    expenseQuery: {
      data: undefined,
      loading: false,
    },
    categoriesQuery: {
      data: { getExpenseCategories: [] },
      loading: false,
    },
  }),
}));

describe('Report Screen', () => {
  test('renders default newest expense title and shared pie and bar charts', () => {
    let component: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      component = ReactTestRenderer.create(<Report />);
    });
    const root = component!.root;
    const textNodes = root.findAll(node => (node.type as any) === 'Text');
    const textContents = textNodes.map(n =>
      Array.isArray(n.props.children)
        ? n.props.children.join('')
        : String(n.props.children),
    );

    // Check title of default selected expense (newest one: July Spending)
    expect(textContents.some(t => t.includes('July Spending'))).toBe(true);

    // Check shared pie chart is rendered with category names
    expect(root.findAllByType(ExpenseCategoryPieChart)).toHaveLength(1);
    expect(textContents.some(t => t.includes('Grocery'))).toBe(true);
    expect(textContents.some(t => t.includes('Restaurants'))).toBe(true);

    // Switching to bar view renders shared ExpenseBarChart with daily bars
    ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'report-toggle-histogram' }).props.onPress();
    });
    const barChart = root.findByType(ExpenseBarChart);
    expect(barChart.props.currency).toBe('EUR');
    expect(barChart.props.items.map((item: any) => item.label)).toEqual([
      '05.07',
      '10.07',
    ]);

    ReactTestRenderer.act(() => component!.unmount());
  });
});
