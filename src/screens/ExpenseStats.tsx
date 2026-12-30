import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import ScreenWrapper from '../components/layout/ScreenWrapper';
import ExpenseCategoryPieChart, {
  ExpensePieSlice,
} from '../components/organisms/expenses/ExpenseCategoryPieChart';
import ExpenseBarChart, {
  ExpenseBarChartItem,
} from '../components/organisms/expenses/ExpenseBarChart';
import { useExpenses } from '../hooks/useExpenses';

const EMPTY_CATEGORIES: any[] = [];
const EMPTY_TRANSACTIONS: any[] = [];
const CATEGORY_PALETTE = [
  '#2e7d32',
  '#10b981',
  '#06b6d4',
  '#0ea5e9',
  '#6366f1',
  '#a78bfa',
  '#f59e0b',
  '#ef4444',
  '#f472b6',
  '#22c55e',
];

function toDateKey(d: Date) {
  return d.toISOString().slice(0, 10);
}

export default function ExpenseStats() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const expenseId: string = route.params?.expenseId ?? '';
  const { expenseQuery, categoriesQuery } = useExpenses({
    expenseId,
    includeList: false,
    includeCategories: true,
  });
  const categories =
    categoriesQuery.data?.getExpenseCategories ?? EMPTY_CATEGORIES;
  const expense = expenseQuery.data?.getExpense;

  const transactions = expense?.transactions ?? EMPTY_TRANSACTIONS;
  const currency = expense?.currency?.trim() || '€';
  const formatAmount = (value: number) =>
    `${Number(value || 0).toLocaleString()} ${currency}`;
  const total = transactions.reduce(
    (s: number, t: any) => s + Number(t.amount || 0),
    0,
  );

  // Ring (pie) by category: sums amounts per category, including 'Uncategorized'
  const [selectedSlice, setSelectedSlice] = useState<number | null>(null);
  const pieSlices = useMemo(() => {
    if (!transactions.length) return [] as ExpensePieSlice[];

    const byCat = new Map<string, { sum: number; fallbackName?: string }>();
    for (const t of transactions) {
      const key =
        (t.categoryId as string | undefined) ||
        (t.category?.id as string | undefined) ||
        'uncategorized';
      const existing = byCat.get(key);
      byCat.set(key, {
        sum: (existing?.sum || 0) + Number(t.amount || 0),
        fallbackName: existing?.fallbackName || t.category?.name,
      });
    }
    const raw = Array.from(byCat.entries()).map(
      ([catId, { sum, fallbackName }]) => {
        const cat = categories.find(c => c.id === catId);
        return {
          id: catId,
          name:
            cat?.name ||
            fallbackName ||
            (catId === 'uncategorized' ? 'Uncategorized' : 'Category'),
          sum,
          color: cat?.color || undefined,
        };
      },
    );
    let slices: ExpensePieSlice[] = raw
      .map((m, i) => ({
        id: m.id,
        value: Number(m.sum) > 0 ? Number(m.sum) : 0,
        color: m.color || CATEGORY_PALETTE[i % CATEGORY_PALETTE.length],
        name: m.name,
      }))
      .filter(s => s.value > 0)
      .sort((a, b) => b.value - a.value);

    // Fallback: if all values are zero but total exists, show one slice so pie renders
    const computedTotal = raw.reduce((s, r) => s + (Number(r.sum) || 0), 0);
    if ((!slices || slices.length === 0) && computedTotal > 0) {
      slices = [
        {
          id: 'uncategorized',
          value: computedTotal,
          color: '#6b7280',
          name: 'Uncategorized',
        },
      ];
    }
    return slices;
  }, [transactions, categories]);

  // Bar chart: sum by day
  const barSeries = useMemo<ExpenseBarChartItem[]>(() => {
    if (!transactions.length) return [];
    const map = new Map<string, number>();
    for (const t of transactions) {
      const d = t.createdAt ? new Date(t.createdAt) : new Date();
      const key = toDateKey(d);
      map.set(key, (map.get(key) || 0) + Number(t.amount || 0));
    }
    return Array.from(map.entries())
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .map(([k, v]) => ({
        id: k,
        label: `${k.slice(8, 10)}.${k.slice(5, 7)}`,
        tooltipTitle: k,
        value: v,
        color: '#2e7d32',
      }));
  }, [transactions]);

  // Bar chart: sum by category
  const barByCategory = useMemo<ExpenseBarChartItem[]>(
    () =>
      pieSlices.map(slice => ({
        id: slice.id,
        label: slice.name,
        tooltipTitle: slice.name,
        value: slice.value,
        color: slice.color,
      })),
    [pieSlices],
  );

  return (
    <ScreenWrapper scrollable={false}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={styles.headerAction}>{'‹'}</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {expense?.title ?? 'Expense'} · Stats
          </Text>
          <View style={styles.headerSpacer} />
        </View>

        <Text style={styles.sectionTitle}>By Category</Text>
        <View style={styles.card}>
          {pieSlices.length ? (
            <ExpenseCategoryPieChart
              slices={pieSlices}
              total={total}
              selectedIndex={selectedSlice}
              onSelectSlice={setSelectedSlice}
              formatAmount={formatAmount}
            />
          ) : (
            <Text style={styles.emptyText}>No data</Text>
          )}
          <Text style={styles.totalText}>Total: {formatAmount(total)}</Text>
        </View>

        <Text style={styles.sectionTitle}>By Category · Bars</Text>
        <View style={styles.card}>
          {barByCategory.length ? (
            <ExpenseBarChart
              items={barByCategory}
              currency={currency}
              formatAmount={formatAmount}
              barWidth={18}
              spacing={18}
              labelHeight={76}
              labelsExtraHeight={36}
              idPrefix="stats-cat"
            />
          ) : (
            <Text style={styles.emptyText}>No data</Text>
          )}
        </View>

        <Text style={styles.sectionTitle}>Daily Spends</Text>
        <View style={styles.card}>
          {barSeries.length ? (
            <ExpenseBarChart
              items={barSeries}
              currency={currency}
              formatAmount={formatAmount}
              barWidth={14}
              spacing={14}
              labelHeight={48}
              labelsExtraHeight={24}
              defaultBarColor="#2e7d32"
              idPrefix="stats-daily"
            />
          ) : (
            <Text style={styles.emptyText}>No data</Text>
          )}
        </View>
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#0e0f14' },
  scrollContent: { paddingBottom: 48 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerAction: { color: '#cbd5e1', fontSize: 24, padding: 4 },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '700' },
  headerSpacer: { width: 24 },
  sectionTitle: {
    color: '#cbd5e1',
    fontSize: 14,
    fontWeight: '700',
    marginVertical: 8,
  },
  card: {
    backgroundColor: '#1e212b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#374151',
    padding: 12,
    marginBottom: 16,
  },
  totalText: { color: '#94a3b8', fontSize: 12, marginTop: 8 },
  emptyText: { color: '#64748b' },
});
