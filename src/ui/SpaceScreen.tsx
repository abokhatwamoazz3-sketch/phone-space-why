import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  BackHandler,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatBytes } from '../engine/estimate';
import { scan, type Group, type MediaItem, type Report } from '../engine/scan';
import { demoLibrary } from '../library/demo';
import { askForAccess, deleteItems, readLibrary, type Access } from '../library/media';
import { Button } from './Button';
import { GroupView } from './GroupView';
import { space, type, useTheme } from './theme';

type Stage =
  | { kind: 'start' }
  | { kind: 'scanning'; count: number }
  | { kind: 'denied' }
  | { kind: 'error'; message: string }
  | { kind: 'report'; report: Report; items: MediaItem[] };

/** Web has no photo library, so it shows a clearly labelled sample instead. */
const SAMPLE_ONLY = Platform.OS === 'web';

export function SpaceScreen() {
  const t = useTheme();
  const scheme = useColorScheme();
  const [stage, setStage] = useState<Stage>({ kind: 'start' });
  const [access, setAccess] = useState<Access>('all');
  const [openGroup, setOpenGroup] = useState<Group | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  const appear = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!openGroup) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpenGroup(null);
      return true;
    });
    return () => sub.remove();
  }, [openGroup]);

  const show = useCallback(
    (items: MediaItem[]) => {
      const report = scan(items);
      setStage({ kind: 'report', report, items });
      appear.setValue(reduceMotion ? 1 : 0);
      if (!reduceMotion) Animated.spring(appear, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 0 }).start();
      AccessibilityInfo.announceForAccessibility(`Done. About ${formatBytes(report.freeableBytes)} you could free.`);
    },
    [appear, reduceMotion],
  );

  const start = async () => {
    setNote(null);
    if (SAMPLE_ONLY) {
      show(demoLibrary());
      return;
    }
    try {
      const a = await askForAccess();
      setAccess(a);
      if (a === 'denied') {
        setStage({ kind: 'denied' });
        return;
      }
      setStage({ kind: 'scanning', count: 0 });
      const items = await readLibrary((count) => setStage({ kind: 'scanning', count }));
      show(items);
    } catch (e) {
      setStage({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  };

  const remove = async (ids: string[]) => {
    if (stage.kind !== 'report') return;
    setBusy(true);
    const ok = SAMPLE_ONLY ? true : await deleteItems(ids);
    setBusy(false);
    if (!ok) {
      setNote('Nothing was deleted.');
      return;
    }
    const gone = new Set(ids);
    const items = stage.items.filter((i) => !gone.has(i.id));
    setOpenGroup(null);
    show(items);
    setNote(
      SAMPLE_ONLY
        ? `Sample only: nothing was really deleted. ${ids.length} removed from the sample.`
        : Platform.OS === 'ios'
          ? `Deleted ${ids.length}. They stay in Recently Deleted in Photos for 30 days; empty it there to free the space now.`
          : `Deleted ${ids.length}.`,
    );
  };

  if (stage.kind === 'report' && openGroup) {
    const fresh = stage.report.groups.find((g) => g.id === openGroup.id) ?? openGroup;
    return (
      <SafeAreaView style={[styles.flex, { backgroundColor: t.bg }]} edges={['top', 'left', 'right']}>
        <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
        <GroupView group={fresh} sample={SAMPLE_ONLY} busy={busy} reduceMotion={reduceMotion} onBack={() => setOpenGroup(null)} onDelete={remove} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: t.bg }]} edges={['top', 'left', 'right']}>
      <StatusBar style={scheme === 'light' ? 'dark' : 'light'} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[type.label, { color: t.accent }]}>PHONE SPACE WHY</Text>
        <Text style={[type.display, { color: t.text, marginTop: space.s }]} accessibilityRole="header">
          What's filling your phone?
        </Text>
        <Text style={[type.body, { color: t.textDim, marginTop: space.s }]}>
          It finds big videos, look-alike photos, old screenshots and saved chat media. You pick what goes. Nothing leaves your phone.
        </Text>

        {stage.kind === 'start' && (
          <View style={{ marginTop: space.xl, alignSelf: 'flex-start' }}>
            <Button label={SAMPLE_ONLY ? 'See a sample scan' : 'Scan my photos'} kind="primary" icon="search-outline" onPress={start} reduceMotion={reduceMotion} />
            {SAMPLE_ONLY && (
              <Text style={[type.footnote, { color: t.textDim, marginTop: space.s }]}>
                A web browser cannot read your photos. Open the app on a phone to scan yours.
              </Text>
            )}
          </View>
        )}

        {stage.kind === 'scanning' && (
          <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border, marginTop: space.xl }]} accessibilityLiveRegion="polite">
            <ActivityIndicator color={t.accent} />
            <Text style={[type.callout, { color: t.text }]}>
              Reading {stage.count.toLocaleString()} photos and videos…
            </Text>
          </View>
        )}

        {stage.kind === 'denied' && (
          <View style={[styles.card, styles.column, { backgroundColor: t.surface, borderColor: t.border, marginTop: space.xl }]}>
            <Text style={[type.headline, { color: t.text }]}>The app needs access to your photos</Text>
            <Text style={[type.callout, { color: t.textDim }]}>
              It reads only facts like size and date to sort them, on your phone. Turn on access in Settings, then come back.
            </Text>
            <View style={styles.row}>
              <Button label="Open Settings" kind="primary" icon="settings-outline" onPress={() => Linking.openSettings()} reduceMotion={reduceMotion} />
              <Button label="Try again" onPress={start} reduceMotion={reduceMotion} />
            </View>
          </View>
        )}

        {stage.kind === 'error' && (
          <View style={[styles.card, styles.column, { backgroundColor: t.surface, borderColor: t.border, marginTop: space.xl }]}>
            <Text style={[type.headline, { color: t.text }]}>The scan stopped</Text>
            <Text style={[type.callout, { color: t.textDim }]}>{stage.message}</Text>
            <Button label="Try again" onPress={start} reduceMotion={reduceMotion} />
          </View>
        )}

        {stage.kind === 'report' && (
          <Animated.View
            style={{
              opacity: appear,
              transform: [{ translateY: reduceMotion ? 0 : appear.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
            }}
          >
            <Summary report={stage.report} sample={SAMPLE_ONLY} limited={access === 'limited'} onOpen={setOpenGroup} onRescan={start} reduceMotion={reduceMotion} />
          </Animated.View>
        )}

        {note && (
          <Text style={[type.footnote, { color: t.success, marginTop: space.l }]} accessibilityLiveRegion="polite">
            {note}
          </Text>
        )}

        <Text style={[type.footnote, { color: t.textDim, marginTop: space.xxl, textAlign: 'center' }]}>
          Sizes are estimates. Free and open source.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Summary({
  report,
  sample,
  limited,
  onOpen,
  onRescan,
  reduceMotion,
}: {
  report: Report;
  sample: boolean;
  limited: boolean;
  onOpen: (g: Group) => void;
  onRescan: () => void;
  reduceMotion: boolean;
}) {
  const t = useTheme();
  const big = report.groups.find((g) => g.id === 'big-videos');
  const empty = report.scannedPhotos + report.scannedVideos === 0;

  return (
    <View style={{ marginTop: space.xl }}>
      {sample && (
        <View style={[styles.pill, { borderColor: t.accent }]}>
          <Text style={[type.label, { color: t.accent }]}>SAMPLE PHOTOS</Text>
        </View>
      )}
      {limited && (
        <Text style={[type.footnote, { color: t.textDim, marginBottom: space.m }]}>
          You gave access to some photos only, so this covers just those.
        </Text>
      )}
      {empty ? (
        <Text style={[type.title, { color: t.text }]}>No photos or videos found.</Text>
      ) : (
        <>
          <Text style={[type.display, { color: t.accent }]} accessibilityRole="header">
            About {formatBytes(report.freeableBytes)}
          </Text>
          <Text style={[type.headline, { color: t.text, marginTop: space.xs }]}>you could free without much thought</Text>
          <Text style={[type.callout, { color: t.textDim, marginTop: space.s }]}>
            {big ? `Plus about ${formatBytes(big.bytes)} in ${big.items.length} big ${big.items.length === 1 ? 'video' : 'videos'} to look at. ` : ''}
            Checked {report.scannedPhotos.toLocaleString()} photos and {report.scannedVideos.toLocaleString()} videos, about {formatBytes(report.totalBytes)} in all.
          </Text>
        </>
      )}

      <View style={{ marginTop: space.xl, gap: space.s }}>
        {report.groups.map((g) => (
          <Pressable
            key={g.id}
            onPress={() => onOpen(g)}
            accessibilityRole="button"
            accessibilityLabel={`${g.title}: ${g.items.length} items, about ${formatBytes(g.bytes)}`}
            style={({ pressed }) => [styles.row, styles.groupRow, { backgroundColor: t.surface, borderColor: t.border, opacity: pressed ? 0.85 : 1 }]}
          >
            <Ionicons name={ICONS[g.id]} size={22} color={t.accent} />
            <View style={styles.flex}>
              <Text style={[type.headline, { color: t.text }]}>{g.title}</Text>
              <Text style={[type.footnote, { color: t.textDim }]}>
                {g.items.length.toLocaleString()} {g.id === 'big-videos' ? 'to look at' : `items, ${g.suggestedIds.length.toLocaleString()} suggested`}
              </Text>
            </View>
            <Text style={[type.headline, { color: t.text }]}>{formatBytes(g.bytes)}</Text>
            <Ionicons name="chevron-forward" size={18} color={t.textDim} />
          </Pressable>
        ))}
      </View>

      <View style={{ marginTop: space.l, alignSelf: 'flex-start' }}>
        <Button label="Scan again" kind="quiet" icon="refresh-outline" onPress={onRescan} reduceMotion={reduceMotion} />
      </View>
    </View>
  );
}

const ICONS: Record<Group['id'], keyof typeof Ionicons.glyphMap> = {
  'big-videos': 'videocam-outline',
  'look-alike': 'copy-outline',
  'old-screenshots': 'phone-portrait-outline',
  'screen-recordings': 'radio-button-on-outline',
  'chat-media': 'chatbubbles-outline',
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: space.xl, paddingBottom: space.xxxl },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.l, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  column: { flexDirection: 'column', alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  groupRow: { minHeight: 64, paddingHorizontal: space.l, paddingVertical: space.m, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  pill: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 999, paddingHorizontal: space.m, paddingVertical: space.xs, marginBottom: space.m },
});
