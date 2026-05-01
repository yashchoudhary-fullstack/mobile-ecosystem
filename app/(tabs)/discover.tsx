import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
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

function ScannerRing({ scanning, colors }: { scanning: boolean; colors: any }) {
  const ring1 = useRef(new Animated.Value(0)).current;
  const ring2 = useRef(new Animated.Value(0)).current;
  const ring3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (scanning) {
      const createAnim = (val: Animated.Value, delay: number) =>
        Animated.loop(
          Animated.sequence([
            Animated.delay(delay),
            Animated.timing(val, {
              toValue: 1,
              duration: 2000,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.timing(val, { toValue: 0, duration: 0, useNativeDriver: true }),
          ])
        );
      const a1 = createAnim(ring1, 0);
      const a2 = createAnim(ring2, 600);
      const a3 = createAnim(ring3, 1200);
      a1.start();
      a2.start();
      a3.start();
      return () => { a1.stop(); a2.stop(); a3.stop(); };
    } else {
      ring1.setValue(0);
      ring2.setValue(0);
      ring3.setValue(0);
    }
  }, [scanning]);

  return (
    <View style={styles.scannerContainer}>
      {[ring1, ring2, ring3].map((ring, i) => (
        <Animated.View
          key={i}
          style={[
            styles.scanRing,
            {
              borderColor: colors.tint,
              transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 3.5] }) }],
              opacity: ring.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.5, 0.3, 0] }),
            },
          ]}
        />
      ))}
      <View style={[styles.scanCenter, { backgroundColor: colors.tint + "20", borderColor: colors.tint + "40" }]}>
        <View style={[styles.scanInner, { backgroundColor: colors.tint }]}>
          <Feather name="radio" size={24} color="#fff" />
        </View>
      </View>
    </View>
  );
}

export default function DiscoverScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const {
    discoveredDevices,
    pairedDevices,
    isScanning,
    connectedDevice,
    startScan,
    stopScan,
    connectDevice,
  } = useEcosystem();

  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const topPad = insets.top + (Platform.OS === "web" ? 67 : 20);
  const bottomPad = Platform.OS === "web" ? 84 + 34 : 100;

  const handleDevicePress = (deviceId: string) => {
    const device = discoveredDevices.find((d) => d.id === deviceId);
    if (!device) return;
    const isPaired = pairedDevices.some((p) => p.id === deviceId);
    if (isPaired) {
      connectDevice(device);
    } else {
      router.push({ pathname: "/pair", params: { deviceId } });
    }
  };

  const handleScanToggle = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (isScanning) stopScan();
    else startScan();
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: topPad, paddingBottom: bottomPad }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text, fontFamily: "Inter_700Bold" }]}>
            Discover
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
            {isScanning ? "Scanning your network..." : "Find devices on same Wi-Fi"}
          </Text>
        </View>

        <ScannerRing scanning={isScanning} colors={colors} />

        <Pressable
          onPress={handleScanToggle}
          style={({ pressed }) => [
            styles.scanBtn,
            {
              backgroundColor: isScanning ? colors.backgroundTertiary : colors.tint,
              borderColor: isScanning ? colors.cardBorder : "transparent",
              opacity: pressed ? 0.85 : 1,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            },
          ]}
        >
          <Feather
            name={isScanning ? "stop-circle" : "search"}
            size={18}
            color={isScanning ? colors.text : "#fff"}
          />
          <Text
            style={[
              styles.scanBtnText,
              { color: isScanning ? colors.text : "#fff", fontFamily: "Inter_600SemiBold" },
            ]}
          >
            {isScanning ? "Stop Scanning" : "Start Scan"}
          </Text>
        </Pressable>

        {discoveredDevices.length > 0 && (
          <View style={styles.results}>
            <Text style={[styles.resultsTitle, { color: colors.text, fontFamily: "Inter_600SemiBold" }]}>
              {discoveredDevices.length} Device{discoveredDevices.length !== 1 ? "s" : ""} Found
            </Text>
            {discoveredDevices.map((device, i) => {
              const isPaired = pairedDevices.some((p) => p.id === device.id);
              const isConnected = connectedDevice?.id === device.id;
              return (
                <DeviceCard
                  key={device.id}
                  id={device.id}
                  name={device.name}
                  type={device.type}
                  status={isConnected ? "connected" : device.status}
                  signalStrength={device.signalStrength}
                  isPaired={isPaired}
                  onPress={() => handleDevicePress(device.id)}
                  isNew={isScanning}
                />
              );
            })}
          </View>
        )}

        {!isScanning && discoveredDevices.length === 0 && (
          <View style={[styles.emptyState, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.backgroundTertiary }]}>
              <Feather name="wifi" size={28} color={colors.textTertiary} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text, fontFamily: "Inter_600SemiBold" }]}>
              No Devices Found
            </Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
              Make sure both devices are connected to the same Wi-Fi network
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 20, alignItems: "center" },
  header: { width: "100%", marginBottom: 32 },
  title: { fontSize: 32, marginBottom: 4 },
  subtitle: { fontSize: 15 },
  scannerContainer: {
    width: 200,
    height: 200,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 32,
  },
  scanRing: {
    position: "absolute",
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 1.5,
  },
  scanCenter: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
  },
  scanInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
  },
  scanBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 28,
    borderWidth: 1,
    marginBottom: 32,
    ...Platform.select({
      ios: {
        shadowColor: "#4A90FF",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 10,
      },
      android: { elevation: 4 },
    }),
  },
  scanBtnText: { fontSize: 16 },
  results: { width: "100%", gap: 0 },
  resultsTitle: { fontSize: 16, marginBottom: 12 },
  emptyState: {
    width: "100%",
    padding: 32,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    gap: 10,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 17 },
  emptySub: { fontSize: 14, textAlign: "center", lineHeight: 20 },
});
