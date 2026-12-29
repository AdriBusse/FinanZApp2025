import React from 'react';
import { Text, TextInput, TouchableOpacity } from 'react-native';
import renderer from 'react-test-renderer';
import { MockedProvider } from '@apollo/client/testing/react';
import FormBottomSheet from '../src/components/FormBottomSheet';
import CreateExpenseTransactionSheet from '../src/components/organisms/expenses/CreateExpenseTransactionSheet';
import { GET_EXPENSE_CATEGORIES_BY_USAGE } from '../src/queries/GetExpenseCategories';
import { GET_EXPENSE_TRANSACTION_TITLE_SUGGESTIONS } from '../src/queries/GetExpenseTransactionTitleSuggestions';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn() }),
}));

test('shows recent titles, searches after two characters, and saves the chosen title', async () => {
  jest.useFakeTimers();
  const onCreate = jest.fn();
  const suggestionResponse = (prefix: string, titles: string[]) => ({
    request: {
      query: GET_EXPENSE_TRANSACTION_TITLE_SUGGESTIONS,
      variables: { prefix },
    },
    delay: 1,
    result: { data: { getExpenseTransactionTitleSuggestions: titles } },
  });
  const recentTitles = ['Lunch', 'Rent', 'Bus fare'];
  const mocks = [
    {
      request: { query: GET_EXPENSE_CATEGORIES_BY_USAGE },
      delay: 1,
      result: { data: { getExpenseCategories: [] } },
    },
    suggestionResponse('', recentTitles),
    suggestionResponse('co', ['Coffee', 'Coffee beans']),
    suggestionResponse('pa', ['Parking']),
  ];
  let component: renderer.ReactTestRenderer | undefined;
  const render = () =>
    renderer.create(
      <MockedProvider mocks={mocks}>
        <CreateExpenseTransactionSheet
          open
          onClose={jest.fn()}
          onCreate={onCreate}
        />
      </MockedProvider>,
    );
  const inputs = () => component!.root.findAllByType(TextInput);
  const hasTitle = (title: string) =>
    component!.root
      .findAllByType(Text)
      .some(node => node.props.children === title);
  const settleSuggestions = async () => {
    await renderer.act(async () => {
      await jest.advanceTimersByTimeAsync(250);
    });
    await renderer.act(async () => {
      await jest.advanceTimersByTimeAsync(50);
    });
  };

  try {
    await renderer.act(async () => {
      component = render();
    });
    renderer.act(() => inputs()[1].props.onFocus());
    await settleSuggestions();
    expect(recentTitles.every(hasTitle)).toBe(true);

    renderer.act(() => inputs()[1].props.onChangeText('c'));
    await settleSuggestions();
    expect(recentTitles.some(hasTitle)).toBe(false);
    expect(hasTitle('Coffee')).toBe(false);

    renderer.act(() => inputs()[1].props.onChangeText('co'));
    await settleSuggestions();
    expect(hasTitle('Coffee')).toBe(true);
    expect(hasTitle('Coffee beans')).toBe(true);

    renderer.act(() => inputs()[1].props.onChangeText('pa'));
    expect(hasTitle('Coffee')).toBe(false);
    await settleSuggestions();
    const parking = component!.root
      .findAllByType(TouchableOpacity)
      .find(button =>
        button
          .findAllByType(Text)
          .some(text => text.props.children === 'Parking'),
      );
    expect(parking).toBeDefined();
    renderer.act(() => parking!.props.onPress());
    expect(inputs()[1].props.value).toBe('Parking');
    expect(hasTitle('Parking')).toBe(false);

    renderer.act(() => inputs()[0].props.onChangeText('8.40'));
    await renderer.act(async () => {
      await component!.root.findByType(FormBottomSheet).props.onSubmit();
    });
    expect(onCreate).toHaveBeenCalledWith(
      8.4,
      'Parking',
      '',
      expect.any(Number),
      false,
    );
  } finally {
    renderer.act(() => component?.unmount());
    jest.useRealTimers();
  }
});
