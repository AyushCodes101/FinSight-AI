import React, { useCallback, useState } from "react";
import {
  Alert,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";

import AnimatedScreen from "../components/AnimatedScreen";
import ErrorState from "../components/ErrorState";
import LoadingState from "../components/LoadingState";
import ScreenContainer from "../components/ScreenContainer";
import { useAuth } from "../context/AuthContext";
import {
  getBudget,
  deleteAccount,
  getExpenses,
  setBudget,
} from "../services/api";
import {
  ACCENT,
  BORDER_COLOR,
  CARD_BACKGROUND,
  CARD_BACKGROUND_SOFT,
  CURRENCY_SYMBOL,
  DANGER,
  TEXT_ON_ACCENT,
  TEXT_PRIMARY,
  TEXT_SECONDARY,
} from "../utils/constants";

export default function ProfileScreen() {
  const { user, signOut, clearSession } = useAuth();
  const userId = user?.user_id || "demo_user_001";

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [budgetLoading, setBudgetLoading] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [aboutVisible, setAboutVisible] = useState(false);
  const [budgetInput, setBudgetInput] = useState("");
  const [metrics, setMetrics] = useState({
    totalSpent: 0,
    transactionCount: 0,
    avgSpend: 0,
  });

  const loadProfile = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError("");

    try {
      const [expenseData, budgetData] = await Promise.all([
        getExpenses(userId),
        getBudget(userId),
      ]);
      const expenses = expenseData.expenses || [];
      const total = expenses.reduce((sum, item) => sum + Number(item.amount || 0), 0);
      const count = expenses.length;

      setMetrics({
        totalSpent: total,
        transactionCount: count,
        avgSpend: count ? total / count : 0,
      });
      setBudgetInput(String(Number(budgetData.monthly_limit || 0)));
    } catch (requestError) {
      setError(requestError.message || "Unable to load profile.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile])
  );

  const saveBudget = async () => {
    const parsedBudget = Number(budgetInput);
    if (!parsedBudget || parsedBudget <= 0) {
      Alert.alert("Invalid Budget", "Please enter a valid budget amount.");
      return;
    }

    setBudgetLoading(true);
    try {
      await setBudget({
        user_id: userId,
        monthly_limit: parsedBudget,
      });
      Alert.alert("Budget Updated", "Monthly budget has been saved.");
      await loadProfile(true);
    } catch (requestError) {
      Alert.alert("Budget Update Failed", requestError.message || "Could not save budget.");
    } finally {
      setBudgetLoading(false);
    }
  };

  const handleLogout = async () => {
    setLogoutLoading(true);
    try {
      await signOut();
    } catch (requestError) {
      Alert.alert("Logout Failed", requestError?.message || "Could not logout.");
    } finally {
      setLogoutLoading(false);
    }
  };

  const executeDeleteAccount = async () => {
    setDeleteLoading(true);
    try {
      await deleteAccount();
      await clearSession();
      Alert.alert("Account Deleted", "Your account and related data were deleted.");
    } catch (requestError) {
      Alert.alert("Delete Failed", requestError?.message || "Could not delete account.");
    } finally {
      setDeleteLoading(false);
    }
  };

  const confirmDeleteAccount = () => {
    Alert.alert(
      "Delete Account",
      "This will permanently delete your account and associated expense data. This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => void executeDeleteAccount() },
      ]
    );
  };

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingState message="Loading profile..." />
      </ScreenContainer>
    );
  }

  if (error) {
    return (
      <ScreenContainer>
        <ErrorState message={error} onRetry={() => loadProfile()} />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <AnimatedScreen>
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadProfile(true)} tintColor={ACCENT} />}
        >
          <View style={styles.headerCard}>
            <View style={styles.avatar}>
              {user?.avatar_data_uri ? (
                <Image source={{ uri: user.avatar_data_uri }} style={styles.avatarImage} />
              ) : (
                <Text style={styles.avatarText}>
                  {(user?.display_name?.trim()?.[0] || "F").toUpperCase()}
                </Text>
              )}
            </View>
            <Text style={styles.name}>{user?.display_name || "FinSight User"}</Text>
            <Text style={styles.userId}>User ID: {userId}</Text>
          </View>

          <View style={styles.menuCard}>
            <Text style={styles.menuTitle}>Profile Menu</Text>
            <Text style={styles.menuText}>Quick actions for account and app controls.</Text>

            <Pressable style={styles.menuButton} onPress={() => setAboutVisible(true)}>
              <Text style={styles.menuButtonText}>About</Text>
            </Pressable>

            <Pressable
              style={styles.menuButton}
              onPress={() => loadProfile(true)}
              disabled={refreshing || loading}
            >
              <Text style={styles.menuButtonText}>{refreshing ? "Refreshing..." : "Refresh Data"}</Text>
            </Pressable>

            <Pressable
              style={[styles.menuButton, (logoutLoading || deleteLoading) && styles.menuButtonDisabled]}
              onPress={handleLogout}
              disabled={logoutLoading || deleteLoading}
            >
              <Text style={styles.menuButtonText}>{logoutLoading ? "Logging out..." : "Logout"}</Text>
            </Pressable>

            <Pressable
              style={[styles.menuButton, styles.menuDangerButton, (deleteLoading || logoutLoading) && styles.menuButtonDisabled]}
              onPress={confirmDeleteAccount}
              disabled={deleteLoading || logoutLoading}
            >
              <Text style={styles.menuDangerText}>
                {deleteLoading ? "Deleting Account..." : "Delete Account"}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </AnimatedScreen>

      <Modal
        visible={aboutVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAboutVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>About</Text>
              <Pressable style={styles.modalCloseButton} onPress={() => setAboutVisible(false)}>
                <Text style={styles.modalCloseText}>Close</Text>
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.modalContent}>
              <View style={styles.metricCard}>
                <Text style={styles.metricLabel}>Lifetime Spend</Text>
                <Text style={styles.metricValue}>
                  {CURRENCY_SYMBOL} {metrics.totalSpent.toFixed(2)}
                </Text>
              </View>

              <View style={styles.metricRow}>
                <View style={styles.smallMetricCard}>
                  <Text style={styles.metricLabel}>Transactions</Text>
                  <Text style={styles.smallMetricValue}>{metrics.transactionCount}</Text>
                </View>
                <View style={styles.smallMetricCard}>
                  <Text style={styles.metricLabel}>Avg Spend</Text>
                  <Text style={styles.smallMetricValue}>
                    {CURRENCY_SYMBOL} {metrics.avgSpend.toFixed(2)}
                  </Text>
                </View>
              </View>

              <View style={styles.budgetCard}>
                <Text style={styles.budgetTitle}>Monthly Budget</Text>
                <TextInput
                  value={budgetInput}
                  onChangeText={setBudgetInput}
                  keyboardType="decimal-pad"
                  style={styles.budgetInput}
                  placeholder="Enter monthly budget"
                  placeholderTextColor="#6D849F"
                />
                <Pressable
                  style={[styles.saveBudgetButton, budgetLoading && styles.saveBudgetButtonDisabled]}
                  onPress={saveBudget}
                  disabled={budgetLoading}
                >
                  <Text style={styles.saveBudgetButtonText}>
                    {budgetLoading ? "Saving..." : "Save Budget"}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.noteCard}>
                <Text style={styles.noteTitle}>Pro Tip</Text>
                <Text style={styles.noteText}>
                  Set a realistic monthly budget and review insights weekly. You will catch overspending early and improve
                  savings consistency.
                </Text>
              </View>

              <View style={styles.identityCard}>
                <Text style={styles.identityTitle}>Account Identity</Text>
                <View style={styles.identityRow}>
                  <View style={styles.identityAvatar}>
                    {user?.avatar_data_uri ? (
                      <Image source={{ uri: user.avatar_data_uri }} style={styles.identityAvatarImage} />
                    ) : (
                      <Text style={styles.identityAvatarText}>
                        {(user?.display_name?.trim()?.[0] || "F").toUpperCase()}
                      </Text>
                    )}
                  </View>
                  <View style={styles.identityMeta}>
                    <Text style={styles.identityName}>{user?.display_name || "FinSight User"}</Text>
                    <Text style={styles.identitySecondary}>{user?.email || user?.phone || userId}</Text>
                  </View>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 18,
    paddingBottom: 28,
  },
  headerCard: {
    backgroundColor: CARD_BACKGROUND,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    alignItems: "center",
    paddingVertical: 20,
    marginBottom: 12,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: ACCENT,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
    overflow: "hidden",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  avatarText: {
    color: TEXT_ON_ACCENT,
    fontSize: 24,
    fontWeight: "800",
  },
  name: {
    color: TEXT_PRIMARY,
    fontSize: 22,
    fontWeight: "800",
  },
  userId: {
    marginTop: 4,
    color: TEXT_SECONDARY,
  },
  metricCard: {
    backgroundColor: CARD_BACKGROUND,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    padding: 16,
    marginBottom: 12,
  },
  metricLabel: {
    color: TEXT_SECONDARY,
    fontSize: 13,
  },
  metricValue: {
    marginTop: 7,
    color: TEXT_PRIMARY,
    fontSize: 26,
    fontWeight: "800",
  },
  metricRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  smallMetricCard: {
    flex: 1,
    backgroundColor: CARD_BACKGROUND,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    padding: 14,
  },
  smallMetricValue: {
    marginTop: 6,
    color: TEXT_PRIMARY,
    fontSize: 20,
    fontWeight: "800",
  },
  budgetCard: {
    backgroundColor: CARD_BACKGROUND,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    padding: 14,
    marginBottom: 12,
  },
  budgetTitle: {
    color: TEXT_PRIMARY,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 10,
  },
  budgetInput: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    backgroundColor: CARD_BACKGROUND_SOFT,
    color: TEXT_PRIMARY,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  saveBudgetButton: {
    borderRadius: 10,
    backgroundColor: ACCENT,
    alignItems: "center",
    paddingVertical: 11,
  },
  saveBudgetButtonDisabled: {
    opacity: 0.65,
  },
  saveBudgetButtonText: {
    color: TEXT_ON_ACCENT,
    fontWeight: "800",
  },
  noteCard: {
    backgroundColor: CARD_BACKGROUND,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    padding: 16,
    marginBottom: 12,
  },
  noteTitle: {
    color: TEXT_PRIMARY,
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 8,
  },
  noteText: {
    color: TEXT_SECONDARY,
    lineHeight: 20,
  },
  menuCard: {
    marginTop: 12,
    backgroundColor: CARD_BACKGROUND,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    padding: 14,
  },
  menuTitle: {
    color: TEXT_PRIMARY,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 6,
  },
  menuText: {
    color: TEXT_SECONDARY,
    marginBottom: 10,
  },
  menuButton: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    backgroundColor: CARD_BACKGROUND_SOFT,
    alignItems: "center",
    paddingVertical: 11,
    marginBottom: 8,
  },
  menuButtonDisabled: {
    opacity: 0.65,
  },
  menuButtonText: {
    color: TEXT_PRIMARY,
    fontWeight: "700",
  },
  menuDangerButton: {
    borderColor: DANGER,
    backgroundColor: "rgba(255,107,107,0.12)",
    marginBottom: 0,
  },
  menuDangerText: {
    color: DANGER,
    fontWeight: "700",
  },
  identityCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    backgroundColor: CARD_BACKGROUND,
    padding: 14,
  },
  identityTitle: {
    color: TEXT_PRIMARY,
    fontWeight: "700",
    fontSize: 16,
    marginBottom: 10,
  },
  identityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  identityAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: CARD_BACKGROUND_SOFT,
  },
  identityAvatarImage: {
    width: "100%",
    height: "100%",
  },
  identityAvatarText: {
    color: TEXT_PRIMARY,
    fontWeight: "800",
    fontSize: 18,
  },
  identityMeta: {
    flex: 1,
  },
  identityName: {
    color: TEXT_PRIMARY,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 3,
  },
  identitySecondary: {
    color: TEXT_SECONDARY,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(1,2,10,0.7)",
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 18,
  },
  modalCard: {
    maxHeight: "92%",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    backgroundColor: CARD_BACKGROUND,
    overflow: "hidden",
  },
  modalHeader: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: BORDER_COLOR,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  modalTitle: {
    color: TEXT_PRIMARY,
    fontSize: 20,
    fontWeight: "800",
  },
  modalCloseButton: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    backgroundColor: CARD_BACKGROUND_SOFT,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  modalCloseText: {
    color: TEXT_PRIMARY,
    fontWeight: "700",
    fontSize: 12,
  },
  modalContent: {
    padding: 14,
    paddingBottom: 20,
  },
});
