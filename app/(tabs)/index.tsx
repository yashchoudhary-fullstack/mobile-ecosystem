import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DeviceCard } from "@/components/DeviceCard";
import { PresencePopup } from "@/components/PresencePopup";
import { TransferItem } from "@/components/TransferItem";
import { useEcosystem } from "@/context/EcosystemContext";
import { useTheme } from "@/hooks/useTheme";

function QuickAction({
  icon,
  label,
  onPress,
  accent,
  colors,
}: {
  icon: string;
  label: string;
  onPress: () => void;
  accent?: boolean;
  colors: any;
}) {
  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => [
        styles.quickAction,
        {
          backgroundColor: accent ? colors.tint : colors.card,
          borderColor: accent ? "transparent" : colors.cardBorder,
          opacity: pressed ? 0.8 : 1,
          transform: [{ scale: pressed ? 0.96 : 1 }],
        },
      ]}
    >
      <View
        style={[
          styles.qaIconBg,
          { backgroundColor: accent ? "rgba(255,255,255,0.2)" : colors.tint + "18" },
        ]}
      >
        <Feather
          name={icon as any}
          size={18}
          color={accent ? "#fff" : colors.tint}
        />
      </View>
      <Text
        style={[
          styles.qaLabel,
          {
            color: accent ? "#fff" : colors.text,
            fontFamily: "Inter_500Medium",
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export default function HomeScreen() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const {
    connectedDevice,
    discoveredDevices,
    pairedDevices,
    transfers,
    clipboardHistory,
    presencePopup,
    connectDevice,
    disconnectDevice,
    cancelTransfer,
    dismissPresencePopup,
    startScan,
  } = useEcosystem();

  const headerAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(headerAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
    startScan();
  }, []);

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 16);
  const bottomPad = Platform.OS === "web" ? 84 + 34 : 100;

  const recentTransfers = transfers.slice(0, 3);
  const latestClip = clipboardHistory[0];

  const connectedPaired = connectedDevice
    ? pairedDevices.find((p) => p.id === connectedDevice.id)
    : null;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {presencePopup && (
        <PresencePopup
          device={presencePopup.device}
          visible={presencePopup.visible}
          onConnect={() => {
            connectDevice(presencePopup.device);
            dismissPresencePopup();
          }}
          onDismiss={dismissPresencePopup}
        />
      )}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: topPad, paddingBottom: bottomPad },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={{ opacity: headerAnim, transform: [{ translateY: headerAnim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] }}
        >
          <View style={styles.headerRow}>
            <View>
              <Text style={[styles.greeting, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
                {new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 17 ? "Good afternoon" : "Good evening"}
              </Text>
              <Text style={[styles.headline, { color: colors.text, fontFamily: "Inter_700Bold" }]}>
                Ecosystem
              </Text>
            </View>
            <Pressable
              onPress={() => router.push("/pair")}
              style={({ pressed }) => [
                styles.pairBtn,
                { backgroundColor: colors.card, borderColor: colors.cardBorder, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <Feather name="plus" size={20} color={colors.tint} />
            </Pressable>
          </View>
        </Animated.View>

        {connectedDevice ? (
          <View style={[styles.connectedCard, { backgroundColor: colors.tint }]}>
            <View style={styles.connectedTop}>
              <View style={styles.connectedIconBg}>
                <Feather name="monitor" size={22} color="#fff" />
              </View>
              <View style={styles.connectedInfo}>
                <Text style={[styles.connectedName, { fontFamily: "Inter_600SemiBold" }]}>
                  {connectedDevice.name}
                </Text>
                <View style={styles.connectedStatus}>
                  <View style={styles.connectedDot} />
                  <Text style={[styles.connectedStatusText, { fontFamily: "Inter_400Regular" }]}>
                    Connected · {connectedDevice.signalStrength}% signal
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  disconnectDevice();
                }}
                style={styles.disconnectBtn}
              >
                <Feather name="wifi-off" size={18} color="rgba(255,255,255,0.8)" />
              </Pressable>
            </View>
            <View style={styles.connectedDivider} />
            <View style={styles.connectedStats}>
              {[
                { label: "File Transfer", icon: "upload", enabled: connectedPaired?.permissions.fileTransfer ?? true },
                { label: "Clipboard", icon: "clipboard", enabled: connectedPaired?.permissions.clipboardSync ?? true },
                { label: "Heartbeat", icon: "activity", enabled: true },
              ].map(({ label, icon, enabled }) => (
                <View key={label} style={styles.connectedStat}>
                  <Feather name={icon as any} size={14} color={enabled ? "#fff" : "rgba(255,255,255,0.4)"} />
                  <Text style={[styles.connectedStatLabel, { fontFamily: "Inter_400Regular", opacity: enabled ? 1 : 0.5 }]}>
                    {label}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        ) : (
          <View style={[styles.noConnectionCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <View style={[styles.noConnIconBg, { backgroundColor: colors.backgroundTertiary }]}>
              <Feather name="wifi-off" size={24} color={colors.textTertiary} />
            </View>
            <Text style={[styles.noConnTitle, { color: colors.text, fontFamily: "Inter_600SemiBold" }]}>
              No Device Connected
            </Text>
            <Text style={[styles.noConnSub, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
              Discover devices on the same Wi-Fi to get started
            </Text>
            <Pressable
              onPress={() => router.push("/discover")}
              style={({ pressed }) => [
                styles.discoverBtn,
                { backgroundColor: colors.tint, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={[styles.discoverBtnText, { fontFamily: "Inter_600SemiBold" }]}>
                Discover Devices
              </Text>
            </Pressable>
          </View>
        )}

        <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: "Inter_600SemiBold" }]}>
          Quick Actions
        </Text>
        <View style={styles.quickActions}>
          <QuickAction
            icon="upload"
            label="Send File"
            onPress={() => router.push("/transfer")}
            accent={!!connectedDevice}
            colors={colors}
          />
          <QuickAction
            icon="clipboard"
            label="Clipboard"
            onPress={() => router.push("/clipboard")}
            colors={colors}
          />
          <QuickAction
            icon="radio"
            label="Discover"
            onPress={() => router.push("/discover")}
            colors={colors}
          />
          <QuickAction
            icon="shield"
            label="Pair New"
            onPress={() => router.push("/pair")}
            colors={colors}
          />
        </View>

        {recentTransfers.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: "Inter_600SemiBold", marginBottom: 0 }]}>
                Recent Transfers
              </Text>
              <Pressable onPress={() => router.push("/transfers")}>
                <Text style={[styles.seeAll, { color: colors.tint, fontFamily: "Inter_500Medium" }]}>
                  See all
                </Text>
              </Pressable>
            </View>
            {recentTransfers.map((t) => (
              <TransferItem
                key={t.id}
                transfer={t}
                onCancel={() => cancelTransfer(t.id)}
              />
            ))}
          </>
        )}

        {latestClip && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.text, fontFamily: "Inter_600SemiBold" }]}>
              Clipboard
            </Text>
            <Pressable
              onPress={() => router.push("/clipboard")}
              style={({ pressed }) => [
                styles.clipCard,
                { backgroundColor: colors.card, borderColor: colors.cardBorder, opacity: pressed ? 0.85 : 1 },
              ]}
            >
              <View style={[styles.clipIconBg, { backgroundColor: colors.tint + "18" }]}>
                <Feather name="clipboard" size={16} color={colors.tint} />
              </View>
              <View style={styles.clipInfo}>
                <Text
                  style={[styles.clipText, { color: colors.text, fontFamily: "Inter_400Regular" }]}
                  numberOfLines={2}
                >
                  {latestClip.text}
                </Text>
                <Text style={[styles.clipMeta, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
                  From {latestClip.deviceName}
                </Text>
              </View>
              <Feather name="chevron-right" size={16} color={colors.textTertiary} />
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, gap: 0 },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: 24,
  },
  greeting: { fontSize: 14, marginBottom: 2 },
  headline: { fontSize: 32 },
  pairBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
  },
  connectedCard: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 24,
    ...Platform.select({
      ios: {
        shadowColor: "#4A90FF",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.35,
        shadowRadius: 16,
      },
      android: { elevation: 8 },
    }),
  },
  connectedTop: { flexDirection: "row", alignItems: "center", gap: 14 },
  connectedIconBg: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
  },
  connectedInfo: { flex: 1 },
  connectedName: { color: "#fff", fontSize: 18 },
  connectedStatus: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  connectedDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#30D158",
  },
  connectedStatusText: { color: "rgba(255,255,255,0.85)", fontSize: 13 },
  disconnectBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.15)",
    justifyContent: "center",
    alignItems: "center",
  },
  connectedDivider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.15)",
    marginVertical: 16,
  },
  connectedStats: { flexDirection: "row", justifyContent: "space-around" },
  connectedStat: { alignItems: "center", gap: 6 },
  connectedStatLabel: { color: "rgba(255,255,255,0.85)", fontSize: 11 },
  noConnectionCard: {
    borderRadius: 20,
    padding: 28,
    alignItems: "center",
    borderWidth: 1,
    gap: 10,
    marginBottom: 24,
  },
  noConnIconBg: {
    width: 60,
    height: 60,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  noConnTitle: { fontSize: 17 },
  noConnSub: { fontSize: 14, textAlign: "center", lineHeight: 20 },
  discoverBtn: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    marginTop: 8,
  },
  discoverBtnText: { color: "#fff", fontSize: 15 },
  sectionTitle: { fontSize: 18, marginBottom: 14 },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  seeAll: { fontSize: 14 },
  quickActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 28,
  },
  quickAction: {
    width: "47.5%",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
      android: { elevation: 2 },
    }),
  },
  qaIconBg: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  qaLabel: { fontSize: 14 },
  clipCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
    marginBottom: 24,
  },
  clipIconBg: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  clipInfo: { flex: 1, gap: 4 },
  clipText: { fontSize: 14, lineHeight: 20 },
  clipMeta: { fontSize: 12 },
});
