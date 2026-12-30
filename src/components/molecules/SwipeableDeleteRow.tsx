import React, { ReactNode, useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  Modal,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
  ViewStyle,
} from 'react-native';
import ReanimatedSwipeable, {
  SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import { MoreVertical, Trash2 } from 'lucide-react-native';

let activeSwipeable: SwipeableMethods | null = null;

export function closeActiveSwipeable() {
  if (activeSwipeable) {
    activeSwipeable.close();
    activeSwipeable = null;
  }
}

export interface ContextMenuAction {
  label: string;
  icon?: ReactNode;
  onPress: () => void;
  destructive?: boolean;
}

export interface SwipeableDeleteRowProps {
  children: ReactNode;
  onDelete?: () => void;
  disabled?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  deleteLabel?: string;
  deleteAccessibilityLabel?: string;
}

export function SwipeableDeleteRow({
  children,
  onDelete,
  disabled = false,
  containerStyle,
  deleteLabel = 'Delete',
  deleteAccessibilityLabel = 'Delete',
}: SwipeableDeleteRowProps) {
  const swipeableRef = useRef<SwipeableMethods | null>(null);

  useEffect(() => {
    const currentRef = swipeableRef.current;
    return () => {
      if (activeSwipeable && activeSwipeable === currentRef) {
        activeSwipeable = null;
      }
    };
  }, []);

  if (!onDelete || disabled) {
    return <View style={containerStyle}>{children}</View>;
  }

  return (
    <ReanimatedSwipeable
      ref={swipeableRef}
      friction={2}
      rightThreshold={40}
      overshootRight={false}
      activeOffsetX={[-12, 12]}
      failOffsetY={[-10, 10]}
      containerStyle={[styles.swipeContainer, containerStyle]}
      onSwipeableWillOpen={() => {
        if (activeSwipeable && activeSwipeable !== swipeableRef.current) {
          activeSwipeable.close();
        }
        activeSwipeable = swipeableRef.current;
      }}
      onSwipeableClose={() => {
        if (activeSwipeable === swipeableRef.current) {
          activeSwipeable = null;
        }
      }}
      renderRightActions={(_progress, _translation, swipeableMethods) => (
        <TouchableOpacity
          testID="swipe-delete-action"
          accessibilityRole="button"
          accessibilityLabel={deleteAccessibilityLabel}
          activeOpacity={0.8}
          style={styles.swipeDeleteAction}
          onPress={() => {
            swipeableMethods.close();
            onDelete();
          }}
        >
          <Trash2 color="#ffffff" size={18} />
          <Text style={styles.swipeDeleteText}>{deleteLabel}</Text>
        </TouchableOpacity>
      )}
    >
      {children}
    </ReanimatedSwipeable>
  );
}

export interface RowContextMenuButtonProps {
  onDelete?: () => void;
  extraActions?: ContextMenuAction[];
  accessibilityLabel?: string;
  deleteLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function RowContextMenuButton({
  onDelete,
  extraActions,
  accessibilityLabel = 'More options',
  deleteLabel = 'Delete',
  style,
}: RowContextMenuButtonProps) {
  const triggerRef = useRef<View | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ top: number; right: number }>({
    top: 120,
    right: 16,
  });

  const actions: ContextMenuAction[] = [
    ...(extraActions ?? []),
    ...(onDelete
      ? [
          {
            label: deleteLabel,
            icon: <Trash2 color="#ef4444" size={16} />,
            onPress: onDelete,
            destructive: true,
          },
        ]
      : []),
  ];

  if (actions.length === 0) {
    return null;
  }

  const openMenu = (event?: {
    nativeEvent?: { pageX?: number; pageY?: number };
  }) => {
    closeActiveSwipeable();
    const { width: screenWidth, height: screenHeight } =
      Dimensions.get('window');
    const estimatedMenuHeight = actions.length * 46 + 12;

    const positionFromCoords = (x: number, y: number, w: number, h: number) => {
      const right = Math.max(12, screenWidth - (x + w));
      const belowTop = y + h + 6;
      const top =
        belowTop + estimatedMenuHeight > screenHeight - 24
          ? Math.max(24, y - estimatedMenuHeight - 6)
          : belowTop;
      setAnchor({ top, right });
    };

    if (
      typeof event?.nativeEvent?.pageX === 'number' &&
      typeof event?.nativeEvent?.pageY === 'number'
    ) {
      positionFromCoords(
        event.nativeEvent.pageX,
        event.nativeEvent.pageY,
        12,
        12,
      );
    }

    setMenuOpen(true);

    if (
      triggerRef.current &&
      typeof triggerRef.current.measureInWindow === 'function'
    ) {
      triggerRef.current.measureInWindow((x, y, width, height) => {
        if (width > 0 || height > 0) {
          positionFromCoords(x, y, width, height);
        }
      });
    }
  };

  return (
    <View ref={triggerRef} collapsable={false} style={style}>
      <TouchableOpacity
        testID="row-menu-button"
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        activeOpacity={0.7}
        style={styles.menuTrigger}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        onPress={openMenu}
      >
        <MoreVertical color="#94a3b8" size={18} />
      </TouchableOpacity>

      <Modal
        visible={menuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuOpen(false)}
      >
        <TouchableWithoutFeedback onPress={() => setMenuOpen(false)}>
          <View style={styles.menuBackdrop}>
            <TouchableWithoutFeedback>
              <View
                style={[
                  styles.menuCard,
                  { top: anchor.top, right: anchor.right },
                ]}
              >
                {actions.map((action, index) => (
                  <TouchableOpacity
                    key={`${action.label}-${index}`}
                    testID={
                      action.destructive
                        ? 'context-menu-delete'
                        : `context-menu-action-${index}`
                    }
                    accessibilityRole="button"
                    accessibilityLabel={action.label}
                    activeOpacity={0.7}
                    style={[
                      styles.menuItem,
                      index > 0 && styles.menuItemBorder,
                    ]}
                    onPress={() => {
                      setMenuOpen(false);
                      action.onPress();
                    }}
                  >
                    {action.icon ? (
                      <View style={styles.menuItemIcon}>{action.icon}</View>
                    ) : null}
                    <Text
                      style={[
                        styles.menuItemText,
                        action.destructive && styles.menuItemDestructive,
                      ]}
                    >
                      {action.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  swipeContainer: {
    overflow: 'hidden',
  },
  swipeDeleteAction: {
    width: 84,
    backgroundColor: '#dc2626',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  swipeDeleteText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  menuTrigger: {
    padding: 6,
    borderRadius: 8,
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  menuCard: {
    position: 'absolute',
    minWidth: 156,
    backgroundColor: '#111827',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#374151',
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  menuItemBorder: {
    borderTopWidth: 1,
    borderTopColor: '#1f2937',
  },
  menuItemIcon: {
    marginRight: 10,
  },
  menuItemText: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '600',
  },
  menuItemDestructive: {
    color: '#ef4444',
  },
});
