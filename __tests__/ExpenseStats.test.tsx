import React from 'react';
import { Text } from 'react-native';
import renderer from 'react-test-renderer';
import { Rect } from 'react-native-svg';
import { BarChart } from 'react-native-gifted-charts';
import ExpenseStats from '../src/screens/ExpenseStats';

const mockUseExpenses = jest.fn();

jest.mock('react-native-gifted-charts', () => {
  const ReactLib = require('react');
  return {
    BarChart: (props: any) => ReactLib.createElement('BarChart', props),
  };
});

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: jest.fn() }),
  useRoute: () => ({ params: { expenseId: 'exp-1' } }),
}));

jest.mock('../src/hooks/useExpenses', () => ({
  useExpenses: (...args: any[]) => mockUseExpenses(...args),
}));

beforeEach(() => {
  mockUseExpenses.mockReset();
});

const buildExpenseData = (currency: string | null = '€') => ({
  expenseQuery: {
    data: {
      getExpense: {
        id: 'exp-1',
        title: 'Monthly Budget',
        currency,
        transactions: [
          {
            id: 'tx-1',
            amount: 120,
            describtion: 'Supermarket',
            createdAt: '2026-12-20T12:00:00.000Z',
            category: { id: 'cat-1', name: 'Groceries' },
          },
          {
            id: 'tx-2',
            amount: 45,
            describtion: 'Train',
            createdAt: '2026-12-21T12:00:00.000Z',
            category: { id: 'cat-2', name: 'Transport' },
          },
        ],
      },
    },
    loading: false,
  },
  categoriesQuery: {
    data: {
      getExpenseCategories: [
        { id: 'cat-1', name: 'Groceries', color: '#22c55e', icon: 'tag' },
        { id: 'cat-2', name: 'Transport', color: '#3b82f6', icon: 'car' },
      ],
    },
    loading: false,
  },
});

const readText = (node: renderer.ReactTestInstance) => {
  const children = node.props.children;
  return Array.isArray(children) ? children.join('') : String(children ?? '');
};

test('shows currency units, replaces legend with callout lines, and highlights a slice on press', () => {
  mockUseExpenses.mockReturnValue(buildExpenseData('€'));
  let component!: renderer.ReactTestRenderer;

  renderer.act(() => {
    component = renderer.create(<ExpenseStats />);
  });

  const root = component.root;

  // Callout labels and leader lines exist for each category with currency unit
  expect(readText(root.findByProps({ testID: 'pie-label-name-0' }))).toBe(
    'Groceries',
  );
  expect(readText(root.findByProps({ testID: 'pie-label-amount-0' }))).toBe(
    '120 €',
  );
  expect(readText(root.findByProps({ testID: 'pie-label-name-1' }))).toBe(
    'Transport',
  );
  expect(readText(root.findByProps({ testID: 'pie-label-amount-1' }))).toBe(
    '45 €',
  );

  // Legend below the pie chart is removed (no "Groceries · 120" text)
  const rnTexts = root.findAllByType(Text).map(readText);
  expect(rnTexts.some(t => t.includes('Groceries ·'))).toBe(false);
  expect(rnTexts).toContain('Total: 165 €');

  // Center label shows total with unit before selection
  const centerTexts = () =>
    root
      .findByProps({ testID: 'pie-center-label' })
      .findAllByType(Text)
      .map(readText);
  expect(centerTexts()).toEqual(['Total', '165 €']);

  // Bar chart tooltips include currency unit
  const barCharts = root.findAllByType(BarChart);
  expect(barCharts).toHaveLength(2);
  let catTooltip!: renderer.ReactTestRenderer;
  let dailyTooltip!: renderer.ReactTestRenderer;
  renderer.act(() => {
    catTooltip = renderer.create(
      barCharts[0].props.renderTooltip({ name: 'Groceries', value: 120 }, 0),
    );
    dailyTooltip = renderer.create(
      barCharts[1].props.renderTooltip({ dateKey: '2026-12-20', value: 45 }, 0),
    );
  });
  expect(catTooltip.root.findAllByType(Text).map(readText)).toEqual([
    'Groceries',
    '120 €',
  ]);
  expect(dailyTooltip.root.findAllByType(Text).map(readText)).toEqual([
    '2026-12-20',
    '45 €',
  ]);

  // Pressing slice 0 highlights slice 0, its leader line, and its label while dimming slice 1
  renderer.act(() => {
    root.findByProps({ testID: 'pie-slice-0' }).props.onPress();
  });

  expect(root.findByProps({ testID: 'pie-slice-0' }).props.opacity).toBe(1);
  expect(
    root.findByProps({ testID: 'pie-slice-1' }).props.opacity,
  ).toBeLessThan(1);
  expect(
    root.findByProps({ testID: 'pie-line-0' }).props.strokeWidth,
  ).toBeGreaterThan(
    root.findByProps({ testID: 'pie-line-1' }).props.strokeWidth,
  );
  expect(root.findByProps({ testID: 'pie-line-0' }).props.opacity).toBe(1);
  expect(root.findByProps({ testID: 'pie-line-1' }).props.opacity).toBeLessThan(
    1,
  );
  expect(root.findByProps({ testID: 'pie-label-name-0' }).props.fill).toBe(
    '#ffffff',
  );
  expect(
    root.findByProps({ testID: 'pie-label-name-1' }).props.opacity,
  ).toBeLessThan(1);
  expect(centerTexts()).toEqual(['Groceries', '120 €']);

  // Pressing the same slice again clears the highlight back to Total
  renderer.act(() => {
    root.findByProps({ testID: 'pie-slice-0' }).props.onPress();
  });
  expect(root.findByProps({ testID: 'pie-slice-1' }).props.opacity).toBe(1);
  expect(centerTexts()).toEqual(['Total', '165 €']);

  renderer.act(() => {
    catTooltip.unmount();
    dailyTooltip.unmount();
    component.unmount();
  });
});

test('uses custom expense currency or falls back to € and handles a single slice', () => {
  mockUseExpenses.mockReturnValue({
    expenseQuery: {
      data: {
        getExpense: {
          id: 'exp-1',
          title: 'Trip',
          currency: '$',
          transactions: [
            {
              id: 'tx-1',
              amount: 80,
              describtion: 'Hotel',
              createdAt: '2026-12-20T12:00:00.000Z',
              category: { id: 'cat-1', name: 'Stay' },
            },
          ],
        },
      },
      loading: false,
    },
    categoriesQuery: {
      data: {
        getExpenseCategories: [
          { id: 'cat-1', name: 'Stay', color: '#0ea5e9', icon: 'home' },
        ],
      },
      loading: false,
    },
  });

  let component!: renderer.ReactTestRenderer;
  renderer.act(() => {
    component = renderer.create(<ExpenseStats />);
  });

  const root = component.root;
  expect(readText(root.findByProps({ testID: 'pie-label-amount-0' }))).toBe(
    '80 $',
  );
  expect(root.findAllByType(Text).map(readText)).toContain('Total: 80 $');

  renderer.act(() => {
    root.findByProps({ testID: 'pie-callout-hit-0' }).props.onPress();
  });
  expect(root.findByProps({ testID: 'pie-line-0' }).props.strokeWidth).toBe(
    2.2,
  );

  renderer.act(() => component.unmount());
});

test('renders vertical bar names and fades out names that are too long', () => {
  mockUseExpenses.mockReturnValue({
    expenseQuery: {
      data: {
        getExpense: {
          id: 'exp-1',
          title: 'Monthly Budget',
          currency: '€',
          transactions: [
            {
              id: 'tx-1',
              amount: 200,
              describtion: 'Netflix & Spotify',
              createdAt: '2026-12-20T12:00:00.000Z',
              category: { id: 'cat-1', name: 'Subscriptions & Streaming' },
            },
            {
              id: 'tx-2',
              amount: 50,
              describtion: 'Bread',
              createdAt: '2026-12-21T12:00:00.000Z',
              category: { id: 'cat-2', name: 'Food' },
            },
          ],
        },
      },
      loading: false,
    },
    categoriesQuery: {
      data: {
        getExpenseCategories: [
          {
            id: 'cat-1',
            name: 'Subscriptions & Streaming',
            color: '#6366f1',
            icon: 'tv',
          },
          { id: 'cat-2', name: 'Food', color: '#22c55e', icon: 'utensils' },
        ],
      },
      loading: false,
    },
  });

  let component!: renderer.ReactTestRenderer;
  renderer.act(() => {
    component = renderer.create(<ExpenseStats />);
  });

  const [categoryBarChart, dailyBarChart] =
    component.root.findAllByType(BarChart);
  expect(categoryBarChart.props.xAxisLabelsHeight).toBe(76);
  expect(categoryBarChart.props.labelsDistanceFromXaxis).toBe(58);
  expect(categoryBarChart.props.labelsExtraHeight).toBe(36);

  // Both bar charts show horizontal rules and formatted y-axis numbers with currency
  for (const chart of [categoryBarChart, dailyBarChart]) {
    expect(chart.props.hideRules).toBeUndefined();
    expect(chart.props.noOfSections).toBe(4);
    expect(chart.props.rulesColor).toBe('#334155');
    expect(chart.props.rulesType).toBe('dashed');
    expect(chart.props.yAxisTextStyle.color).not.toBe('transparent');
    expect(chart.props.formatYLabel('50')).toBe('50 €');
    expect(chart.props.formatYLabel('2500')).toBe('2.5k €');
  }

  // Daily spends shows vertical date labels under each bar
  expect(dailyBarChart.props.xAxisLabelsHeight).toBe(48);
  expect(dailyBarChart.props.labelsDistanceFromXaxis).toBe(30);
  expect(dailyBarChart.props.labelsExtraHeight).toBe(24);
  expect(dailyBarChart.props.data.map((d: any) => d.label)).toEqual([
    '20.12',
    '21.12',
  ]);

  const [longBar, shortBar] = categoryBarChart.props.data;
  expect(longBar.label).toBe('Subscriptions & Streaming');
  expect(shortBar.label).toBe('Food');

  let longLabel!: renderer.ReactTestRenderer;
  let shortLabel!: renderer.ReactTestRenderer;
  let dailyLabel!: renderer.ReactTestRenderer;
  renderer.act(() => {
    longLabel = renderer.create(longBar.labelComponent());
    shortLabel = renderer.create(shortBar.labelComponent());
    dailyLabel = renderer.create(dailyBarChart.props.data[0].labelComponent());
  });

  const longText = longLabel.root.findByProps({ testID: 'bar-label-text' });
  expect(readText(longText)).toBe('Subscriptions & Streaming');
  expect(longText.props.transform).toContain('rotate(90)');
  expect(longLabel.root.findAllByType(Rect)).toHaveLength(1);

  const shortText = shortLabel.root.findByProps({ testID: 'bar-label-text' });
  expect(readText(shortText)).toBe('Food');
  expect(shortText.props.transform).toContain('rotate(90)');
  expect(shortLabel.root.findAllByType(Rect)).toHaveLength(0);

  const dailyText = dailyLabel.root.findByProps({ testID: 'bar-label-text' });
  expect(readText(dailyText)).toBe('20.12');
  expect(dailyText.props.transform).toContain('rotate(90)');

  renderer.act(() => {
    longLabel.unmount();
    shortLabel.unmount();
    dailyLabel.unmount();
    component.unmount();
  });
});
