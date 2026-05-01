import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React from "react";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DeviceCard } from "@/components/DeviceCard";
import { useEcosystem } from "@/context/EcosystemContext";
import { useTheme } from "@/hooks/useTheme";

function SettingRow({
  icon,
  label,
  value,
  onPress,
  destructive,
  colors,
}: {
  icon: string;
  label: string;
  value?: string;
  onPress?: () => void;
  destructive?: boolean;
  colors: any;
}) {
  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.card, borderColor: colors.cardBorder, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <View style={[styles.rowIcon, { backgroundColor: destructive ? colors.error + "18" : colors.tint + "18" }]}>
        <Feather name={icon as any} size={16} color={destructive ? colors.error : colors.tint} />
      </View>
      <Text
        style={[
          styles.rowLabel,
          { color: destructive ? colors.error : colors.text, fontFamily: "Inter_500Medium" },
        ]}
      >
        {label}
      </Text>
      {value && (
        <Text style={[styles.rowValue, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
          {value}
        </Text>
      )}
      {onPress && <Feather name="chevron-right" size={16} color={colors.textTertiary} />}
    </Pressable>
  );
}

export default function SettingsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { pairedDevices, unpairDevice } = useEcosystem();

  const topPad = insets.top + (Platform.OS === "web" ? 67 : 20);
  const bottomPad = Platform.OS === "web" ? 84 + 34 : 100;

  const handleUnpair = (deviceId: string, name: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(
      "Remove Device",
      `Remove "${name}" from trusted devices?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            unpairDevice(deviceId);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: topPad, paddingBottom: bottomPad }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.title, { color: colors.text, fontFamily: "Inter_700Bold" }]}>
          Settings
        </Text>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary, fontFamily: "Inter_500Medium" }]}>
            TRUSTED DEVICES
          </Text>
          {pairedDevices.length > 0 ? (
            <>
              {pairedDevices.map((device) => (
                <View key={device.id} style={styles.pairedDevice}>
                  <DeviceCard
                    id={device.id}
                    name={device.name}
                    type={device.type}
                    status="offline"
                    isPaired
                  />
                  <Pressable
                    onPress={() => handleUnpair(device.id, device.name)}
                    style={({ pressed }) => [
                      styles.unpairBtn,
                      { backgroundColor: colors.error + "12", opacity: pressed ? 0.8 : 1 },
                    ]}
                  >
                    <Feather name="trash-2" size={14} color={colors.error} />
                    <Text style={[styles.unpairText, { color: colors.error, fontFamily: "Inter_500Medium" }]}>
                      Remove
                    </Text>
                  </Pressable>
                </View>
              ))}
            </>
          ) : (
            <View style={[styles.noPaired, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <Feather name="shield" size={20} color={colors.textTertiary} />
              <Text style={[styles.noPairedText, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
                No trusted devices yet
              </Text>
            </View>
          )}
          <SettingRow
            icon="plus-circle"
            label="Pair New Device"
            onPress={() => router.push("/pair")}
            colors={colors}
          />
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary, fontFamily: "Inter_500Medium" }]}>
            FEATURES
          </Text>
          <SettingRow icon="upload-cloud" label="File Transfer" value="Enabled" colors={colors} />
          <SettingRow icon="clipboard" label="Clipboard Sync" value="Text only" colors={colors} />
          <SettingRow icon="activity" label="Device Heartbeat" value="3s interval" colors={colors} />
          <SettingRow icon="bell" label="Presence Notifications" value="On" colors={colors} />
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary, fontFamily: "Inter_500Medium" }]}>
            NETWORK
          </Text>
          <SettingRow icon="wifi" label="Discovery Mode" value="Auto" colors={colors} />
          <SettingRow icon="lock" label="Encryption" value="AES-256" colors={colors} />
          <SettingRow icon="server" label="Protocol" value="WebSocket / Local" colors={colors} />
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary, fontFamily: "Inter_500Medium" }]}>
            ABOUT
          </Text>
          <SettingRow icon="info" label="Version" value="1.0.0 Phase 1" colors={colors} />
          <SettingRow icon="code" label="Build" value="Android + Windows" colors={colors} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 20 },
  title: { fontSize: 32, marginBottom: 28 },
  section: { marginBottom: 28 },
  sectionTitle: { fontSize: 12, letterSpacing: 0.8, marginBottom: 10 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
    marginBottom: 8,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  rowLabel: { flex: 1, fontSize: 15 },
  rowValue: { fontSize: 14 },
  pairedDevice: { marginBottom: 4 },
  unpairBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-end",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: -4,
    marginBottom: 12,
  },
  unpairText: { fontSize: 13 },
  noPaired: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 8,
  },
  noPairedText: { fontSize: 14 },
});
