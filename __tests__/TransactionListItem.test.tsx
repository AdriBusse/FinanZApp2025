import React from 'react';
import { Modal } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import TransactionListItem from '../src/components/molecules/TransactionListItem';

describe('TransactionListItem', () => {
  test('formats integer amount without decimal values', () => {
    let component: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      component = ReactTestRenderer.create(
        <TransactionListItem
          id="1"
          title="Test Item"
          amount={12}
          currency="EUR"
        />,
      );
    });
    const root = component!.root;
    const textNodes = root.findAll(node => (node.type as any) === 'Text');
    const amountText = textNodes.find(node =>
      String(node.props.children).includes('12'),
    );
    expect(amountText).toBeDefined();
    const formatted = Array.isArray(amountText?.props.children)
      ? amountText?.props.children.join('')
      : String(amountText?.props.children);
    expect(formatted).toBe((12).toLocaleString() + ' EUR');
    ReactTestRenderer.act(() => component!.unmount());
  });

  test('formats decimal amount with decimal values when non-zero', () => {
    let component: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      component = ReactTestRenderer.create(
        <TransactionListItem
          id="2"
          title="Decimal Item"
          amount={12.4}
          currency="EUR"
        />,
      );
    });
    const root = component!.root;
    const textNodes = root.findAll(node => (node.type as any) === 'Text');
    const amountText = textNodes.find(node =>
      String(node.props.children).includes('12'),
    );
    expect(amountText).toBeDefined();
    const formatted = Array.isArray(amountText?.props.children)
      ? amountText?.props.children.join('')
      : String(amountText?.props.children);
    expect(formatted).toBe((12.4).toLocaleString() + ' EUR');
    ReactTestRenderer.act(() => component!.unmount());
  });

  test('supports swipe-left delete action and 3-dot context menu instead of inline trash button', () => {
    const onDelete = jest.fn();
    let component!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      component = ReactTestRenderer.create(
        <TransactionListItem
          id="tx-1"
          title="Coffee"
          amount={4.5}
          currency="€"
          onDelete={onDelete}
        />,
      );
    });

    const root = component.root;

    // Swipe-left action exists in swipeable right actions, while the tile itself uses the 3-dot menu trigger
    const swipeAction = root.findByProps({ testID: 'swipe-delete-action' });
    expect(swipeAction.props.accessibilityLabel).toBe('Delete transaction');
    const menuTrigger = root.findByProps({ testID: 'row-menu-button' });
    expect(menuTrigger.props.accessibilityLabel).toBe('Transaction options');
    expect(
      root
        .findAllByProps({ accessibilityLabel: 'Delete transaction' })
        .every(
          node =>
            node.props.testID === 'swipe-delete-action' ||
            node.parent?.props.testID === 'swipe-delete-action' ||
            node.parent?.parent?.props.testID === 'swipe-delete-action',
        ),
    ).toBe(true);

    // Open 3-dot context menu and tap Delete
    expect(root.findByType(Modal).props.visible).toBe(false);
    ReactTestRenderer.act(() => {
      menuTrigger.props.onPress();
    });
    expect(root.findByType(Modal).props.visible).toBe(true);
    ReactTestRenderer.act(() => {
      root.findByProps({ testID: 'context-menu-delete' }).props.onPress();
    });
    expect(root.findByType(Modal).props.visible).toBe(false);
    expect(onDelete).toHaveBeenCalledWith('tx-1');

    // Swipe left renders the red Delete right action and closes swipeable on press
    const swipeable = root.findByType(ReanimatedSwipeable);
    const close = jest.fn();
    let rightAction!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      rightAction = ReactTestRenderer.create(
        swipeable.props.renderRightActions(null, null, {
          close,
          openLeft: jest.fn(),
          openRight: jest.fn(),
          reset: jest.fn(),
        }),
      );
    });
    ReactTestRenderer.act(() => {
      rightAction.root
        .findByProps({ testID: 'swipe-delete-action' })
        .props.onPress();
    });
    expect(close).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledTimes(2);
    expect(onDelete).toHaveBeenLastCalledWith('tx-1');

    ReactTestRenderer.act(() => {
      rightAction.unmount();
      component.unmount();
    });
  });

  test('disables swipe and menu while loading', () => {
    let component!: ReactTestRenderer.ReactTestRenderer;
    ReactTestRenderer.act(() => {
      component = ReactTestRenderer.create(
        <TransactionListItem
          id="tx-2"
          title="Syncing"
          amount={10}
          currency="€"
          loading
          onDelete={jest.fn()}
        />,
      );
    });

    expect(component.root.findAllByType(ReanimatedSwipeable)).toHaveLength(0);
    expect(
      component.root.findAllByProps({ testID: 'row-menu-button' }),
    ).toHaveLength(0);
    ReactTestRenderer.act(() => component.unmount());
  });
});
