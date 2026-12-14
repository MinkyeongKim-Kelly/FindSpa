// 정보 수정 제안 작성 — 기능정의서 F-17

import { REPORT_CONTENT_MAX, REPORT_FIELDS, validateReportDraft } from '@fandspa/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Field } from '@/components/form';
import { Button, Card, Chip, Icon, Row, T } from '@/components/ui';
import { Radius, Spacing, useColors } from '@/constants/theme';
import { DATA_MODE } from '@/data/source';
import { submitReport } from '@/data/user-posts';
import { useAppStore } from '@/store/app-store';

export default function ReportScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const facility = useAppStore().getFacility(id);
  const [field, setField] = useState('');
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function send() {
    const draft = { facilityId: id, field, content };
    const problem = validateReportDraft(draft);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await submitReport(draft, facility?.name ?? '');
      setDone(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <View style={styles.done}>
        <View style={[styles.doneIcon, { backgroundColor: c.tintSoft }]}>
          <Icon name="checkmark" size={34} color={c.tint} />
        </View>
        <T variant="title">고마워요!</T>
        <T secondary style={styles.center}>
          {DATA_MODE === 'sample'
            ? '샘플 모드라 서버로 보내지 않고 이 휴대폰에만 저장했어요.\n내 정보 > 정보 수정 제안에서 볼 수 있어요.'
            : '확인 후 시설 정보에 반영할게요.'}
        </T>
        <Button label="시설로 돌아가기" onPress={() => router.back()} style={styles.wide} />
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.body}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentInsetAdjustmentBehavior="automatic">
      <Card style={styles.intro}>
        <View style={[styles.introIcon, { backgroundColor: c.tintSoft }]}>
          <Icon name="create-outline" size={20} color={c.tint} />
        </View>
        <View style={styles.flex}>
          <T variant="heading">{facility?.name ?? '시설'}</T>
          <T variant="small" secondary>
            틀리거나 바뀐 정보를 알려 주시면 확인 후 고칠게요.
          </T>
        </View>
      </Card>

      <T variant="bodyBold">어떤 정보인가요?</T>
      <Row>
        {REPORT_FIELDS.map((f) => (
          <Chip key={f} label={f} selected={field === f} onPress={() => {
              setField(f);
              setError(null);
            }} />
        ))}
      </Row>

      <Field
        label="바뀐 내용"
        value={content}
        onChangeText={(v) => {
          setContent(v);
          setError(null);
        }}
        max={REPORT_CONTENT_MAX}
        multiline
        placeholder="예: 성인 요금이 12,000원에서 13,000원으로 올랐어요 (2026년 12월 방문)"
      />

      {error && <T color={c.danger}>{error}</T>}
      <Button label={busy ? '보내는 중…' : '보내기'} icon="paper-plane-outline" onPress={send} disabled={busy} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: Spacing.four, gap: Spacing.three },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.five, gap: Spacing.three },
  center: { textAlign: 'center' },
  flex: { flex: 1, gap: 2 },
  intro: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three, padding: Spacing.four },
  introIcon: { width: 42, height: 42, borderRadius: Radius.medium, alignItems: 'center', justifyContent: 'center' },
  doneIcon: { width: 72, height: 72, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  wide: { alignSelf: 'stretch' },
});
