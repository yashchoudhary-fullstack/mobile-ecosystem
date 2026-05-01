import { Feather } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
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

const FILE_TYPES = [
  { icon: "image", label: "Photo", mime: "image/*" },
  { icon: "film", label: "Video", mime: "video/*" },
  { icon: "file-text", label: "Document", mime: "application/pdf" },
  { icon: "file", label: "Any File", mime: "*/*" },
] as const;

export default function TransferScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { connectedDevice, sendFile, transfers, cancelTransfer } = useEcosystem();
  const [picking, setPicking] = useState(false);

  const bottomPad = insets.bottom + (Platform.OS === "web" ? 34 : 0);
  const activeTransfers = transfers.filter((t) => t.status === "transferring" || t.status === "pending");

  const handlePickFile = async (mimeType: string) => {
    if (!connectedDevice) return;
    setPicking(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: mimeType,
        copyToCacheDirectory: true,
      });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        await sendFile({
          name: asset.name,
          size: asset.size ?? 1024 * 1024,
          type: asset.mimeType ?? "application/octet-stream",
          uri: asset.uri,
        });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
    } catch (e) {
      console.warn("File pick error", e);
    } finally {
      setPicking(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.handle, { backgroundColor: colors.textTertiary }]} />

      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.closeBtn}>
          <Feather name="x" size={22} color={colors.textSecondary} />
        </Pressable>
        <Text style={[styles.title, { color: colors.text, fontFamily: "Inter_700Bold" }]}>
          Send File
        </Text>
        <View style={styles.closeBtn} />
      </View>

      {connectedDevice ? (
        <View style={[styles.deviceBadge, { backgroundColor: colors.tint + "18" }]}>
          <Feather name="monitor" size={14} color={colors.tint} />
          <Text style={[styles.deviceBadgeText, { color: colors.tint, fontFamily: "Inter_500Medium" }]}>
            Sending to {connectedDevice.name}
          </Text>
        </View>
      ) : (
        <View style={[styles.deviceBadge, { backgroundColor: colors.error + "12" }]}>
          <Feather name="alert-circle" size={14} color={colors.error} />
          <Text style={[styles.deviceBadgeText, { color: colors.error, fontFamily: "Inter_500Medium" }]}>
            No device connected
          </Text>
        </View>
      )}

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomPad + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.sectionLabel, { color: colors.textSecondary, fontFamily: "Inter_500Medium" }]}>
          FILE TYPE
        </Text>

        <View style={styles.fileTypes}>
          {FILE_TYPES.map(({ icon, label, mime }) => (
            <Pressable
              key={label}
              onPress={() => handlePickFile(mime)}
              disabled={!connectedDevice || picking}
              style={({ pressed }) => [
                styles.fileTypeCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.cardBorder,
                  opacity: !connectedDevice || picking ? 0.5 : pressed ? 0.8 : 1,
                  transform: [{ scale: pressed ? 0.95 : 1 }],
                },
              ]}
            >
              <View style={[styles.fileTypeIcon, { backgroundColor: colors.tint + "18" }]}>
                <Feather name={icon as any} size={24} color={colors.tint} />
              </View>
              <Text style={[styles.fileTypeLabel, { color: colors.text, fontFamily: "Inter_500Medium" }]}>
                {label}
              </Text>
            </Pressable>
          ))}
        </View>

        {activeTransfers.length > 0 && (
          <>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary, fontFamily: "Inter_500Medium", marginTop: 24 }]}>
              IN PROGRESS
            </Text>
            {activeTransfers.map((t) => (
              <TransferItem key={t.id} transfer={t} onCancel={() => cancelTransfer(t.id)} />
            ))}
          </>
        )}

        {!connectedDevice && (
          <Pressable
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.connectBtn,
              { backgroundColor: colors.tint, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <Feather name="wifi" size={18} color="#fff" />
            <Text style={[styles.connectBtnText, { fontFamily: "Inter_600SemiBold" }]}>
              Connect a Device
            </Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: "center", marginTop: 12, opacity: 0.3 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  closeBtn: { width: 44, height: 44, justifyContent: "center", alignItems: "center" },
  title: { fontSize: 17 },
  deviceBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 24,
  },
  deviceBadgeText: { fontSize: 13 },
  content: { paddingHorizontal: 20 },
  sectionLabel: { fontSize: 12, letterSpacing: 0.8, marginBottom: 12 },
  fileTypes: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  fileTypeCard: {
    width: "47%",
    padding: 20,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    gap: 12,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 8,
      },
      android: { elevation: 2 },
    }),
  },
  fileTypeIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  fileTypeLabel: { fontSize: 14 },
  connectBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    justifyContent: "center",
    paddingVertical: 16,
    borderRadius: 16,
    marginTop: 24,
  },
  connectBtnText: { color: "#fff", fontSize: 16 },
});
