// 1:1 문의 작성

import { INQUIRY_BODY_MAX, INQUIRY_TITLE_MAX, validateInquiryDraft } from '@fandspa/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { Field } from '@/components/form';
import { Button, T } from '@/components/ui';
import { Spacing, useColors } from '@/constants/theme';
import { DATA_MODE } from '@/data/source';
import { submitInquiry } from '@/data/user-posts';

export default function NewInquiryScreen() {
  const c = useColors();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    const problem = validateInquiryDraft({ title, body });
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await submitInquiry({ title, body });
      router.back();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <ScrollView
      contentContainerStyle={styles.body}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentInsetAdjustmentBehavior="automatic">
      <Field label="제목" value={title} onChangeText={(v) => {
          setTitle(v);
          setError(null);
        }} max={INQUIRY_TITLE_MAX} placeholder="예: 찜 목록이 사라졌어요" />
      <Field
        label="내용"
        value={body}
        onChangeText={(v) => {
          setBody(v);
          setError(null);
        }}
        max={INQUIRY_BODY_MAX}
        multiline
        placeholder="궁금한 점이나 불편한 점을 자세히 적어 주세요"
      />
      {DATA_MODE === 'sample' && (
        <T variant="small" secondary>
          샘플 모드라 서버로 보내지 않고 이 휴대폰에만 저장해요.
        </T>
      )}
      {error && <T color={c.danger}>{error}</T>}
      <Button label={busy ? '보내는 중…' : '보내기'} icon="paper-plane-outline" onPress={send} disabled={busy} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: Spacing.four, gap: Spacing.four },
});
