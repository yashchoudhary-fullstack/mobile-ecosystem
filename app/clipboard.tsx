import { Feather } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useEcosystem } from "@/context/EcosystemContext";
import { useTheme } from "@/hooks/useTheme";
import type { ClipboardEntry } from "@/context/EcosystemContext";

function ClipCard({
  entry,
  onCopy,
  onSync,
  colors,
}: {
  entry: ClipboardEntry;
  onCopy: () => void;
  onSync: () => void;
  colors: any;
}) {
  const isRemote = entry.source === "remote";
  const timeStr = new Date(entry.timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <View
      style={[
        styles.clipCard,
        {
          backgroundColor: colors.card,
          borderColor: isRemote ? colors.tint + "30" : colors.cardBorder,
          borderLeftWidth: isRemote ? 3 : 1,
          borderLeftColor: isRemote ? colors.tint : colors.cardBorder,
        },
      ]}
    >
      <View style={styles.clipHeader}>
        <View style={styles.clipMeta}>
          <Feather
            name={isRemote ? "monitor" : "smartphone"}
            size={12}
            color={colors.textTertiary}
          />
          <Text style={[styles.clipDevice, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
            {entry.deviceName}
          </Text>
          <Text style={[styles.clipTime, { color: colors.textTertiary, fontFamily: "Inter_400Regular" }]}>
            {timeStr}
          </Text>
        </View>
        <View style={styles.clipActions}>
          <Pressable onPress={onCopy} style={({ pressed }) => [styles.clipAction, { opacity: pressed ? 0.6 : 1 }]}>
            <Feather name="copy" size={14} color={colors.textSecondary} />
          </Pressable>
          {!isRemote && (
            <Pressable onPress={onSync} style={({ pressed }) => [styles.clipAction, { opacity: pressed ? 0.6 : 1 }]}>
              <Feather name="send" size={14} color={colors.tint} />
            </Pressable>
          )}
        </View>
      </View>
      <Text style={[styles.clipText, { color: colors.text, fontFamily: "Inter_400Regular" }]} numberOfLines={4}>
        {entry.text}
      </Text>
    </View>
  );
}

export default function ClipboardScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { clipboardHistory, currentClipboard, syncClipboard, connectedDevice } = useEcosystem();
  const [inputText, setInputText] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const bottomPad = insets.bottom + (Platform.OS === "web" ? 34 : 0);

  const handleCopyToClipboard = async (entry: ClipboardEntry) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Clipboard.setStringAsync(entry.text);
    setCopiedId(entry.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSync = (text: string) => {
    if (!text.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    syncClipboard(text.trim());
    setInputText("");
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.handle, { backgroundColor: colors.textTertiary }]} />

      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.closeBtn}>
          <Feather name="x" size={22} color={colors.textSecondary} />
        </Pressable>
        <Text style={[styles.title, { color: colors.text, fontFamily: "Inter_700Bold" }]}>
          Clipboard Sync
        </Text>
        <View style={styles.closeBtn} />
      </View>

      {connectedDevice ? (
        <View style={[styles.statusBadge, { backgroundColor: colors.success + "18" }]}>
          <View style={styles.statusDot} />
          <Text style={[styles.statusText, { color: colors.success, fontFamily: "Inter_500Medium" }]}>
            Syncing with {connectedDevice.name}
          </Text>
        </View>
      ) : (
        <View style={[styles.statusBadge, { backgroundColor: colors.warning + "15" }]}>
          <Feather name="alert-circle" size={12} color={colors.warning} />
          <Text style={[styles.statusText, { color: colors.warning, fontFamily: "Inter_500Medium" }]}>
            No device connected — changes saved locally
          </Text>
        </View>
      )}

      <View style={[styles.inputContainer, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        <TextInput
          value={inputText}
          onChangeText={setInputText}
          placeholder="Type or paste text to sync..."
          placeholderTextColor={colors.textTertiary}
          multiline
          style={[styles.input, { color: colors.text, fontFamily: "Inter_400Regular" }]}
        />
        <Pressable
          onPress={() => handleSync(inputText)}
          disabled={!inputText.trim()}
          style={({ pressed }) => [
            styles.syncBtn,
            {
              backgroundColor: inputText.trim() ? colors.tint : colors.backgroundTertiary,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Feather name="send" size={16} color={inputText.trim() ? "#fff" : colors.textTertiary} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.list, { paddingBottom: bottomPad + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {clipboardHistory.length > 0 ? (
          <>
            <Text style={[styles.historyLabel, { color: colors.textSecondary, fontFamily: "Inter_500Medium" }]}>
              HISTORY
            </Text>
            {clipboardHistory.map((entry) => (
              <View key={entry.id}>
                {copiedId === entry.id && (
                  <View style={[styles.copiedBanner, { backgroundColor: colors.success + "18" }]}>
                    <Feather name="check" size={12} color={colors.success} />
                    <Text style={[styles.copiedText, { color: colors.success, fontFamily: "Inter_500Medium" }]}>
                      Copied to clipboard
                    </Text>
                  </View>
                )}
                <ClipCard
                  entry={entry}
                  onCopy={() => handleCopyToClipboard(entry)}
                  onSync={() => handleSync(entry.text)}
                  colors={colors}
                />
              </View>
            ))}
          </>
        ) : (
          <View style={[styles.empty, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <Feather name="clipboard" size={32} color={colors.textTertiary} />
            <Text style={[styles.emptyTitle, { color: colors.text, fontFamily: "Inter_600SemiBold" }]}>
              No clipboard history
            </Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
              Type something above or copy text on your laptop to see it here
            </Text>
          </View>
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
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 20,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#30D158" },
  statusText: { fontSize: 13 },
  inputContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    marginHorizontal: 20,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 20,
    minHeight: 80,
  },
  input: { flex: 1, fontSize: 15, lineHeight: 22, maxHeight: 120 },
  syncBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  list: { paddingHorizontal: 20, gap: 8 },
  historyLabel: { fontSize: 12, letterSpacing: 0.8, marginBottom: 4 },
  clipCard: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
  },
  clipHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  clipMeta: { flexDirection: "row", alignItems: "center", gap: 6 },
  clipDevice: { fontSize: 12 },
  clipTime: { fontSize: 11 },
  clipActions: { flexDirection: "row", gap: 4 },
  clipAction: { width: 32, height: 32, justifyContent: "center", alignItems: "center" },
  clipText: { fontSize: 14, lineHeight: 20 },
  copiedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 4,
  },
  copiedText: { fontSize: 12 },
  empty: {
    padding: 32,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    gap: 10,
    marginTop: 16,
  },
  emptyTitle: { fontSize: 17 },
  emptySub: { fontSize: 14, textAlign: "center", lineHeight: 20 },
});
