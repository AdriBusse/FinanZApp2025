import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { ArrowLeft, Plus, Info } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ScreenWrapper from '../components/layout/ScreenWrapper';
import FormBottomSheet, {
  formStyles as commonFormStyles,
} from '../components/FormBottomSheet';
import Input from '../components/atoms/Input';
import Dropdown from '../components/atoms/Dropdown';
import RoundedButton from '../components/atoms/RoundedButton';
import FloatingActionButton from '../components/atoms/FloatingActionButton';
import InfoModal from '../components/atoms/InfoModal';
import {
  RowContextMenuButton,
  SwipeableDeleteRow,
} from '../components/molecules/SwipeableDeleteRow';
import { useExpenses } from '../hooks/useExpenses';

interface TemplateItem {
  id: string;
  describtion: string;
  amount: number;
  category?: TemplateCategory | null;
}

type TemplateCategory = {
  id: string;
  name: string;
  icon?: string | null;
  color?: string | null;
};

type ExpenseTemplatesData = {
  getExpenseTransactionTemplates?: TemplateItem[];
};

type ExpenseCategoriesData = {
  getExpenseCategories?: TemplateCategory[];
};

export default function ExpenseTemplates() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState<TemplateItem | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const {
    expenseTemplatesQuery,
    categoriesQuery,
    createTemplate,
    updateTemplate,
    deleteTemplate,
  } = useExpenses({
    includeList: false,
    includeTemplates: true,
    includeCategories: true,
  });
  const { data: templatesData, refetch: refetchTemplates } =
    expenseTemplatesQuery as typeof expenseTemplatesQuery & {
      data?: ExpenseTemplatesData;
    };
  const {
    data: categoriesData,
    refetch: refetchCategories,
  } = categoriesQuery as typeof categoriesQuery & {
    data?: ExpenseCategoriesData;
  };
  const categories = categoriesData?.getExpenseCategories ?? [];

  const load = useCallback(async () => {
    const { data } = (await refetchTemplates()) as {
      data?: ExpenseTemplatesData;
    };
    setTemplates(data?.getExpenseTransactionTemplates ?? []);
  }, [refetchTemplates]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([load(), refetchCategories()]);
    } finally {
      setRefreshing(false);
    }
  }, [load, refetchCategories]);

  useEffect(() => {
    if (templatesData?.getExpenseTransactionTemplates) {
      setTemplates(templatesData.getExpenseTransactionTemplates);
    }
  }, [templatesData]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <ScreenWrapper scrollable={false}>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            accessibilityLabel="Back"
            style={styles.backBtn}
            activeOpacity={0.7}
          >
            <ArrowLeft color="#cbd5e1" size={22} />
          </TouchableOpacity>
          <Text style={styles.title}>Expense Templates</Text>
          <TouchableOpacity
            onPress={() => setInfoOpen(true)}
            accessibilityLabel="About templates"
            activeOpacity={0.7}
          >
            <Info color="#94a3b8" size={20} />
          </TouchableOpacity>
        </View>

        <FlatList
          data={templates}
          keyExtractor={t => t.id}
          ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
          contentContainerStyle={{ paddingBottom: 120 }}
          refreshing={refreshing}
          onRefresh={handleRefresh}
          ListEmptyComponent={() => (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyTitle}>No templates yet</Text>
              <Text style={styles.emptySub}>
                Create templates to speed up recurring entries.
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
                title="Create Template"
                onPress={() => setCreateOpen(true)}
                fullWidth
                style={{ marginTop: 12 }}
              />
            </View>
          )}
          renderItem={({ item }) => {
            const confirmDeleteTemplate = () => {
              Alert.alert('Delete Template', 'Are you sure?', [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete',
                  style: 'destructive',
                  onPress: async () => {
                    await deleteTemplate(item.id);
                    await load();
                  },
                },
              ]);
            };
            return (
              <SwipeableDeleteRow
                onDelete={confirmDeleteTemplate}
                containerStyle={styles.swipeContainer}
                deleteAccessibilityLabel="Delete template"
              >
                <TouchableOpacity
                  style={styles.itemRow}
                  onPress={() => setEditOpen(item)}
                  activeOpacity={0.7}
                >
                  <View style={styles.itemContent}>
                    <Text style={styles.itemTitle}>{item.describtion}</Text>
                    <Text style={styles.itemSub}>
                      {`${Math.round(item.amount).toLocaleString()}`}
                      {item.category ? ` • ${item.category.name}` : ''}
                    </Text>
                  </View>
                  <RowContextMenuButton
                    onDelete={confirmDeleteTemplate}
                    accessibilityLabel="Template options"
                    style={styles.trailingControl}
                  />
                </TouchableOpacity>
              </SwipeableDeleteRow>
            );
          }}
        />

        {/* Floating action button for creating new templates */}
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            right: 16,
            bottom: 16 + (insets.bottom || 0),
          }}
        >
          <FloatingActionButton
            onPress={() => setCreateOpen(true)}
            color="#22c55e"
            accessibilityLabel="New template"
          >
            <Plus color="#ffffff" size={24} />
          </FloatingActionButton>
        </View>

        <TemplateFormSheet
          title="Create Template"
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onSubmit={async data => {
            await createTemplate(
              data.describtion,
              data.amount,
              data.categoryId || undefined,
            );
            setCreateOpen(false);
            await load();
          }}
          categories={categories}
          onRefreshCategories={refetchCategories}
        />

        <TemplateFormSheet
          title="Edit Template"
          open={!!editOpen}
          initial={editOpen ?? undefined}
          onClose={() => setEditOpen(null)}
          onSubmit={async data => {
            if (!editOpen?.id) return;
            await updateTemplate(
              editOpen.id,
              data.describtion,
              data.amount,
              data.categoryId || undefined,
            );
            setEditOpen(null);
            await load();
          }}
          categories={categories}
          onRefreshCategories={refetchCategories}
        />
        <InfoModal
          visible={infoOpen}
          title="Expense Templates"
          content="Templates store frequently used transaction details (description, amount, optional category). Use them to add recurring expenses faster from any expense screen."
          onClose={() => setInfoOpen(false)}
        />
      </View>
    </ScreenWrapper>
  );
}

function TemplateFormSheet({
  open,
  onClose,
  onSubmit,
  title,
  initial,
  categories,
  onRefreshCategories,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (vars: {
    describtion: string;
    amount: number;
    categoryId?: string | null;
  }) => Promise<void>;
  title: string;
  initial?: TemplateItem;
  categories: TemplateCategory[];
  onRefreshCategories: () => Promise<any>;
}) {
  const [describtion, setDescribtion] = useState('');
  const [amount, setAmount] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      if (categories.length === 0) void onRefreshCategories();
      if (initial) {
        setDescribtion(initial.describtion || '');
        setAmount(String(Math.round(initial.amount)));
        setSelectedCategoryId(initial.category?.id ?? null);
      } else {
        setDescribtion('');
        setAmount('');
        setSelectedCategoryId(null);
      }
    }
  }, [open, initial, categories.length, onRefreshCategories]);

  const options = useMemo(() => {
    return [
      { id: '', label: 'No category' },
      ...categories.map(c => ({
        id: c.id,
        label: c.name,
        icon: c.icon || undefined,
        color: c.color || undefined,
      })),
    ];
  }, [categories]);

  const isValid =
    describtion.trim().length > 0 &&
    amount.trim().length > 0 &&
    !Number.isNaN(Number(amount));

  return (
    <FormBottomSheet
      visible={open}
      onClose={onClose}
      title={title}
      submitDisabled={!isValid || submitting}
      onSubmit={async () => {
        if (!isValid) return;
        try {
          setSubmitting(true);
          await onSubmit({
            describtion: describtion.trim(),
            amount: parseFloat(amount),
            categoryId: selectedCategoryId || undefined,
          });
        } finally {
          setSubmitting(false);
        }
      }}
    >
      <View style={{ paddingBottom: 16 }}>
        <Text style={commonFormStyles.modalLabel}>Description</Text>
        <Input
          value={describtion}
          onChangeText={setDescribtion}
          placeholder="e.g. Monthly rent"
        />

        <Text style={commonFormStyles.modalLabel}>Amount</Text>
        <Input
          value={amount}
          onChangeText={setAmount}
          placeholder="e.g. 900"
          keyboardType="numeric"
        />

        <Dropdown
          label="Category"
          value={selectedCategoryId}
          options={options}
          onSelect={opt => setSelectedCategoryId(opt.id || null)}
          placeholder="Select a category (optional)"
          iconColor="#3b82f6"
        />
      </View>
    </FormBottomSheet>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: '#0e0f14' },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(148,163,184,0.15)',
  },
  title: { color: '#fff', fontSize: 20, fontWeight: '800' },
  swipeContainer: { borderRadius: 12 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1e212b',
    padding: 12,
    borderRadius: 12,
  },
  itemContent: { flex: 1 },
  trailingControl: { marginLeft: 8 },
  itemTitle: { color: '#f8fafc', fontSize: 16, fontWeight: '700' },
  itemSub: { color: '#94a3b8', marginTop: 2 },
  emptyWrap: { alignItems: 'center', justifyContent: 'center', marginTop: 48 },
  emptyTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  emptySub: {
    color: '#94a3b8',
    marginTop: 6,
    marginBottom: 12,
    textAlign: 'center',
  },
});
