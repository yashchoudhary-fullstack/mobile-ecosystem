import { Feather } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { TransferItem } from "@/components/TransferItem";
import { useEcosystem } from "@/context/EcosystemContext";
import { useTheme } from "@/hooks/useTheme";

export default function TransfersScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { transfers, connectedDevice, sendFile, cancelTransfer } = useEcosystem();

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 20);
  const bottomPad = Platform.OS === "web" ? 84 + 34 : 100;

  const active = transfers.filter((t) => t.status === "transferring" || t.status === "pending");
  const completed = transfers.filter((t) => t.status === "completed" || t.status === "cancelled" || t.status === "failed");

  const handleSend = async () => {
    if (!connectedDevice) {
      router.push("/discover");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    try {
      const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: false });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        await sendFile({
          name: asset.name,
          size: asset.size ?? 1024 * 1024,
          type: asset.mimeType ?? "application/octet-stream",
        });
      }
    } catch (e) {
      console.warn("File pick error", e);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: topPad, paddingBottom: bottomPad }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View>
            <Text style={[styles.title, { color: colors.text, fontFamily: "Inter_700Bold" }]}>
              Transfers
            </Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
              {connectedDevice ? `Connected to ${connectedDevice.name}` : "No device connected"}
            </Text>
          </View>

          <Pressable
            onPress={handleSend}
            style={({ pressed }) => [
              styles.sendBtn,
              {
                backgroundColor: connectedDevice ? colors.tint : colors.backgroundTertiary,
                opacity: pressed ? 0.85 : 1,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              },
            ]}
          >
            <Feather name="upload" size={18} color={connectedDevice ? "#fff" : colors.textTertiary} />
            <Text
              style={[
                styles.sendBtnText,
                { color: connectedDevice ? "#fff" : colors.textTertiary, fontFamily: "Inter_600SemiBold" },
              ]}
            >
              Send File
            </Text>
          </Pressable>
        </View>

        {!connectedDevice && (
          <View style={[styles.banner, { backgroundColor: colors.warning + "18", borderColor: colors.warning + "30" }]}>
            <Feather name="alert-circle" size={16} color={colors.warning} />
            <Text style={[styles.bannerText, { color: colors.warning, fontFamily: "Inter_500Medium" }]}>
              Connect a device to start transferring files
            </Text>
          </View>
        )}

        {active.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: "Inter_600SemiBold" }]}>
              Active
            </Text>
            {active.map((t) => (
              <TransferItem key={t.id} transfer={t} onCancel={() => cancelTransfer(t.id)} />
            ))}
          </>
        )}

        {completed.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: "Inter_600SemiBold" }]}>
              Completed
            </Text>
            {completed.map((t) => (
              <TransferItem key={t.id} transfer={t} />
            ))}
          </>
        )}

        {transfers.length === 0 && (
          <View style={[styles.empty, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.backgroundTertiary }]}>
              <Feather name="upload-cloud" size={32} color={colors.textTertiary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text, fontFamily: "Inter_600SemiBold" }]}>
              No Transfers Yet
            </Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
              Connect a device and tap Send File to transfer wirelessly
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 0 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: 20,
  },
  title: { fontSize: 32 },
  subtitle: { fontSize: 14, marginTop: 4 },
  sendBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 22,
  },
  sendBtnText: { fontSize: 14 },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 20,
  },
  bannerText: { flex: 1, fontSize: 13 },
  sectionTitle: { fontSize: 16, marginBottom: 12, marginTop: 8 },
  empty: {
    padding: 36,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    gap: 10,
    marginTop: 20,
  },
  emptyIcon: {
    width: 70,
    height: 70,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 17 },
  emptySub: { fontSize: 14, textAlign: "center", lineHeight: 20 },
});
