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
  CURRENCY_SYMBOL,
} from "../utils/constants";
import { useAppTheme } from "../context/ThemeContext";

export default function ProfileScreen({ navigation }) {
  const { user, signOut, clearSession } = useAuth();
  const { colors } = useAppTheme();
  const styles = React.useMemo(() => getStyles(colors), [colors]);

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
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadProfile(true)} tintColor={colors.accent} />}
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

            <Pressable style={styles.menuButton} onPress={() => navigation.navigate("Settings")}>
              <Text style={styles.menuButtonText}>Settings</Text>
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

const getStyles = (colors) => StyleSheet.create({
  content: {
    padding: 18,
    paddingBottom: 120,
  },
  headerCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    paddingVertical: 20,
    marginBottom: 12,
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.accent,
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
    color: colors.textOnAccent,
    fontSize: 24,
    fontWeight: "800",
  },
  name: {
    color: colors.textPrimary,
    fontSize: 22,
    fontWeight: "800",
  },
  userId: {
    marginTop: 4,
    color: colors.textSecondary,
  },
  metricCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 12,
  },
  metricLabel: {
    color: colors.textSecondary,
    fontSize: 13,
  },
  metricValue: {
    marginTop: 7,
    color: colors.textPrimary,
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
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  smallMetricValue: {
    marginTop: 6,
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: "800",
  },
  budgetCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    marginBottom: 12,
  },
  budgetTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 10,
  },
  budgetInput: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    color: colors.textPrimary,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  saveBudgetButton: {
    borderRadius: 10,
    backgroundColor: colors.accent,
    alignItems: "center",
    paddingVertical: 11,
  },
  saveBudgetButtonDisabled: {
    opacity: 0.65,
  },
  saveBudgetButtonText: {
    color: colors.textOnAccent,
    fontWeight: "800",
  },
  noteCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 12,
  },
  noteTitle: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 8,
  },
  noteText: {
    color: colors.textSecondary,
    lineHeight: 20,
  },
  menuCard: {
    marginTop: 12,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
  },
  menuTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 6,
  },
  menuText: {
    color: colors.textSecondary,
    marginBottom: 10,
  },
  menuButton: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    alignItems: "center",
    paddingVertical: 11,
    marginBottom: 8,
  },
  menuButtonDisabled: {
    opacity: 0.65,
  },
  menuButtonText: {
    color: colors.textPrimary,
    fontWeight: "700",
  },
  menuDangerButton: {
    borderColor: colors.danger,
    backgroundColor: "rgba(255,107,107,0.12)",
    marginBottom: 0,
  },
  menuDangerText: {
    color: colors.danger,
    fontWeight: "700",
  },
  identityCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    padding: 14,
  },
  identityTitle: {
    color: colors.textPrimary,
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
    borderColor: colors.border,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.cardSoft,
  },
  identityAvatarImage: {
    width: "100%",
    height: "100%",
  },
  identityAvatarText: {
    color: colors.textPrimary,
    fontWeight: "800",
    fontSize: 18,
  },
  identityMeta: {
    flex: 1,
  },
  identityName: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 3,
  },
  identitySecondary: {
    color: colors.textSecondary,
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
    borderColor: colors.border,
    backgroundColor: colors.card,
    overflow: "hidden",
  },
  modalHeader: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  modalTitle: {
    color: colors.textPrimary,
    fontSize: 20,
    fontWeight: "800",
  },
  modalCloseButton: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  modalCloseText: {
    color: colors.textPrimary,
    fontWeight: "700",
    fontSize: 12,
  },
  modalContent: {
    padding: 14,
    paddingBottom: 20,
  },
});

