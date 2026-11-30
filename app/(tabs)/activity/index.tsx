import React, { useCallback, useMemo, useState } from "react";
import { AccessibilityInfo, Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { openBrowserAsync } from "expo-web-browser";
import { Body, Button, Card, Chip, ErrorBox, Heading, LinkButton, Loading, NETWORK_ERROR, NumberTile, PressableBox } from "@/components/brand/ui";
import { UndoToast } from "@/components/brand/UndoToast";
import { ChangeCategorySheet, type Saved } from "@/components/activity/ChangeCategorySheet";
import { colors, fonts, minTouch, radius } from "@/constants/Theme";
import {
  listAccounts,
  listCategories,
  listTransactions,
  reviewGroups,
  suggestedTransfers,
  templateUrl,
  undoCorrection,
  type Account,
  type CategoryRef,
  type Transaction,
} from "@/utils/activityApi";
import { BY_COACH_EMPTY, changedMessage, isByCoach } from "@/utils/byCoach";
import { rowChip } from "@/components/activity/rowChip";
import { earliestDay, formatCount, formatDayWithWeekday, formatMoney, groupByDay, plural } from "@/utils/format";

const PER_PAGE = 50;

/**
 * C2: Activity tab root (bb-server/docs/product/SCREENS_ACTIVITY.md §1).
 * Client #22: rows the coach categorized show "by coach"; the "By coach"
 * filter (after a divider, combinable with an account) lists them; tapping
 * one opens Change category, with Undo afterwards.
 */
export default function ActivityScreen() {
  const router = useRouter();
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [categoryNames, setCategoryNames] = useState<Record<string, string>>({});
  const [reviewCount, setReviewCount] = useState(0);
  const [transfersCount, setTransfersCount] = useState(0);
  const [filter, setFilter] = useState<number | null>(null);
  const [byCoach, setByCoach] = useState(false);
  const [allCategories, setAllCategories] = useState<CategoryRef[]>([]);
  const [changing, setChanging] = useState<Transaction | null>(null);
  const [toast, setToast] = useState<{ message: string; correctionId: number } | null>(null);
  const [rows, setRows] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const load = useCallback(
    async (accountId: number | null, coachOnly: boolean) => {
      setLoading(true);
      setError(null);
      try {
        // C2b: "to review" is the Review screen's count (rows in a suggested
        // transfer pair are on Transfers instead).
        const [accs, cats, toReview, transfers, first] = await Promise.all([
          listAccounts(),
          listCategories(),
          reviewGroups().then((r) => r.remaining),
          suggestedTransfers().then((t) => t.total),
          listTransactions({ page: 1, per_page: PER_PAGE, ...(accountId ? { account_id: accountId } : {}), ...(coachOnly ? { source: "ai" as const } : {}) }),
        ]);
        setAccounts(accs);
        setCategoryNames(Object.fromEntries(cats.map((c) => [c.slug, c.name])));
        // Change category's "More…": every category except Transfers, as on Review.
        setAllCategories(cats.filter((c) => c.kind !== "transfer").map(({ id, slug, name }) => ({ id, slug, name })));
        setReviewCount(toReview);
        setTransfersCount(transfers);
        setRows(first.transactions);
        setTotal(first.total);
        setPage(1);
      } catch {
        setError(NETWORK_ERROR);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Reload whenever the tab comes back into view (e.g. after an import).
  useFocusEffect(
    useCallback(() => {
      load(filter, byCoach);
    }, [load, filter, byCoach])
  );

  const loadMore = async () => {
    if (loadingMore || rows.length >= total) return;
    setLoadingMore(true);
    try {
      const next = await listTransactions({
        page: page + 1,
        per_page: PER_PAGE,
        ...(filter ? { account_id: filter } : {}),
        ...(byCoach ? { source: "ai" as const } : {}),
      });
      setRows((current) => [...current, ...next.transactions]);
      setPage(page + 1);
    } catch {
      setError(NETWORK_ERROR);
    } finally {
      setLoadingMore(false);
    }
  };

  // After a change: the row loses its marker (and leaves the By coach list).
  const saved = (s: Saved) => {
    setChanging(null);
    const message = changedMessage(s.category.name, s.alsoUpdated);
    setToast({ message, correctionId: s.correctionId });
    AccessibilityInfo.announceForAccessibility(`${message}. Undo is available.`);
    load(filter, byCoach);
  };

  const undo = async () => {
    const t = toast;
    setToast(null);
    if (!t) return;
    try {
      await undoCorrection(t.correctionId);
      AccessibilityInfo.announceForAccessibility("Change undone.");
    } catch {
      setError(NETWORK_ERROR);
    }
    load(filter, byCoach);
  };

  const accountName = useMemo(() => Object.fromEntries((accounts ?? []).map((a) => [a.id, a.name])), [accounts]);
  const sections = useMemo(() => groupByDay(rows), [rows]);

  const noAccounts = !!accounts && accounts.length === 0;
  // Import with no accounts opens Add account first (it leads on to Import).
  const openImport = () => router.push(noAccounts ? "/activity/new-account" : "/activity/import");
  const dataThrough = earliestDay((accounts ?? []).map((a) => a.data_through));

  const header = (
    <View style={styles.headerBlock}>
      <View style={styles.titleRow}>
        <Heading>Activity</Heading>
        <Button label="Import" icon="push-outline" onPress={openImport} style={styles.importButton} />
      </View>
      {accounts ? (
        <View style={styles.summaryRow}>
          <Body secondary>
            {plural(accounts.length, "account")}
            {dataThrough ? ` · data through ${formatDayWithWeekday(dataThrough)}` : ""}
          </Body>
          <LinkButton label="Accounts" onPress={() => router.push("/activity/accounts")} />
        </View>
      ) : null}
      {reviewCount > 0 || transfersCount > 0 ? (
        <View style={styles.tiles}>
          {reviewCount > 0 ? (
            <Pressable
              style={styles.tileTouch}
              onPress={() => router.push("/activity/review")}
              accessibilityRole="button"
              accessibilityLabel={`${reviewCount} to review`}
            >
              <NumberTile value={formatCount(reviewCount)} label="to review" tone="outlinedReview" />
            </Pressable>
          ) : null}
          {transfersCount > 0 ? (
            <Pressable
              style={styles.tileTouch}
              onPress={() => router.push("/activity/transfers")}
              accessibilityRole="button"
              accessibilityLabel={`${transfersCount} transfers to confirm`}
            >
              <NumberTile value={formatCount(transfersCount)} label="transfers to confirm" tone="outlinedPositive" />
            </Pressable>
          ) : null}
          {reviewCount === 0 || transfersCount === 0 ? <View style={styles.tileTouch} /> : null}
        </View>
      ) : null}
      {accounts && accounts.length > 0 ? (
        <View style={styles.chips}>
          {accounts.length > 1 ? (
            <>
              <Chip size="large" label="All" selected={filter === null} onPress={() => setFilter(null)} />
              {accounts.map((a) => (
                <Chip size="large" key={a.id} label={a.name} selected={filter === a.id} onPress={() => setFilter(a.id)} />
              ))}
              <View style={styles.divider} accessible={false} importantForAccessibility="no" />
            </>
          ) : null}
          {/* An on/off filter that combines with the account chips (owner, 2026-11-30). */}
          <Chip size="large" label="By coach" selected={byCoach} onPress={() => setByCoach(!byCoach)} />
        </View>
      ) : null}
      {error ? <ErrorBox message={error} onRetry={() => load(filter, byCoach)} /> : null}
    </View>
  );

  if (loading && !accounts) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.pad}>{header}</View>
        <Loading />
      </SafeAreaView>
    );
  }

  if (noAccounts && !error) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={[styles.pad, styles.gap]}>
          {header}
          <Card style={styles.emptyCard}>
            <Body>Add an account, then import a CSV export from your bank to see your transactions here.</Body>
            <Button label="Add your first account" onPress={() => router.push("/activity/new-account")} />
            <LinkButton
              label="Download the CSV template"
              tone="chestnut"
              underline
              center
              onPress={() => openBrowserAsync(templateUrl())}
            />
          </Card>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <SectionList
        sections={sections}
        keyExtractor={(t) => String(t.id)}
        contentContainerStyle={styles.pad}
        ListHeaderComponent={header}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => load(filter, byCoach)} tintColor={colors.pine} />}
        renderSectionHeader={({ section }) => (
          <Text style={styles.day} accessibilityRole="header">
            {formatDayWithWeekday(section.title).toUpperCase()}
          </Text>
        )}
        renderItem={({ item }) => (
          <TransactionRow
            transaction={item}
            accountName={accountName[item.account_id]}
            categoryName={item.category ? categoryNames[item.category] ?? item.category : null}
            suggestionName={item.suggested_category ? categoryNames[item.suggested_category] ?? item.suggested_category : null}
            onChange={isByCoach(item) ? () => setChanging(item) : undefined}
          />
        )}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          !loading && !error ? (
            <Card>
              <Body>{byCoach ? BY_COACH_EMPTY : "No transactions yet. Import a CSV export from your bank."}</Body>
            </Card>
          ) : null
        }
        ListFooterComponent={loadingMore ? <Loading /> : null}
        stickySectionHeadersEnabled={false}
      />
      <ChangeCategorySheet transaction={changing} allCategories={allCategories} onClose={() => setChanging(null)} onSaved={saved} />
      {toast ? <UndoToast message={toast.message} onUndo={undo} onDone={() => setToast(null)} /> : null}
    </SafeAreaView>
  );
}

function TransactionRow({
  transaction,
  accountName,
  categoryName,
  suggestionName,
  onChange,
}: {
  transaction: Transaction;
  accountName?: string;
  categoryName: string | null;
  suggestionName?: string | null;
  /** Only for rows the coach categorized (client #22): opens Change category. */
  onChange?: () => void;
}) {
  const money = formatMoney(transaction.amount);
  const content = (
    <>
      <View style={styles.rowMain}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {transaction.description}
        </Text>
        <View style={styles.rowMeta}>
          <Chip {...rowChip(transaction, categoryName, suggestionName ?? null)} />
          {onChange ? (
            <View style={styles.marker}>
              <Ionicons name="sparkles-outline" size={13} color={colors.pine} />
              <Text style={styles.markerText}>by coach</Text>
            </View>
          ) : null}
          {accountName ? <Body secondary>{accountName}</Body> : null}
        </View>
      </View>
      <Text style={[styles.amount, { color: money.direction === "in" ? colors.pine : colors.bark }]}>{money.text}</Text>
    </>
  );
  if (!onChange) {
    return (
      <View style={styles.row} accessible accessibilityLabel={`${transaction.description}, ${money.text}`}>
        {content}
      </View>
    );
  }
  return (
    <PressableBox
      style={styles.row}
      onPress={onChange}
      accessibilityRole="button"
      accessibilityLabel={`${transaction.description}, ${money.text}, ${categoryName ?? "no category"}, categorized by your coach`}
      accessibilityHint="Opens Change category"
    >
      {content}
    </PressableBox>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.birch },
  pad: { padding: 20, paddingBottom: 40 },
  gap: { gap: 16 },
  emptyCard: { padding: 20, gap: 14 },
  headerBlock: { gap: 12, marginBottom: 8 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  importButton: { paddingHorizontal: 16 },
  summaryRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  tiles: { flexDirection: "row", gap: 12 },
  tileTouch: { flex: 1 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
  divider: { width: 1, height: 28, backgroundColor: colors.line, marginHorizontal: 4 },
  marker: { flexDirection: "row", alignItems: "center", gap: 3 },
  markerText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.pine },
  day: { fontFamily: fonts.bodySemiBold, fontSize: 13, letterSpacing: 0.8, color: colors.dayHeader, marginTop: 16, marginBottom: 8 },
  row: {
    backgroundColor: colors.card,
    borderRadius: radius.card,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 8,
    minHeight: minTouch,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  rowMain: { flex: 1, gap: 4 },
  rowTitle: { fontFamily: fonts.bodySemiBold, fontSize: 15, color: colors.bark },
  rowMeta: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  amount: { fontFamily: fonts.bodySemiBold, fontSize: 17 },
});
