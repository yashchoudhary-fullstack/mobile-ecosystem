import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "@/hooks/useTheme";
import type { DiscoveredDevice } from "@/context/EcosystemContext";

interface Props {
  device: DiscoveredDevice;
  visible: boolean;
  onConnect: () => void;
  onDismiss: () => void;
}

export function PresencePopup({ device, visible, onConnect, onDismiss }: Props) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const translateY = useRef(new Animated.Value(-120)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          damping: 20,
          stiffness: 200,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, { toValue: 1, duration: 250, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(translateY, { toValue: -120, duration: 250, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start();
    }
  }, [visible]);

  if (!visible && !opacity) return null;

  const topOffset = insets.top + (Platform.OS === "web" ? 67 : 8);

  return (
    <Animated.View
      style={[
        styles.wrapper,
        { top: topOffset, opacity, transform: [{ translateY }] },
      ]}
    >
      {Platform.OS === "ios" ? (
        <BlurView
          intensity={80}
          tint={isDark ? "dark" : "light"}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: isDark
                ? "rgba(20,28,46,0.95)"
                : "rgba(255,255,255,0.95)",
            },
          ]}
        />
      )}

      <View style={styles.content}>
        <View style={[styles.iconBg, { backgroundColor: colors.tint + "20" }]}>
          <Feather name="monitor" size={20} color={colors.tint} />
        </View>

        <View style={styles.info}>
          <Text
            style={[
              styles.title,
              { color: colors.text, fontFamily: "Inter_600SemiBold" },
            ]}
          >
            {device.name}
          </Text>
          <Text
            style={[
              styles.subtitle,
              { color: colors.textSecondary, fontFamily: "Inter_400Regular" },
            ]}
          >
            Available nearby
          </Text>
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              onConnect();
            }}
            style={[styles.connectBtn, { backgroundColor: colors.tint }]}
          >
            <Text style={[styles.connectText, { fontFamily: "Inter_600SemiBold" }]}>
              Connect
            </Text>
          </Pressable>
          <Pressable onPress={onDismiss} style={styles.dismissBtn}>
            <Feather name="x" size={18} color={colors.textSecondary} />
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 16,
    right: 16,
    borderRadius: 20,
    overflow: "hidden",
    zIndex: 999,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.15,
        shadowRadius: 20,
      },
      android: { elevation: 12 },
    }),
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  iconBg: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  info: { flex: 1, gap: 2 },
  title: { fontSize: 15 },
  subtitle: { fontSize: 12 },
  actions: { flexDirection: "row", alignItems: "center", gap: 8 },
  connectBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  connectText: { color: "#fff", fontSize: 13 },
  dismissBtn: {
    width: 32,
    height: 32,
    justifyContent: "center",
    alignItems: "center",
  },
});
