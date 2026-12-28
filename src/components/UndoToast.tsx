import { useEffect, useState } from 'react';
import { RotateCcw, X } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import type { UndoToastState } from '@/store/useHydraStore';
import { FONT_FAMILY, useHydraTheme } from '@/theme';

export function UndoToast({
  toast,
  onUndo,
  onDismiss,
  bottomOffset = 14,
}: {
  toast: UndoToastState | null;
  onUndo: () => void;
  onDismiss: () => void;
  bottomOffset?: number;
}) {
  const { isDark } = useHydraTheme();
  const [progress, setProgress] = useState(1);

  useEffect(() => {
    if (!toast) return;
    setProgress(1);
    const interval = setInterval(() => {
      const remaining = Math.max(0, toast.expiresAt - Date.now());
      setProgress(remaining / 5000);
    }, 60);
    return () => clearInterval(interval);
  }, [toast]);

  if (!toast) return null;

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 16,
        right: 16,
        bottom: bottomOffset,
        zIndex: 50,
      }}
    >
      <View
        style={{
          backgroundColor: isDark ? '#152A3D' : '#0C1E2E',
          borderRadius: 16,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: isDark ? '#284966' : '#1E3A54',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 8 },
          shadowOpacity: 0.25,
          shadowRadius: 16,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 14,
            paddingVertical: 11,
            gap: 10,
          }}
        >
          <Text
            numberOfLines={1}
            style={{
              fontFamily: FONT_FAMILY.semibold,
              fontSize: 13,
              color: '#EFF6FC',
              flex: 1,
            }}
          >
            {toast.message}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Undo last drink log"
            onPress={onUndo}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              backgroundColor: 'rgba(56,189,248,0.2)',
              paddingHorizontal: 11,
              paddingVertical: 6,
              borderRadius: 10,
              minHeight: 34,
            }}
          >
            <RotateCcw size={13} color="#38BDF8" strokeWidth={2.5} />
            <Text
              style={{
                fontFamily: FONT_FAMILY.bold,
                fontSize: 12,
                color: '#38BDF8',
              }}
            >
              Undo
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss toast"
            onPress={onDismiss}
            hitSlop={8}
            style={{ padding: 4 }}
          >
            <X size={15} color="#9BB4C9" />
          </Pressable>
        </View>
        <View style={{ height: 3, backgroundColor: 'rgba(255,255,255,0.1)' }}>
          <View
            style={{
              height: '100%',
              width: `${Math.round(progress * 100)}%`,
              backgroundColor: '#38BDF8',
            }}
          />
        </View>
      </View>
    </View>
  );
}
