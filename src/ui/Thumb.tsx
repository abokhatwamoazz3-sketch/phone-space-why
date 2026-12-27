import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { estimateBytes, formatBytes } from '../engine/estimate';
import type { MediaItem } from '../engine/scan';
import { thumbnailUri } from '../library/media';
import { space, type, useTheme } from './theme';

interface Props {
  item: MediaItem;
  size: number;
  selected: boolean;
  kept?: boolean;
  sample: boolean;
  onToggle: () => void;
}

function duration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** One photo or video in the grid. Tap to select or unselect it. */
export function Thumb({ item, size, selected, kept, sample, onToggle }: Props) {
  const t = useTheme();
  const [uri, setUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (sample) return;
    let live = true;
    thumbnailUri(item.id)
      .then((u) => live && setUri(u))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [item.id, sample]);

  const tileColor = t.tile[Number(item.id.replace(/\D/g, '').slice(-2) || 0) % t.tile.length];
  const label = `${item.kind === 'video' ? 'Video' : 'Photo'}, ${item.filename}, about ${formatBytes(estimateBytes(item))}${kept ? ', kept' : ''}`;

  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [{ width: size, height: size, padding: 1, opacity: pressed ? 0.8 : 1 }]}
    >
      <View style={[styles.tile, { backgroundColor: tileColor }]}>
        {uri && !failed ? (
          <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" recyclingKey={item.id} transition={120} />
        ) : (
          <Ionicons name={item.kind === 'video' ? 'videocam-outline' : 'image-outline'} size={size * 0.24} color={t.textDim} />
        )}
        {item.kind === 'video' && (
          <View style={[styles.badge, styles.bottomLeft, { backgroundColor: t.overlay }]}>
            <Text style={[type.footnote, styles.badgeText, { color: t.onOverlay }]}>
              {duration(item.durationSec)} · {formatBytes(estimateBytes(item))}
            </Text>
          </View>
        )}
        {kept && (
          <View style={[styles.badge, styles.topLeft, { backgroundColor: t.overlay }]}>
            <Text style={[type.footnote, styles.badgeText, { color: t.onOverlay }]}>Kept</Text>
          </View>
        )}
        {item.isFavorite && <Ionicons name="heart" size={16} color={t.danger} style={styles.heart} />}
        <View style={[styles.check, { borderColor: t.onOverlay, backgroundColor: selected ? t.danger : t.overlay }]}>
          {selected && <Ionicons name="checkmark" size={14} color={t.onDanger} />}
        </View>
        {selected && <View style={[StyleSheet.absoluteFill, { borderWidth: 3, borderColor: t.danger }]} pointerEvents="none" />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderRadius: 4 },
  badge: { position: 'absolute', borderRadius: 6, paddingHorizontal: space.xs + 2, paddingVertical: 2 },
  bottomLeft: { left: space.xs, bottom: space.xs },
  topLeft: { left: space.xs, top: space.xs },
  badgeText: { fontSize: 11, lineHeight: 14 },
  heart: { position: 'absolute', left: space.xs, bottom: space.xs },
  check: { position: 'absolute', right: space.xs, top: space.xs, width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
