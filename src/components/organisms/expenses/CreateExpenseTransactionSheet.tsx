import React, { useMemo, useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Switch,
  TextInput,
  FlatList,
  ActivityIndicator,
  Keyboard,
} from 'react-native';
import { useQuery } from '@apollo/client/react';
import { useNavigation } from '@react-navigation/native';
import { Calendar as CalendarIcon } from 'lucide-react-native';
import FormBottomSheet from '../../FormBottomSheet';
import Calendar from '../../atoms/Calendar';
import { preferences } from '../../../services/preferences';
import { GET_EXPENSE_CATEGORIES_BY_USAGE } from '../../../queries/GetExpenseCategories';
import { GET_EXPENSE_TRANSACTION_TITLE_SUGGESTIONS } from '../../../queries/GetExpenseTransactionTitleSuggestions';
import type { IGetExpenseCategories } from '../../../queries/types/IGetExpenseCategories';
import IconSymbol from '../../atoms/IconSymbol';

const EMPTY_CATEGORIES: IGetExpenseCategories['getExpenseCategories'] = [];
const ACCENT = '#3b82f6';
const SHORTCUT_COUNT = 5;

function CategoryOptionSeparator() {
  return <View style={styles.separator} />;
}

function CategoryTile({
  label,
  icon,
  color,
  selected,
  opensList,
  onPress,
}: {
  label: string;
  icon: string;
  color?: string | null;
  selected: boolean;
  opensList?: boolean;
  onPress: () => void;
}) {
  const accent = color && /^#[0-9a-f]{6}$/i.test(color) ? color : ACCENT;

  return (
    <TouchableOpacity
      style={[
        styles.categoryTile,
        selected && { borderColor: accent, backgroundColor: `${accent}26` },
      ]}
      accessibilityRole="button"
      accessibilityLabel={
        opensList
          ? selected
            ? `All categories, selected ${label}`
            : 'All categories'
          : label
      }
      accessibilityState={{ selected }}
      activeOpacity={0.8}
      onPress={onPress}
    >
      <IconSymbol name={icon} size={22} color={accent} />
      <Text
        numberOfLines={1}
        style={[styles.tileLabel, selected && styles.tileLabelSelected]}
      >
        {label}
      </Text>
      {opensList && selected && (
        <View style={styles.moreIndicator}>
          <IconSymbol name="chevron-down" size={13} color={accent} />
        </View>
      )}
    </TouchableOpacity>
  );
}

export default function CreateExpenseTransactionSheet({
  open,
  onClose,
  onCreate,
  currency,
}: {
  open: boolean;
  onClose: () => void;
  onCreate?: (
    amount: number,
    describtion: string,
    categoryId: string,
    dateMs: number,
    autoCategorize?: boolean,
  ) => void | Promise<void>;
  currency?: string;
}) {
  const navigation = useNavigation<any>();
  const [amount, setAmount] = useState('');
  const [amountFocused, setAmountFocused] = useState(false);
  const [describtion, setDescribtion] = useState('');
  const [titleFocused, setTitleFocused] = useState(false);
  const [debouncedTitlePrefix, setDebouncedTitlePrefix] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    null,
  );
  const [autoCategorize, setAutoCategorize] = useState(false);
  // Date state (defaults to today)
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth()); // 0-11
  const [day, setDay] = useState(now.getDate());

  const {
    data: categoriesData,
    loading,
    error: categoryError,
    refetch,
  } = useQuery<IGetExpenseCategories>(GET_EXPENSE_CATEGORIES_BY_USAGE, {
    skip: !open,
    fetchPolicy: 'cache-and-network',
  });
  const categories = categoriesData?.getExpenseCategories ?? EMPTY_CATEGORIES;
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const amountInputRef = useRef<TextInput | null>(null);

  const titlePrefix = describtion.trim();
  const searchableTitle = Array.from(titlePrefix).length >= 2;
  useEffect(() => {
    if (!open || !titleFocused || !searchableTitle) return;
    const timer = setTimeout(() => setDebouncedTitlePrefix(titlePrefix), 200);
    return () => clearTimeout(timer);
  }, [open, titleFocused, searchableTitle, titlePrefix]);

  const showTitleSuggestions =
    open &&
    titleFocused &&
    (!titlePrefix || (searchableTitle && titlePrefix === debouncedTitlePrefix));
  const { data: suggestionsData, loading: suggestionsLoading } = useQuery<
    { getExpenseTransactionTitleSuggestions: string[] },
    { prefix: string }
  >(GET_EXPENSE_TRANSACTION_TITLE_SUGGESTIONS, {
    variables: { prefix: titlePrefix },
    skip: !showTitleSuggestions,
    fetchPolicy: 'no-cache',
  });
  const titleSuggestions =
    showTitleSuggestions && !suggestionsLoading
      ? suggestionsData?.getExpenseTransactionTitleSuggestions ?? []
      : [];

  // Load persisted autocategorize default when opening
  useEffect(() => {
    if (open) {
      preferences
        .getTxAutoCategorizeDefault()
        .then(v => setAutoCategorize(!!v))
        .catch(() => {});
      setTimeout(() => amountInputRef.current?.focus(), 50);
    }
  }, [open]);

  // Reset form when sheet closes
  useEffect(() => {
    if (!open) {
      setAmount('');
      setAmountFocused(false);
      setDescribtion('');
      setTitleFocused(false);
      setDebouncedTitlePrefix('');
      setSelectedCategoryId(null);
      setCategoryOpen(false);
      setSubmitting(false);
      const t = new Date();
      setYear(t.getFullYear());
      setMonth(t.getMonth());
      setDay(t.getDate());
    }
  }, [open]);

  // Clamp day when month/year changes
  useEffect(() => {
    const max = new Date(year, month + 1, 0).getDate();
    if (day > max) setDay(max);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month]);

  const selectedCategoryIndex = categories.findIndex(
    category => category.id === selectedCategoryId,
  );
  const moreSelection =
    selectedCategoryIndex >= SHORTCUT_COUNT
      ? categories[selectedCategoryIndex]
      : undefined;
  const openCreateCategory = () => {
    setCategoryOpen(false);
    onClose();
    navigation.navigate('CreateCategory');
  };
  const renderCategoryTile = (index: number) => {
    const category = categories[index];
    if (category) {
      return (
        <CategoryTile
          key={category.id}
          label={category.name}
          icon={category.icon || 'tag'}
          color={category.color}
          selected={category.id === selectedCategoryId}
          onPress={() =>
            setSelectedCategoryId(
              category.id === selectedCategoryId ? null : category.id,
            )
          }
        />
      );
    }
    if (!categoriesData) {
      return (
        <View
          key={`empty-${index}`}
          style={[styles.categoryTile, styles.emptyTile]}
        />
      );
    }
    return (
      <TouchableOpacity
        key={`empty-${index}`}
        style={[styles.categoryTile, styles.emptyTile]}
        accessibilityRole="button"
        accessibilityLabel="Create category"
        activeOpacity={0.8}
        onPress={openCreateCategory}
      >
        <IconSymbol name="plus" size={22} color="#94a3b8" />
      </TouchableOpacity>
    );
  };
  const categoryOptions = useMemo(
    () => [
      { id: '', name: 'No category', icon: 'x', color: ACCENT },
      ...categories,
      ...(categoriesData && categories.length === 0
        ? [
            {
              id: 'create_new',
              name: 'Create New Category',
              icon: 'plus',
              color: ACCENT,
            },
          ]
        : []),
    ],
    [categories, categoriesData],
  );

  const isValid =
    amount.trim().length > 0 &&
    describtion.trim().length > 0 &&
    !isNaN(Number(amount));

  const selectedDate = useMemo(
    () => new Date(year, month, day, 12, 0, 0),
    [year, month, day],
  );

  const handleSubmit = async () => {
    if (!isValid) return;
    const createdAmount = Number(amount);
    const createdDesc = describtion;
    const createdCategoryId = selectedCategoryId || '';
    const createdDateMs = Math.floor(selectedDate.getTime());

    onClose();
    setSubmitting(true);
    void preferences.setTxAutoCategorizeDefault(autoCategorize);
    void (async () => {
      try {
        await onCreate?.(
          createdAmount,
          createdDesc,
          createdCategoryId,
          createdDateMs,
          autoCategorize,
        );
      } catch (error) {
        console.error('Error creating transaction:', error);
      } finally {
        setSubmitting(false);
      }
    })();
  };

  const formattedDate = `${String(selectedDate.getDate()).padStart(
    2,
    '0',
  )}.${String(selectedDate.getMonth() + 1).padStart(
    2,
    '0',
  )}.${selectedDate.getFullYear()}`;

  return (
    <FormBottomSheet
      visible={open}
      onClose={onClose}
      title="New Transaction"
      submitDisabled={!isValid || submitting}
      heightPercent={0.85}
      contentPaddingBottom={4}
      footerMarginTop={4}
      onSubmit={handleSubmit}
    >
      <View style={styles.sheetContent}>
        <View>
          <Text style={styles.amountLabel}>Amount</Text>
          <View
            testID="amount-input-container"
            style={[styles.amountRow, amountFocused && styles.inputFocused]}
          >
            <Text style={styles.amountCurrency}>{currency || '€'}</Text>
            <TextInput
              ref={amountInputRef}
              value={amount}
              onChangeText={setAmount}
              onFocus={() => setAmountFocused(true)}
              onBlur={() => setAmountFocused(false)}
              keyboardType="numeric"
              placeholder="0.00"
              placeholderTextColor="#6b7280"
              style={styles.amountInput}
            />
          </View>
        </View>

        <View style={styles.formBlock}>
          <View>
            <Text style={styles.sectionLabel}>Title</Text>
            <View
              testID="title-input-container"
              style={[styles.titleRow, titleFocused && styles.inputFocused]}
            >
              <TextInput
                value={describtion}
                onChangeText={setDescribtion}
                onFocus={() => setTitleFocused(true)}
                onBlur={() => setTitleFocused(false)}
                placeholder="Groceries from Whole Foods"
                placeholderTextColor="#6b7280"
                returnKeyType="next"
                style={styles.titleInput}
              />
            </View>
            {titleSuggestions.length > 0 && (
              <View style={styles.titleSuggestions}>
                {titleSuggestions.map((title, index) => (
                  <TouchableOpacity
                    key={`${index}:${title}`}
                    accessibilityRole="button"
                    accessibilityLabel={title}
                    style={styles.titleSuggestion}
                    onPress={() => {
                      setDescribtion(title);
                      setTitleFocused(false);
                      Keyboard.dismiss();
                    }}
                  >
                    <Text style={styles.titleSuggestionText} numberOfLines={1}>
                      {title}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>

          <View>
            <View style={styles.categoryHeader}>
              <Text style={styles.sectionLabel}>Category</Text>
              {!categoriesData && loading && (
                <ActivityIndicator size="small" color={ACCENT} />
              )}
            </View>
            <View style={styles.categoryGrid}>
              <View style={styles.categoryRow}>
                {[0, 1, 2].map(renderCategoryTile)}
              </View>
              <View style={styles.categoryRow}>
                {[3, 4].map(renderCategoryTile)}
                <CategoryTile
                  label={moreSelection?.name ?? 'More'}
                  icon={
                    moreSelection ? moreSelection.icon || 'tag' : 'ellipsis'
                  }
                  color={moreSelection?.color}
                  selected={!!moreSelection}
                  opensList
                  onPress={() => setCategoryOpen(true)}
                />
              </View>
            </View>
          </View>
          <View>
            <Text style={styles.sectionLabel}>Date</Text>
            <TouchableOpacity
              style={styles.dateInput}
              onPress={() => setCalendarOpen(true)}
              activeOpacity={0.8}
            >
              <Text style={styles.dateText}>{formattedDate}</Text>
              <CalendarIcon color={ACCENT} size={18} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.inlineRow}>
          <Text style={styles.sectionLabel}>Auto categorize</Text>
          <Switch
            value={autoCategorize}
            onValueChange={async v => {
              setAutoCategorize(v);
              try {
                await preferences.setTxAutoCategorizeDefault(v);
              } catch {}
            }}
          />
        </View>

        <Modal
          visible={calendarOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setCalendarOpen(false)}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setCalendarOpen(false)}
          >
            <View style={styles.modalContent}>
              <Calendar
                value={selectedDate}
                onChange={d => {
                  setYear(d.getFullYear());
                  setMonth(d.getMonth());
                  setDay(d.getDate());
                  setCalendarOpen(false);
                }}
              />
            </View>
          </TouchableOpacity>
        </Modal>

        <Modal
          visible={categoryOpen}
          transparent
          animationType="slide"
          onRequestClose={() => setCategoryOpen(false)}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setCategoryOpen(false)}
          >
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Select Category</Text>
                <TouchableOpacity onPress={() => setCategoryOpen(false)}>
                  <Text style={styles.closeButton}>✕</Text>
                </TouchableOpacity>
              </View>
              <FlatList
                data={categoryOptions}
                keyExtractor={item => item.id}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={[
                      styles.option,
                      (item.id || '') === (selectedCategoryId || '') &&
                        styles.optionSelected,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{
                      selected: item.id === (selectedCategoryId || ''),
                    }}
                    onPress={() => {
                      if (item.id === 'create_new') {
                        openCreateCategory();
                        return;
                      }
                      setSelectedCategoryId(item.id || null);
                      setCategoryOpen(false);
                    }}
                    activeOpacity={0.7}
                  >
                    <View style={styles.optionContent}>
                      <IconSymbol
                        name={item.icon || 'tag'}
                        size={18}
                        color={item.color || ACCENT}
                      />
                      <Text style={styles.optionText}>{item.name}</Text>
                    </View>
                  </TouchableOpacity>
                )}
                ItemSeparatorComponent={CategoryOptionSeparator}
                showsVerticalScrollIndicator={false}
              />
              {categoryError && !categoriesData && !loading && (
                <TouchableOpacity
                  style={styles.option}
                  onPress={() => refetch().catch(() => {})}
                  accessibilityRole="button"
                >
                  <Text style={styles.optionText}>
                    Retry loading categories
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </TouchableOpacity>
        </Modal>
      </View>
    </FormBottomSheet>
  );
}

const styles = StyleSheet.create({
  sheetContent: {
    flex: 1,
    gap: 16,
  },
  sectionLabel: {
    color: '#94a3b8',
    fontSize: 14,
    marginBottom: 4,
  },
  amountLabel: {
    color: '#94a3b8',
    fontSize: 14,
    marginBottom: 2,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1f2937',
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'transparent',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  amountCurrency: {
    color: '#9ca3af',
    fontSize: 18,
    fontWeight: '700',
    marginRight: 12,
  },
  amountInput: {
    flex: 1,
    color: '#f8fafc',
    fontSize: 40,
    fontWeight: '800',
  },
  formBlock: {
    gap: 10,
  },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  categoryGrid: {
    gap: 8,
  },
  categoryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  categoryTile: {
    flex: 1,
    minWidth: 0,
    minHeight: 62,
    paddingHorizontal: 6,
    paddingVertical: 8,
    gap: 4,
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 12,
    backgroundColor: '#1f2937',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTile: {
    backgroundColor: 'transparent',
    borderStyle: 'dashed',
  },
  tileLabel: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '600',
    maxWidth: '100%',
  },
  tileLabelSelected: {
    color: '#f8fafc',
  },
  moreIndicator: {
    position: 'absolute',
    top: 4,
    right: 4,
  },
  dateInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 56,
    backgroundColor: '#1f2937',
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  dateText: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '600',
  },
  titleRow: {
    backgroundColor: '#1f2937',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'transparent',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  inputFocused: {
    borderColor: '#60a5fa',
    boxShadow: '0 0 10px 1px rgba(59, 130, 246, 0.55)',
  },
  titleInput: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '600',
  },
  titleSuggestions: {
    marginTop: 4,
    backgroundColor: '#1f2937',
    borderRadius: 12,
    borderColor: '#374151',
    borderWidth: 1,
  },
  titleSuggestion: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  titleSuggestionText: {
    color: '#cbd5e1',
    fontSize: 16,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  pressWrapper: {
    position: 'relative',
  },
  pressOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#111827',
    borderRadius: 12,
    width: '90%',
    maxHeight: '70%',
    overflow: 'hidden',
    padding: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
  },
  modalTitle: {
    color: '#f8fafc',
    fontSize: 18,
    fontWeight: '700',
  },
  closeButton: {
    color: '#94a3b8',
    fontSize: 20,
    padding: 4,
  },
  option: {
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  optionSelected: {
    backgroundColor: '#1f2937',
    borderRadius: 8,
  },
  optionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  optionText: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '600',
  },
  separator: {
    height: 1,
    backgroundColor: '#374151',
  },
});
