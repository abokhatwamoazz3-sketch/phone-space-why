import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { estimateBytes, formatBytes } from '../engine/estimate';
import type { Group } from '../engine/scan';
import { Button } from './Button';
import { Thumb } from './Thumb';
import { space, type, useTheme } from './theme';

interface Props {
  group: Group;
  sample: boolean;
  busy: boolean;
  reduceMotion: boolean;
  onBack: () => void;
  onDelete: (ids: string[]) => void;
}

const COLUMNS = 3;

/** One group: what it is, the photos or videos in it, and a delete bar for the ones you pick. */
export function GroupView({ group, sample, busy, reduceMotion, onBack, onDelete }: Props) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const size = Math.floor((Math.min(width, 720) - space.l * 2) / COLUMNS);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const suggested = useMemo(() => new Set(group.suggestedIds), [group]);

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const bytes = group.items.filter((i) => selected.has(i.id)).reduce((s, i) => s + estimateBytes(i), 0);
  const allSuggestedPicked = group.suggestedIds.length > 0 && group.suggestedIds.every((id) => selected.has(id));
  // In look-alike sets, the first photo of each set is the one we keep.
  const kept = (id: string) => group.id === 'look-alike' && !suggested.has(id);

  return (
    <View style={styles.flex}>
      <FlatList
        data={group.items}
        keyExtractor={(i) => i.id}
        numColumns={COLUMNS}
        contentContainerStyle={{ paddingHorizontal: space.l, paddingBottom: 120 }}
        initialNumToRender={24}
        windowSize={7}
        ListHeaderComponent={
          <View style={{ paddingTop: space.s, paddingBottom: space.l }}>
            <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back to the summary" hitSlop={12} style={({ pressed }) => [styles.back, { opacity: pressed ? 0.6 : 1 }]}>
              <Ionicons name="chevron-back" size={22} color={t.accent} />
              <Text style={[type.headline, { color: t.accent }]}>Summary</Text>
            </Pressable>
            <Text style={[type.title, { color: t.text, marginTop: space.m }]} accessibilityRole="header">
              {group.title}
            </Text>
            <Text style={[type.callout, { color: t.textDim, marginTop: space.s }]}>{group.why}</Text>
            {group.suggestedIds.length > 0 && (
              <View style={{ marginTop: space.l, alignSelf: 'flex-start' }}>
                <Button
                  label={allSuggestedPicked ? 'Unselect all' : `Select the ${group.suggestedIds.length} suggested`}
                  icon={allSuggestedPicked ? 'close-circle-outline' : 'checkmark-done-outline'}
                  onPress={() => setSelected(allSuggestedPicked ? new Set() : new Set(group.suggestedIds))}
                  reduceMotion={reduceMotion}
                />
              </View>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <Thumb item={item} size={size} sample={sample} selected={selected.has(item.id)} kept={kept(item.id)} onToggle={() => toggle(item.id)} />
        )}
      />
      <View style={[styles.bar, { backgroundColor: t.surface, borderTopColor: t.border }]}>
        <View style={styles.flex}>
          <Text style={[type.headline, { color: t.text }]}>{selected.size === 0 ? 'Tap to pick' : `${selected.size} picked`}</Text>
          <Text style={[type.footnote, { color: t.textDim }]}>
            {selected.size === 0 ? 'Nothing is picked for you.' : `About ${formatBytes(bytes)}`}
          </Text>
        </View>
        <Button
          label={busy ? 'Deleting…' : 'Delete'}
          kind="danger"
          icon="trash-outline"
          disabled={selected.size === 0 || busy}
          hint="Your phone will ask you to confirm"
          onPress={() => onDelete([...selected])}
          reduceMotion={reduceMotion}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, alignSelf: 'flex-start' },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: space.l,
    paddingTop: space.m,
    paddingBottom: space.xl,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
