import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import {
  PieChart,
  BarChart2,
  ChevronDown,
  Check,
  ShoppingBag,
} from 'lucide-react-native';
import ScreenWrapper from '../components/layout/ScreenWrapper';
import IconSymbol from '../components/atoms/IconSymbol';
import ExpenseCategoryPieChart, {
  ExpensePieSlice,
} from '../components/organisms/expenses/ExpenseCategoryPieChart';
import ExpenseBarChart, {
  ExpenseBarChartItem,
} from '../components/organisms/expenses/ExpenseBarChart';
import { useExpenses } from '../hooks/useExpenses';

const EMPTY_CATEGORIES: any[] = [];

// Palette for categories (consistent with ExpenseStats)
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

function formatNumber(val: number): string {
  if (typeof val !== 'number' || isNaN(val)) return '0';
  return val.toLocaleString();
}

export default function Report() {
  const [selectedExpenseId, setSelectedExpenseId] = useState<string | null>(
    null,
  );
  const { expensesQuery, expenseQuery, categoriesQuery } = useExpenses({
    expenseId: selectedExpenseId ?? undefined,
    includeCategories: true,
  });
  const rawExpenses = useMemo(
    () => (expensesQuery.data as any)?.getExpenses ?? [],
    [expensesQuery.data],
  );
  const categories =
    (categoriesQuery?.data as any)?.getExpenseCategories ?? EMPTY_CATEGORIES;

  // Sort expenses newest first
  const expenses = useMemo(() => {
    return [...rawExpenses].sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return timeB - timeA;
    });
  }, [rawExpenses]);

  useEffect(() => {
    if (expenses.length > 0 && !selectedExpenseId) {
      setSelectedExpenseId(expenses[0].id);
    }
  }, [expenses, selectedExpenseId]);

  // The list is used for selection; transaction data is fetched only for it.
  const selectedExpenseSummary = useMemo(() => {
    if (!expenses.length) return null;
    return expenses.find(e => e.id === selectedExpenseId) || expenses[0];
  }, [expenses, selectedExpenseId]);
  const selectedExpenseDetail = (expenseQuery?.data as any)?.getExpense;
  const selectedExpense =
    selectedExpenseDetail?.id === selectedExpenseId
      ? selectedExpenseDetail
      : selectedExpenseSummary;

  const loading =
    !selectedExpense &&
    Boolean(expensesQuery?.loading || expenseQuery?.loading);

  // View state: 'donut' (round diagram) | 'histogram' (daily bar chart)
  const [chartType, setChartType] = useState<'donut' | 'histogram'>('donut');
  const [selectedSlice, setSelectedSlice] = useState<number | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  useEffect(() => {
    setSelectedSlice(null);
  }, [selectedExpenseId]);

  // Transactions of selected expense
  const transactions = useMemo(() => {
    return selectedExpense?.transactions || [];
  }, [selectedExpense]);

  const currency = selectedExpense?.currency?.trim() || '€';
  const formatAmount = (value: number) => `${formatNumber(value)} ${currency}`;

  // Total spent sum
  const totalSpent = useMemo(() => {
    return transactions.reduce(
      (acc: number, t: any) => acc + Number(t.amount || 0),
      0,
    );
  }, [transactions]);

  // Category breakdown slices (matching ExpenseStats)
  const categorySlices = useMemo(() => {
    if (!transactions.length) return [];

    const map = new Map<
      string,
      { id: string; name: string; sum: number; color?: string; icon?: string }
    >();
    for (const t of transactions) {
      const catId =
        (t.categoryId as string | undefined) ||
        (t.category?.id as string | undefined) ||
        'uncategorized';
      const cat = categories.find((c: any) => c.id === catId);
      const catName =
        cat?.name ||
        t.category?.name ||
        (catId === 'uncategorized' ? 'Uncategorized' : 'Category');
      const current = map.get(catId) || {
        id: catId,
        name: catName,
        sum: 0,
        color: cat?.color,
        icon: cat?.icon,
      };
      current.sum += Number(t.amount || 0);
      map.set(catId, current);
    }

    const list = Array.from(map.values())
      .filter(item => item.sum > 0)
      .sort((a, b) => b.sum - a.sum);

    return list.map((item, idx) => {
      const percentage = totalSpent > 0 ? (item.sum / totalSpent) * 100 : 0;
      const color =
        item.color || CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length];
      return {
        ...item,
        percentage,
        color,
      };
    });
  }, [transactions, categories, totalSpent]);

  const pieSlices = useMemo<ExpensePieSlice[]>(
    () =>
      categorySlices.map(slice => ({
        id: slice.id,
        name: slice.name,
        value: slice.sum,
        color: slice.color,
      })),
    [categorySlices],
  );

  // Daily bar data (matching ExpenseStats)
  const dailyBars = useMemo<ExpenseBarChartItem[]>(() => {
    if (!transactions.length) return [];

    const map = new Map<string, number>();
    for (const t of transactions) {
      const dateObj = t.createdAt ? new Date(t.createdAt) : new Date();
      if (isNaN(dateObj.getTime())) continue;
      const dateStr = dateObj.toISOString().slice(0, 10);
      map.set(dateStr, (map.get(dateStr) || 0) + Number(t.amount || 0));
    }

    return Array.from(map.entries())
      .sort((a, b) => (a[0] < b[0] ? -1 : 1))
      .map(([dateStr, sum]) => ({
        id: dateStr,
        label: `${dateStr.slice(8, 10)}.${dateStr.slice(5, 7)}`,
        tooltipTitle: dateStr,
        value: sum,
        color: '#2e7d32',
      }));
  }, [transactions]);

  return (
    <ScreenWrapper scrollable>
      <View style={styles.container}>
        {/* Header Controls: Expense Selector Dropdown + Chart Toggle */}
        <View style={styles.headerRow}>
          <TouchableOpacity
            style={styles.dropdownButton}
            onPress={() => setDropdownOpen(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.dropdownTitle} numberOfLines={1}>
              {selectedExpense ? selectedExpense.title : 'Select Expense'}
            </Text>
            <ChevronDown color="#94a3b8" size={18} style={styles.chevronIcon} />
          </TouchableOpacity>

          <View style={styles.toggleGroup}>
            <TouchableOpacity
              testID="report-toggle-donut"
              style={[
                styles.toggleBtn,
                chartType === 'donut' && styles.toggleBtnActive,
              ]}
              onPress={() => setChartType('donut')}
              activeOpacity={0.7}
            >
              <PieChart
                color={chartType === 'donut' ? '#38bdf8' : '#94a3b8'}
                size={18}
              />
            </TouchableOpacity>

            <TouchableOpacity
              testID="report-toggle-histogram"
              style={[
                styles.toggleBtn,
                chartType === 'histogram' && styles.toggleBtnActive,
              ]}
              onPress={() => setChartType('histogram')}
              activeOpacity={0.7}
            >
              <BarChart2
                color={chartType === 'histogram' ? '#38bdf8' : '#94a3b8'}
                size={18}
              />
            </TouchableOpacity>
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#60a5fa" />
            <Text style={styles.loadingText}>Loading transactions...</Text>
          </View>
        ) : !selectedExpense || transactions.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>No Transactions</Text>
            <Text style={styles.emptySub}>
              {expenses.length === 0
                ? 'Create an expense to see reporting insights.'
                : 'There are no transactions recorded for this expense.'}
            </Text>
          </View>
        ) : (
          <>
            {/* Main Visual Component: Shared Pie or Bar Chart */}
            <View style={styles.chartCard}>
              {chartType === 'donut' ? (
                <>
                  <ExpenseCategoryPieChart
                    slices={pieSlices}
                    total={totalSpent}
                    selectedIndex={selectedSlice}
                    onSelectSlice={setSelectedSlice}
                    formatAmount={formatAmount}
                  />
                  <Text style={styles.totalText}>
                    Total: {formatAmount(totalSpent)}
                  </Text>
                </>
              ) : (
                <ExpenseBarChart
                  items={dailyBars}
                  currency={currency}
                  formatAmount={formatAmount}
                  barWidth={14}
                  spacing={14}
                  labelHeight={48}
                  labelsExtraHeight={24}
                  defaultBarColor="#2e7d32"
                  idPrefix="report-daily"
                />
              )}
            </View>

            {/* Category Breakdown List */}
            <View style={styles.breakdownSection}>
              <Text style={styles.sectionTitle}>Breakdown by Category</Text>
              {categorySlices.map((cat, i) => {
                const isSelected = chartType === 'donut' && selectedSlice === i;
                return (
                  <TouchableOpacity
                    key={`${cat.id}-${i}`}
                    style={[
                      styles.categoryRow,
                      isSelected && {
                        borderColor: cat.color,
                        backgroundColor: `${cat.color}18`,
                      },
                    ]}
                    activeOpacity={0.75}
                    onPress={() => {
                      if (chartType === 'donut') {
                        setSelectedSlice(prev => (prev === i ? null : i));
                      }
                    }}
                  >
                    <View
                      style={[
                        styles.categoryIconCircle,
                        { backgroundColor: `${cat.color}22` },
                      ]}
                    >
                      {cat.icon ? (
                        <IconSymbol
                          name={cat.icon}
                          size={18}
                          color={cat.color}
                        />
                      ) : (
                        <ShoppingBag color={cat.color} size={18} />
                      )}
                    </View>

                    <View style={styles.categoryInfo}>
                      <Text style={styles.categoryName}>{cat.name}</Text>
                      <Text style={styles.categoryPercent}>
                        {`${cat.percentage.toFixed(2)}%`}
                      </Text>
                    </View>

                    <Text style={styles.categoryAmount}>
                      {formatAmount(cat.sum)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {/* Expense Selector Modal */}
        <Modal
          visible={dropdownOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setDropdownOpen(false)}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setDropdownOpen(false)}
          >
            <View
              style={styles.modalContent}
              onStartShouldSetResponder={() => true}
            >
              <Text style={styles.modalTitle}>Select Expense</Text>
              <FlatList
                data={expenses}
                keyExtractor={item => item.id}
                renderItem={({ item }) => {
                  const isSelected = item.id === selectedExpense?.id;
                  return (
                    <TouchableOpacity
                      style={[
                        styles.expenseOption,
                        isSelected && styles.expenseOptionSelected,
                      ]}
                      onPress={() => {
                        setSelectedExpenseId(item.id);
                        setDropdownOpen(false);
                      }}
                    >
                      <View style={styles.optionTextWrap}>
                        <Text
                          style={[
                            styles.expenseOptionTitle,
                            isSelected && styles.expenseOptionTitleSelected,
                          ]}
                        >
                          {item.title}
                        </Text>
                        <Text style={styles.expenseOptionSub}>
                          {`Total: ${formatNumber(item.sum || 0)} ${
                            item.currency || '€'
                          }`}
                        </Text>
                      </View>
                      {isSelected && <Check color="#38bdf8" size={20} />}
                    </TouchableOpacity>
                  );
                }}
              />
            </View>
          </TouchableOpacity>
        </Modal>
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
    backgroundColor: '#0e0f14',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e212b',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    maxWidth: '70%',
    borderWidth: 1,
    borderColor: '#374151',
  },
  dropdownTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '700',
  },
  chevronIcon: {
    marginLeft: 6,
  },
  toggleGroup: {
    flexDirection: 'row',
    backgroundColor: '#1e212b',
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    borderColor: '#374151',
  },
  toggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  toggleBtnActive: {
    backgroundColor: '#0f172a',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    color: '#94a3b8',
    marginTop: 12,
    fontSize: 14,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    backgroundColor: '#1e212b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#374151',
    padding: 20,
  },
  emptyTitle: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  emptySub: {
    color: '#94a3b8',
    fontSize: 14,
    textAlign: 'center',
  },
  chartCard: {
    backgroundColor: '#1e212b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#374151',
    padding: 12,
    marginBottom: 20,
  },
  totalText: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 8,
  },
  breakdownSection: {
    marginTop: 4,
  },
  sectionTitle: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e212b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#374151',
    padding: 12,
    marginBottom: 8,
  },
  categoryIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  categoryInfo: {
    flex: 1,
  },
  categoryName: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '700',
  },
  categoryPercent: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 2,
  },
  categoryAmount: {
    color: '#f8fafc',
    fontSize: 15,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#141821',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '60%',
    borderTopWidth: 1,
    borderColor: '#1f2937',
  },
  modalTitle: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  expenseOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 6,
    backgroundColor: '#1e212b',
  },
  expenseOptionSelected: {
    backgroundColor: 'rgba(56, 189, 248, 0.1)',
    borderWidth: 1,
    borderColor: '#38bdf8',
  },
  optionTextWrap: {
    flex: 1,
  },
  expenseOptionTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '700',
  },
  expenseOptionTitleSelected: {
    color: '#38bdf8',
  },
  expenseOptionSub: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 2,
  },
});
