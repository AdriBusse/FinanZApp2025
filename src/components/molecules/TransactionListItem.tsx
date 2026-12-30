import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { RowContextMenuButton, SwipeableDeleteRow } from './SwipeableDeleteRow';

export interface TransactionListItemProps {
  id: string;
  title: string;
  subtitle?: string;
  amount?: number;
  chainTotal?: number;
  currency?: string;
  loading?: boolean;
  onPress?: () => void;
  onDelete?: (id: string) => void;
}

export default function TransactionListItem({
  id,
  title,
  subtitle,
  amount,
  chainTotal,
  currency,
  loading,
  onPress,
  onDelete,
}: TransactionListItemProps) {
  const handleDelete = onDelete ? () => onDelete(id) : undefined;

  return (
    <SwipeableDeleteRow
      onDelete={handleDelete}
      disabled={!!loading}
      containerStyle={styles.swipeContainer}
      deleteAccessibilityLabel="Delete transaction"
    >
      <TouchableOpacity
        style={[styles.row, loading && styles.rowLoading]}
        onPress={onPress}
        activeOpacity={onPress ? 0.7 : 1}
      >
        <View style={styles.textWrap}>
          <Text style={styles.rowTitle}>{title}</Text>
          {!!subtitle && <Text style={styles.rowSub}>{subtitle}</Text>}
        </View>
        {typeof amount === 'number' && (
          <Text style={styles.rowAmount}>
            {`${(chainTotal ?? amount).toLocaleString()}${
              currency ? ` ${currency}` : ''
            }`}
            {chainTotal !== undefined
              ? ` (${amount.toLocaleString()}${currency ? ` ${currency}` : ''})`
              : ''}
          </Text>
        )}
        {loading ? (
          <ActivityIndicator
            size="small"
            color="#60a5fa"
            style={styles.trailingControl}
          />
        ) : handleDelete ? (
          <RowContextMenuButton
            onDelete={handleDelete}
            accessibilityLabel="Transaction options"
            style={styles.trailingControl}
          />
        ) : null}
      </TouchableOpacity>
    </SwipeableDeleteRow>
  );
}

const styles = StyleSheet.create({
  swipeContainer: {
    borderRadius: 10,
    marginBottom: 6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1e212b',
    padding: 10,
    borderRadius: 10,
  },
  rowLoading: {
    opacity: 0.7,
  },
  textWrap: {
    flex: 1,
    paddingRight: 8,
  },
  rowTitle: { color: '#f8fafc', fontSize: 16, fontWeight: '700' },
  rowSub: { color: '#94a3b8', marginTop: 2 },
  rowAmount: { color: '#f1f5f9', fontWeight: '800' },
  trailingControl: {
    marginLeft: 6,
  },
});
