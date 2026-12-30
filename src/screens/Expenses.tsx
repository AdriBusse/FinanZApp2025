import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Switch,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import ScreenWrapper from '../components/layout/ScreenWrapper';
import FABSpeedDial from '../components/FABSpeedDial';
import FormBottomSheet from '../components/FormBottomSheet';
import Input from '../components/atoms/Input';
import RoundedButton from '../components/atoms/RoundedButton';
import { Info } from 'lucide-react-native';
import InfoModal from '../components/atoms/InfoModal';
import {
  RowContextMenuButton,
  SwipeableDeleteRow,
} from '../components/molecules/SwipeableDeleteRow';
import { preferences } from '../services/preferences';
import { useExpenses } from '../hooks/useExpenses';

const EMPTY_EXPENSES = [] as const;

export default function Expenses() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const {
    expensesQuery,
    archivedExpensesQuery,
    createExpense,
    deleteExpense,
  } = useExpenses({ includeArchived: true });
  const {
    data: expensesData,
    loading: expensesLoading,
    refetch: refetchExpenses,
  } = expensesQuery;
  const {
    data: archivedExpensesData,
    loading: archivedLoading,
    refetch: refetchArchivedExpenses,
  } = archivedExpensesQuery;
  const activeExpenses = expensesData?.getExpenses || EMPTY_EXPENSES;
  const archivedExpenses = archivedExpensesData?.getExpenses || EMPTY_EXPENSES;
  const [isSpeedDialOpen, setIsSpeedDialOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingCreates, setPendingCreates] = useState<any[]>([]);
  const [pendingDeletes, setPendingDeletes] = useState<Record<string, true>>({});
  const isLoading = showArchived ? archivedLoading : expensesLoading;

  const displayedExpenses = useMemo(
    () => (showArchived ? archivedExpenses : activeExpenses),
    [activeExpenses, archivedExpenses, showArchived],
  );

  const pendingCreateIds = useMemo(
    () => new Set(pendingCreates.map(e => e.id)),
    [pendingCreates],
  );
  const pendingDeleteIds = useMemo(
    () => new Set(Object.keys(pendingDeletes)),
    [pendingDeletes],
  );

  const displayList = useMemo(() => {
    if (showArchived) return displayedExpenses;
    return [...pendingCreates, ...displayedExpenses];
  }, [displayedExpenses, pendingCreates, showArchived]);

  useEffect(() => {
    if (!activeExpenses.length) void refetchExpenses();
  }, [activeExpenses.length, refetchExpenses]);

  useEffect(() => {
    if (showArchived && !archivedExpenses.length) {
      void refetchArchivedExpenses();
    }
  }, [archivedExpenses.length, refetchArchivedExpenses, showArchived]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await (showArchived ? refetchArchivedExpenses() : refetchExpenses());
    } finally {
      setRefreshing(false);
    }
  }, [refetchArchivedExpenses, refetchExpenses, showArchived]);

  const handleCreateExpense = useCallback(
    async (payload: {
      title: string;
      currency?: string | null;
      monthlyRecurring?: boolean;
      spendingLimit?: number | null;
      skipTemplateIds?: string[];
    }) => {
      const tempId = `temp-${Date.now()}-${Math.random()
        .toString(16)
        .slice(2)}`;
      const tempExpense = {
        id: tempId,
        title: payload.title,
        currency: payload.currency ?? undefined,
        monthlyRecurring: payload.monthlyRecurring ?? false,
        spendingLimit: payload.spendingLimit ?? null,
        archived: false,
        sum: 0,
        transactions: [],
      };
      setPendingCreates(prev => [tempExpense, ...prev]);
      try {
        await createExpense(
          payload.title,
          payload.currency ?? null,
          payload.monthlyRecurring,
          payload.spendingLimit ?? null,
          payload.skipTemplateIds,
        );
      } catch (err) {
        console.error('Error creating expense:', err);
        setPendingCreates(prev => prev.filter(e => e.id !== tempId));
      }
    },
    [createExpense],
  );

  useEffect(() => {
    if (pendingCreates.length === 0 || activeExpenses.length === 0) return;
    setPendingCreates(prev =>
      prev.filter(pending => {
        const match = activeExpenses.some(expense => {
          return (
            expense.title === pending.title &&
            (expense.currency || null) === (pending.currency || null) &&
            (expense.spendingLimit ?? null) ===
              (pending.spendingLimit ?? null) &&
            !!expense.monthlyRecurring === !!pending.monthlyRecurring &&
            (expense.sum ?? 0) === 0 &&
            (expense.transactions?.length ?? 0) === 0
          );
        });
        return !match;
      }),
    );
  }, [activeExpenses, pendingCreates.length]);

  useEffect(() => {
    if (Object.keys(pendingDeletes).length === 0) return;
    const existing = new Set(activeExpenses.map(e => `${e.id}`));
    setPendingDeletes(prev => {
      let changed = false;
      const next: Record<string, true> = { ...prev };
      for (const id of Object.keys(prev)) {
        if (!existing.has(id)) {
          delete next[id];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [activeExpenses, pendingDeletes]);

  // Load persisted preference once
  useEffect(() => {
    let mounted = true;
    preferences
      .getShowArchivedExpenses()
      .then(v => {
        if (mounted) setShowArchived(v);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // Auto-close FAB when navigating away
  useEffect(() => {
    const unsub = navigation.addListener('blur', () =>
      setIsSpeedDialOpen(false),
    );
    return unsub;
  }, [navigation]);

  // Open create modal when navigated with param { openCreate: true }
  useEffect(() => {
    const p = (route as any)?.params;
    if (p?.openCreate) {
      setIsCreateModalOpen(true);
    }
  }, [route]);

  return (
    <ScreenWrapper scrollable={false}>
      <View style={styles.container}>
        <View style={styles.titleRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={styles.title}>Expenses</Text>
            <TouchableOpacity
              onPress={() => setInfoOpen(true)}
              accessibilityLabel="About expenses"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{ marginLeft: 8 }}
              activeOpacity={0.7}
            >
              <Info color="#94a3b8" size={20} />
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            onPress={async () => {
              const next = !showArchived;
              setShowArchived(next);
              await preferences.setShowArchivedExpenses(next);
            }}
            accessibilityRole="button"
            accessibilityLabel="Toggle archived filter"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            activeOpacity={0.7}
          >
            <Text style={styles.titleMeta}>
              {showArchived ? 'Archived included' : 'Archived excluded'}
            </Text>
          </TouchableOpacity>
        </View>
        {isLoading && displayedExpenses.length === 0 ? (
          <View style={styles.center}>
            <ActivityIndicator />
          </View>
        ) : (
          <FlatList
            data={displayList}
            keyExtractor={e => e.id}
            ItemSeparatorComponent={() => <View style={styles.sep} />}
            contentContainerStyle={styles.listContent}
            refreshing={refreshing}
            onRefresh={handleRefresh}
            ListEmptyComponent={() => (
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyTitle}>
                  {showArchived ? 'No expenses found' : 'No active expenses'}
                </Text>
                <Text style={styles.emptySub}>
                  {showArchived
                    ? 'You have no expenses yet. Create your first one.'
                    : 'Archived expenses are hidden. Create a new one to get started.'}
                </Text>
                <TouchableOpacity
                  onPress={() => setInfoOpen(true)}
                  activeOpacity={0.7}
                >
                  <Text style={{ color: '#93c5fd', fontWeight: '700' }}>
                    What is this?
                  </Text>
                </TouchableOpacity>
                <RoundedButton
                  title="Create Expense"
                  onPress={() => setIsCreateModalOpen(true)}
                  fullWidth
                  style={{ marginTop: 12 }}
                />
              </View>
            )}
            renderItem={({ item }) => {
              const isPending = pendingCreateIds.has(item.id);
              const isDeleting = pendingDeleteIds.has(item.id);
              const isBlocked = isPending || isDeleting;
              const confirmDeleteExpense = () => {
                Alert.alert(
                  'Delete Expense',
                  `Are you sure you want to delete "${item.title}"?`,
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete',
                      style: 'destructive',
                      onPress: async () => {
                        setPendingDeletes(prev => ({
                          ...prev,
                          [item.id]: true,
                        }));
                        try {
                          await deleteExpense(item.id);
                        } catch (err) {
                          console.error('Error deleting expense:', err);
                          setPendingDeletes(prev => {
                            const next = { ...prev };
                            delete next[item.id];
                            return next;
                          });
                        }
                      },
                    },
                  ],
                );
              };
              return (
                <SwipeableDeleteRow
                  onDelete={confirmDeleteExpense}
                  disabled={isBlocked}
                  containerStyle={styles.swipeContainer}
                  deleteAccessibilityLabel="Delete expense"
                >
                  <TouchableOpacity
                    style={[
                      styles.expenseItem,
                      showArchived && item.archived
                        ? styles.archivedItem
                        : null,
                      isBlocked ? styles.loadingItem : null,
                    ]}
                    onPress={() => {
                      if (isBlocked) {
                        Alert.alert(
                          'Please wait',
                          'This expense is still syncing. Try again in a moment.',
                        );
                        return;
                      }
                      navigation.navigate('ExpenseTransactions', {
                        expenseId: item.id,
                      });
                    }}
                  >
                    <View>
                      <Text style={styles.expenseName}>{item.title}</Text>
                      <Text style={styles.expenseSub}>
                        {(item.transactionCount ?? 0).toLocaleString()} entries
                      </Text>
                    </View>
                    <View style={styles.rowRight}>
                      <Text style={styles.expenseSum}>{`${(
                        item.sum ?? 0
                      ).toLocaleString()}${
                        item.currency ? ` ${item.currency}` : ''
                      }`}</Text>
                      {isBlocked ? (
                        <ActivityIndicator
                          size="small"
                          color="#60a5fa"
                          style={styles.trailingControl}
                        />
                      ) : (
                        <RowContextMenuButton
                          onDelete={confirmDeleteExpense}
                          accessibilityLabel="Expense options"
                          style={styles.trailingControl}
                        />
                      )}
                    </View>
                  </TouchableOpacity>
                </SwipeableDeleteRow>
              );
            }}
          />
        )}

        <FABSpeedDial
          isOpen={isSpeedDialOpen}
          onToggle={() => setIsSpeedDialOpen(v => !v)}
          position="right"
          actions={[
            {
              label: 'Archived',
              onPress: async () => {
                setIsSpeedDialOpen(false);
                const next = !showArchived;
                setShowArchived(next);
                await preferences.setShowArchivedExpenses(next);
              },
              color: showArchived ? '#16a34a' : '#ef4444',
            },
            {
              label: 'New Expense',
              onPress: () => {
                setIsSpeedDialOpen(false);
                setIsCreateModalOpen(true);
              },
              color: '#2563eb',
            },
            {
              label: 'Categories',
              onPress: () => {
                setIsSpeedDialOpen(false);
                navigation.navigate('Categories');
              },
              color: '#2e7d32',
            },
            {
              label: 'Templates',
              onPress: () => {
                setIsSpeedDialOpen(false);
                navigation.navigate('ExpenseTemplates');
              },
              color: '#0ea5e9',
            },
          ]}
        />

        <CreateExpenseModal
          visible={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          onCreate={handleCreateExpense}
        />

        <InfoModal
          visible={infoOpen}
          title="Expenses"
          content={`
Expenses let you group your spending into a single bucket for a time period (typically a month) or a specific topic (e.g., **Vacation**, **Home Renovation**). Each bucket contains all the transactions for that period/topic so you can see where your money goes.

**What you can do:**
- Create a bucket for a month or a custom topic.
- Set a spending limit for the bucket to keep yourself on budget.
- Add transactions to the bucket as you spend.
- Categorize each transaction (e.g., Groceries, Dining, Transport) to get a detailed breakdown.
- Make expenses recurring and pre-load recurring transactions (like rent or subscriptions) each time a new recurring bucket is created.
- Archive older Expenses that should not occour primarly in the list.

**How it works (step by step):**
1. Create a new Expense bucket
Choose Month (e.g., "August 2025") or Topic (e.g., "Ski Trip").
2. Set a spending limit (optional)
Add a target budget for the bucket.
3. Add transactions as you go
Enter the amount, date, and assign a category.
4. Use recurring items (optional)
Mark common charges (rent, phone bill, gym) as recurring transactions.
When you create the next recurring bucket (e.g., next month), these transactions are auto-added so you don’t have to re-enter them.
5. Review your spending
See totals vs. limit and a category breakdown for that bucket to understand where your money went during that time/topic.

That’s it — Buckets organize your spending, limits keep you on track, categories show where the money goes, and recurring items save you time every month.`}
          markdown
          onClose={() => setInfoOpen(false)}
        />
      </View>
    </ScreenWrapper>
  );
}

function CreateExpenseModal({
  visible,
  onClose,
  onCreate,
}: {
  visible: boolean;
  onClose: () => void;
  onCreate: (payload: {
    title: string;
    currency?: string | null;
    monthlyRecurring?: boolean;
    spendingLimit?: number | null;
    skipTemplateIds?: string[];
  }) => void | Promise<void>;
}) {
  const [title, setTitle] = useState('');
  const [currency, setCurrency] = useState('€');
  const [monthlyRecurring, setMonthlyRecurring] = useState(false);
  const [spendingLimit, setSpendingLimit] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isValid = title.trim().length > 0;

  // Templates handling
  const [templates, setTemplates] = useState<
    Array<{ id: string; describtion: string; amount?: number }>
  >([]);
  const [selectedTemplateIds, setSelectedTemplateIds] = useState<string[]>([]);

  const { expenseTemplatesQuery } = useExpenses({
    includeTemplates: monthlyRecurring,
  });
  const { refetch: refetchTemplates } = expenseTemplatesQuery;

  const loadTemplates = useCallback(async () => {
    try {
      const { data } = await refetchTemplates();
      const list: Array<{ id: string; describtion: string; amount?: number }> =
        data?.getExpenseTransactionTemplates ?? [];
      setTemplates(list);
      const saved = (await preferences.getSelectedExpenseTemplateIds()) ?? null;
      if (saved && saved.length > 0) {
        const existing = list.filter(t => saved.includes(t.id)).map(t => t.id);
        setSelectedTemplateIds(
          existing.length > 0 ? existing : list.map(t => t.id),
        );
      } else {
        setSelectedTemplateIds(list.map(t => t.id));
      }
    } catch {
      setTemplates([]);
    }
  }, [refetchTemplates]);

  // Reset when closed so the next open is empty
  React.useEffect(() => {
    if (!visible) {
      setTitle('');
      setCurrency('€');
      setMonthlyRecurring(false);
      setSpendingLimit('');
      setTemplates([]);
      setSelectedTemplateIds([]);
      setIsSubmitting(false);
    }
  }, [visible]);

  // Load templates only when needed
  React.useEffect(() => {
    if (visible && monthlyRecurring) {
      void loadTemplates();
    }
  }, [visible, monthlyRecurring, loadTemplates]);

  return (
    <FormBottomSheet
      visible={visible}
      onClose={onClose}
      title="Create Expense"
      submitLabel={isSubmitting ? 'Creating...' : 'Create'}
      submitDisabled={!isValid || isSubmitting}
      onSubmit={async () => {
        if (!isValid) return;
        onClose();
        setIsSubmitting(true);
        const skipTemplateIds =
          monthlyRecurring && templates.length > 0
            ? templates
                .filter(t => !selectedTemplateIds.includes(t.id))
                .map(t => t.id)
            : undefined;
        const parsedLimit =
          spendingLimit.trim() && !Number.isNaN(Number(spendingLimit))
            ? parseInt(spendingLimit, 10)
            : null;
        void (async () => {
          try {
            await onCreate({
              title: title.trim(),
              currency: currency.trim() || null,
              monthlyRecurring,
              spendingLimit: parsedLimit,
              skipTemplateIds,
            });
            if (monthlyRecurring) {
              await preferences.setSelectedExpenseTemplateIds(
                selectedTemplateIds,
              );
            }
          } finally {
            setIsSubmitting(false);
            setTitle('');
            setCurrency('€');
            setMonthlyRecurring(false);
            setSpendingLimit('');
          }
        })();
      }}
    >
      <Text style={styles.modalLabel}>Title</Text>
      <Input
        value={title}
        onChangeText={setTitle}
        placeholder="e.g. Groceries"
      />
      <Text style={styles.modalLabel}>Currency</Text>
      <Input
        value={currency}
        onChangeText={setCurrency}
        placeholder="e.g. EUR"
        maxLength={6}
      />
      <Text style={styles.modalLabel}>Spending Limit</Text>
      <Input
        value={spendingLimit}
        onChangeText={setSpendingLimit}
        placeholder="e.g. 300"
        keyboardType="numeric"
        leftAdornment={<Text style={{ color: '#cbd5e1', fontSize: 16 }}>€</Text>}
      />

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: 8,
        }}
      >
        <Text style={styles.modalLabel}>Monthly recurring</Text>
        <Switch value={monthlyRecurring} onValueChange={setMonthlyRecurring} />
      </View>

      {monthlyRecurring && (
        <View style={{ marginTop: 8 }}>
          <Text style={styles.modalLabel}>Templates to include</Text>
          {templates.length === 0 ? (
            <Text style={{ color: '#94a3b8' }}>No templates available yet</Text>
          ) : (
            templates.map(t => {
              const checked = selectedTemplateIds.includes(t.id);
              return (
                <TouchableOpacity
                  key={t.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 6,
                  }}
                  onPress={() => {
                    setSelectedTemplateIds(prev =>
                      checked
                        ? prev.filter(id => id !== t.id)
                        : [...prev, t.id],
                    );
                  }}
                >
                  <Text style={{ color: '#f8fafc' }}>
                    {t.describtion}
                    {typeof t.amount === 'number' ? (
                      <Text style={{ color: '#94a3b8' }}>{`  ${Math.round(
                        t.amount,
                      ).toLocaleString()}`}</Text>
                    ) : null}
                  </Text>
                  <Switch
                    value={checked}
                    onValueChange={v => {
                      setSelectedTemplateIds(prev =>
                        v ? [...prev, t.id] : prev.filter(id => id !== t.id),
                      );
                    }}
                  />
                </TouchableOpacity>
              );
            })
          )}
        </View>
      )}
    </FormBottomSheet>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#0e0f14' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 24, fontWeight: '700', color: '#fff' },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  titleMeta: { color: '#94a3b8', fontSize: 12 },
  swipeContainer: { borderRadius: 12 },
  expenseItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    backgroundColor: '#1e212b',
    borderRadius: 12,
  },
  rowRight: { flexDirection: 'row', alignItems: 'center' },
  trailingControl: { marginLeft: 8 },
  sep: { height: 12 },
  expenseName: { color: '#fff', fontSize: 16, fontWeight: '700' },
  expenseSub: { color: '#94a3b8', marginTop: 4 },
  expenseSum: { color: '#f8fafc', fontSize: 16, fontWeight: '700' },
  modalLabel: { color: '#cbd5e1', fontSize: 12, marginBottom: 6 },
  listContent: { paddingBottom: 160 },
  archivedItem: { opacity: 0.6 },
  loadingItem: { opacity: 0.7 },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 48,
  },
  emptyTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  emptySub: {
    color: '#94a3b8',
    marginTop: 6,
    marginBottom: 12,
    textAlign: 'center',
  },
});
