import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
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
import { useTheme } from "@/hooks/useTheme";
import type { DeviceStatus, DeviceType } from "@/context/EcosystemContext";

interface Props {
  id: string;
  name: string;
  type: DeviceType;
  status: DeviceStatus;
  signalStrength?: number;
  isPaired?: boolean;
  onPress?: () => void;
  isNew?: boolean;
}

function StatusDot({ status, colors }: { status: DeviceStatus; colors: any }) {
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (status === "connected" || status === "reconnecting") {
      const anim = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1.4, duration: 900, useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
        ])
      );
      anim.start();
      return () => anim.stop();
    }
    pulse.setValue(1);
  }, [status]);

  const color =
    status === "connected"
      ? colors.success
      : status === "reconnecting"
      ? colors.warning
      : status === "available" || status === "nearby"
      ? colors.tint
      : colors.textTertiary;

  return (
    <View style={styles.dotContainer}>
      {(status === "connected" || status === "reconnecting") && (
        <Animated.View
          style={[
            styles.dotPulse,
            { backgroundColor: color, transform: [{ scale: pulse }] },
          ]}
        />
      )}
      <View style={[styles.dot, { backgroundColor: color }]} />
    </View>
  );
}

const STATUS_LABELS: Record<DeviceStatus, string> = {
  offline: "Offline",
  nearby: "Nearby",
  available: "Available",
  connected: "Connected",
  reconnecting: "Reconnecting...",
};

export function DeviceCard({
  name,
  type,
  status,
  signalStrength,
  isPaired,
  onPress,
  isNew,
}: Props) {
  const { colors } = useTheme();
  const fadeAnim = useRef(new Animated.Value(isNew ? 0 : 1)).current;
  const slideAnim = useRef(new Animated.Value(isNew ? 20 : 0)).current;

  useEffect(() => {
    if (isNew) {
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: 0, duration: 400, useNativeDriver: true }),
      ]).start();
    }
  }, [isNew]);

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress?.();
  };

  const deviceIcon =
    type === "laptop" ? (
      <Feather name="monitor" size={22} color={colors.tint} />
    ) : type === "tablet" ? (
      <MaterialCommunityIcons name="tablet" size={22} color={colors.tint} />
    ) : (
      <Feather name="smartphone" size={22} color={colors.tint} />
    );

  const signalBars = signalStrength !== undefined ? Math.ceil(signalStrength / 25) : 0;

  return (
    <Animated.View
      style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}
    >
      <Pressable
        onPress={handlePress}
        style={({ pressed }) => [
          styles.card,
          {
            backgroundColor: colors.card,
            borderColor: colors.cardBorder,
            opacity: pressed ? 0.85 : 1,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          },
        ]}
      >
        <View style={[styles.iconBg, { backgroundColor: colors.tint + "18" }]}>
          {deviceIcon}
        </View>

        <View style={styles.info}>
          <View style={styles.nameRow}>
            <Text style={[styles.name, { color: colors.text, fontFamily: "Inter_600SemiBold" }]}>
              {name}
            </Text>
            {isPaired && (
              <View style={[styles.pairedBadge, { backgroundColor: colors.tint + "22" }]}>
                <Feather name="shield" size={10} color={colors.tint} />
                <Text style={[styles.pairedText, { color: colors.tint }]}>Trusted</Text>
              </View>
            )}
          </View>
          <Text style={[styles.status, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
            {STATUS_LABELS[status]}
          </Text>
        </View>

        <View style={styles.right}>
          {signalStrength !== undefined && (
            <View style={styles.signalBars}>
              {[1, 2, 3, 4].map((bar) => (
                <View
                  key={bar}
                  style={[
                    styles.signalBar,
                    {
                      height: bar * 4 + 4,
                      backgroundColor:
                        bar <= signalBars ? colors.tint : colors.textTertiary + "50",
                    },
                  ]}
                />
              ))}
            </View>
          )}
          <StatusDot status={status} colors={colors} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 14,
    marginBottom: 10,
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
  iconBg: {
    width: 48,
    height: 48,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  info: { flex: 1, gap: 4 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { fontSize: 16 },
  status: { fontSize: 13 },
  pairedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },
  pairedText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  right: { alignItems: "flex-end", gap: 8 },
  signalBars: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 2,
  },
  signalBar: { width: 4, borderRadius: 2 },
  dotContainer: { width: 12, height: 12, justifyContent: "center", alignItems: "center" },
  dot: { width: 10, height: 10, borderRadius: 5, position: "absolute" },
  dotPulse: { width: 10, height: 10, borderRadius: 5, opacity: 0.3, position: "absolute" },
});
