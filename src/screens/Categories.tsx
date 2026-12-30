import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Edit, Info, Plus } from 'lucide-react-native';
import ScreenWrapper from '../components/layout/ScreenWrapper';
import { useExpenses } from '../hooks/useExpenses';
import InfoModal from '../components/atoms/InfoModal';
import IconSymbol from '../components/atoms/IconSymbol';
import RoundedButton from '../components/atoms/RoundedButton';
import FloatingActionButton from '../components/atoms/FloatingActionButton';
import {
  RowContextMenuButton,
  SwipeableDeleteRow,
} from '../components/molecules/SwipeableDeleteRow';

const DEFAULT_ACCENT = '#3b82f6';
const EMPTY_CATEGORIES: any[] = [];

function resolveAccentColor(color?: string | null) {
  return color && /^#[0-9a-f]{6}$/i.test(color) ? color : DEFAULT_ACCENT;
}

export default function Categories() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { categoriesQuery, deleteCategory } = useExpenses({
    includeList: false,
    includeCategories: true,
  });
  const { data: categoriesData, loading, error, refetch } = categoriesQuery;
  const categories = categoriesData?.getExpenseCategories ?? EMPTY_CATEGORIES;
  const [infoOpen, setInfoOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingDeletes, setPendingDeletes] = useState<Record<string, true>>(
    {},
  );

  useEffect(() => {
    void refetch();
  }, [refetch]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  const handleCreateCategory = () => {
    navigation.navigate('CreateCategory');
  };

  const handleEditCategory = (category: any) => {
    navigation.navigate('CreateCategory', { category });
  };

  const handleDeleteCategory = (category: any) => {
    Alert.alert(
      'Delete Category',
      `Are you sure you want to delete "${category.name}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setPendingDeletes(prev => ({ ...prev, [category.id]: true }));
            try {
              await deleteCategory(category.id);
            } catch (err) {
              console.error('Error deleting category:', err);
              Alert.alert(
                'Error',
                'Failed to delete category. Please try again.',
              );
            } finally {
              setPendingDeletes(prev => {
                const next = { ...prev };
                delete next[category.id];
                return next;
              });
            }
          },
        },
      ],
    );
  };

  const renderCategory = ({ item }: { item: any }) => {
    const accent = resolveAccentColor(item.color);
    const isDeleting = !!pendingDeletes[item.id];

    return (
      <SwipeableDeleteRow
        onDelete={() => handleDeleteCategory(item)}
        disabled={isDeleting}
        containerStyle={styles.swipeContainer}
        deleteAccessibilityLabel="Delete category"
      >
        <TouchableOpacity
          style={[styles.categoryItem, isDeleting && styles.loadingItem]}
          onPress={() => handleEditCategory(item)}
          disabled={isDeleting}
          activeOpacity={0.7}
        >
          <View
            style={[
              styles.iconBadge,
              {
                backgroundColor: `${accent}22`,
                borderColor: `${accent}55`,
              },
            ]}
          >
            <IconSymbol name={item.icon || 'tag'} size={20} color={accent} />
          </View>
          <View style={styles.categoryInfo}>
            <Text style={styles.categoryName} numberOfLines={1}>
              {item.name}
            </Text>
          </View>
          {isDeleting ? (
            <ActivityIndicator
              size="small"
              color="#60a5fa"
              style={styles.trailingControl}
            />
          ) : (
            <RowContextMenuButton
              onDelete={() => handleDeleteCategory(item)}
              extraActions={[
                {
                  label: 'Edit',
                  icon: <Edit color="#60a5fa" size={16} />,
                  onPress: () => handleEditCategory(item),
                },
              ]}
              accessibilityLabel="Category options"
              style={styles.trailingControl}
            />
          )}
        </TouchableOpacity>
      </SwipeableDeleteRow>
    );
  };

  const isInitialLoading = !categoriesData && loading;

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
            <ArrowLeft color="#cbd5e1" size={20} />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.title}>Categories</Text>
            {categories.length > 0 && (
              <Text style={styles.titleMeta}>
                {categories.length}{' '}
                {categories.length === 1 ? 'category' : 'categories'}
              </Text>
            )}
          </View>
          <TouchableOpacity
            onPress={() => setInfoOpen(true)}
            accessibilityLabel="About categories"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            activeOpacity={0.7}
          >
            <Info color="#94a3b8" size={20} />
          </TouchableOpacity>
        </View>

        {isInitialLoading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#60a5fa" />
            <Text style={styles.loadingText}>Loading categories...</Text>
          </View>
        ) : error && !categoriesData ? (
          <View style={styles.center}>
            <Text style={styles.errorText}>
              {error?.message || 'Failed to load categories'}
            </Text>
            <RoundedButton
              title="Retry"
              onPress={() => {
                void refetch();
              }}
              style={styles.emptyCta}
            />
          </View>
        ) : (
          <FlatList
            data={categories}
            keyExtractor={item => item.id}
            renderItem={renderCategory}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            refreshing={refreshing}
            onRefresh={handleRefresh}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyTitle}>No categories yet</Text>
                <Text style={styles.emptySub}>
                  Create your first category to organize your expenses and see
                  spending breakdowns.
                </Text>
                <TouchableOpacity
                  onPress={() => setInfoOpen(true)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.infoLink}>What is this?</Text>
                </TouchableOpacity>
                <RoundedButton
                  title="Create Category"
                  onPress={handleCreateCategory}
                  fullWidth
                  style={styles.emptyCta}
                />
              </View>
            }
          />
        )}

        <View
          pointerEvents="box-none"
          style={[styles.fabWrap, { bottom: 16 + (insets.bottom || 0) }]}
        >
          <FloatingActionButton
            onPress={handleCreateCategory}
            color="#22c55e"
            accessibilityLabel="Create category"
          >
            <Plus color="#ffffff" size={24} />
          </FloatingActionButton>
        </View>

        <InfoModal
          visible={infoOpen}
          title="Categories"
          content="Categories help you organize expense transactions. Assign a category (e.g., Food, Transport) to analyze spending by type. Tap any category to edit it, or swipe left to delete."
          onClose={() => setInfoOpen(false)}
        />
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#0e0f14',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  backBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(148,163,184,0.15)',
  },
  headerCenter: {
    alignItems: 'center',
  },
  title: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '800',
  },
  titleMeta: {
    color: '#94a3b8',
    fontSize: 12,
    marginTop: 2,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    color: '#94a3b8',
    fontSize: 14,
    marginTop: 12,
  },
  errorText: {
    color: '#ef4444',
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 12,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 48,
    paddingHorizontal: 12,
  },
  emptyTitle: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
  },
  emptySub: {
    color: '#94a3b8',
    marginTop: 6,
    marginBottom: 12,
    textAlign: 'center',
    lineHeight: 20,
  },
  infoLink: {
    color: '#93c5fd',
    fontWeight: '700',
  },
  emptyCta: {
    marginTop: 14,
  },
  listContent: {
    paddingBottom: 120,
  },
  swipeContainer: {
    borderRadius: 12,
    marginBottom: 10,
  },
  categoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e212b',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#374151',
    padding: 12,
  },
  loadingItem: {
    opacity: 0.7,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  categoryInfo: {
    flex: 1,
    paddingRight: 8,
  },
  categoryName: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '700',
  },
  trailingControl: {
    marginLeft: 6,
  },
  fabWrap: {
    position: 'absolute',
    right: 16,
  },
});
