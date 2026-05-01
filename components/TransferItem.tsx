import { Feather } from "@expo/vector-icons";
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
import type { Transfer } from "@/context/EcosystemContext";

interface Props {
  transfer: Transfer;
  onCancel?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

function formatSpeed(bytesPerSec: number): string {
  if (bytesPerSec < 1024) return `${bytesPerSec.toFixed(0)} B/s`;
  if (bytesPerSec < 1024 * 1024) return `${(bytesPerSec / 1024).toFixed(0)} KB/s`;
  return `${(bytesPerSec / (1024 * 1024)).toFixed(1)} MB/s`;
}

function getFileIcon(fileType: string): string {
  if (fileType.startsWith("image/")) return "image";
  if (fileType.startsWith("video/")) return "film";
  if (fileType === "application/pdf") return "file-text";
  return "file";
}

export function TransferItem({ transfer, onCancel }: Props) {
  const { colors } = useTheme();
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: transfer.progress / 100,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [transfer.progress]);

  const statusColor =
    transfer.status === "completed"
      ? colors.success
      : transfer.status === "failed" || transfer.status === "cancelled"
      ? colors.error
      : colors.tint;

  const isActive = transfer.status === "transferring";
  const icon = getFileIcon(transfer.fileType);

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.card, borderColor: colors.cardBorder },
      ]}
    >
      <View style={[styles.iconBg, { backgroundColor: statusColor + "18" }]}>
        <Feather name={icon as any} size={18} color={statusColor} />
      </View>

      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text
            style={[styles.name, { color: colors.text, fontFamily: "Inter_500Medium" }]}
            numberOfLines={1}
          >
            {transfer.fileName}
          </Text>
          <View style={styles.directionBadge}>
            <Feather
              name={transfer.direction === "send" ? "upload" : "download"}
              size={12}
              color={colors.textSecondary}
            />
          </View>
        </View>

        <View style={styles.meta}>
          <Text style={[styles.metaText, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
            {formatBytes(transfer.fileSize)}
          </Text>
          <Text style={[styles.metaDot, { color: colors.textTertiary }]}>·</Text>
          <Text style={[styles.metaText, { color: colors.textSecondary, fontFamily: "Inter_400Regular" }]}>
            {transfer.deviceName}
          </Text>
          {isActive && transfer.speed > 0 && (
            <>
              <Text style={[styles.metaDot, { color: colors.textTertiary }]}>·</Text>
              <Text style={[styles.metaText, { color: colors.tint, fontFamily: "Inter_500Medium" }]}>
                {formatSpeed(transfer.speed)}
              </Text>
            </>
          )}
        </View>

        {(isActive || transfer.status === "pending") && (
          <View style={[styles.progressBg, { backgroundColor: colors.backgroundTertiary }]}>
            <Animated.View
              style={[
                styles.progressFill,
                {
                  backgroundColor: colors.tint,
                  width: progressAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["0%", "100%"],
                  }),
                },
              ]}
            />
          </View>
        )}

        {transfer.status === "completed" && (
          <Text style={[styles.doneText, { color: colors.success, fontFamily: "Inter_500Medium" }]}>
            Transfer complete
          </Text>
        )}
        {transfer.status === "cancelled" && (
          <Text style={[styles.doneText, { color: colors.error, fontFamily: "Inter_400Regular" }]}>
            Cancelled
          </Text>
        )}
      </View>

      {isActive && onCancel && (
        <Pressable onPress={onCancel} style={styles.cancelBtn}>
          <Feather name="x-circle" size={20} color={colors.textTertiary} />
        </Pressable>
      )}

      {transfer.status === "completed" && (
        <Feather name="check-circle" size={20} color={colors.success} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
    marginBottom: 8,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 4,
      },
      android: { elevation: 1 },
    }),
  },
  iconBg: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  content: { flex: 1, gap: 4 },
  topRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { flex: 1, fontSize: 14 },
  directionBadge: { width: 20, height: 20, justifyContent: "center", alignItems: "center" },
  meta: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 12 },
  metaDot: { fontSize: 12 },
  progressBg: {
    height: 4,
    borderRadius: 2,
    overflow: "hidden",
    marginTop: 4,
  },
  progressFill: { height: 4, borderRadius: 2 },
  doneText: { fontSize: 12, marginTop: 2 },
  cancelBtn: { padding: 4 },
});
