/**
 * "What I Wish Someone Understood" — four optional prompts in a private
 * writing space.
 *
 * Deliberately temporary: the text lives in this component's state, is never
 * written to Supabase or AsyncStorage, is never linked to an assessment and
 * is never interpreted. Closing the sheet discards it, which the on-screen
 * note says plainly. Copy and share exist, but only as explicit presses the
 * patient makes — nothing leaves this screen on its own.
 */
import React, { useState } from 'react';
import {
  Clipboard,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../theme/colors';
import { Radius } from '../../theme/typography';
import { registerThemeStyles, tone, toneBg } from '../../theme/theme';
import { useTranslation } from '../../i18n/language';

/** One slot per prompt — the dictionary ships exactly four in every locale. */
const FIELD_COUNT = 4;

export const PrivateReflectionView: React.FC = () => {
  const { t } = useTranslation();
  const copy = t.results.gentleReminder.support.reflection;

  const [answers, setAnswers] = useState<string[]>(() => Array(FIELD_COUNT).fill(''));
  const [copied, setCopied] = useState(false);
  const [shareFailed, setShareFailed] = useState(false);

  const filled = copy.prompts
    .map((prompt, index) => ({ prompt, answer: (answers[index] ?? '').trim() }))
    .filter((entry) => entry.answer.length > 0);

  const summary = filled
    .map((entry) => `${entry.prompt} ${entry.answer}`)
    .join('\n\n');
  const dirty = filled.length > 0;

  const setAnswer = (index: number, text: string) => {
    setAnswers((prev) => prev.map((value, i) => (i === index ? text : value)));
    setCopied(false);
    setShareFailed(false);
  };

  const copyReflection = () => {
    setShareFailed(false);
    try {
      Clipboard.setString(summary);
      setCopied(true);
    } catch {
      setShareFailed(true);
    }
  };

  const shareReflection = async () => {
    setShareFailed(false);
    try {
      await Share.share({ message: summary });
    } catch {
      setShareFailed(true);
    }
  };

  const clearAll = () => {
    setAnswers(Array(FIELD_COUNT).fill(''));
    setCopied(false);
    setShareFailed(false);
  };

  return (
    <>
      <Text style={styles.intro}>{copy.intro}</Text>

      {/* Said up front, before anything is typed: temporary, never uploaded. */}
      <View style={styles.temporaryNote}>
        <Ionicons name="eye-outline" size={14} color={tone('#55607A')} />
        <Text style={styles.temporaryText}>{copy.temporary}</Text>
      </View>

      {copy.prompts.map((prompt, index) => (
        <View key={prompt} style={styles.fieldWrap}>
          <Text style={styles.fieldLabel}>{prompt}</Text>
          <TextInput
            style={styles.input}
            value={answers[index] ?? ''}
            onChangeText={(text) => setAnswer(index, text)}
            placeholderTextColor={Colors.textHint}
            multiline
            textAlignVertical="top"
            accessibilityLabel={prompt}
          />
        </View>
      ))}

      {!dirty && <Text style={styles.empty}>{copy.empty}</Text>}

      {copied && (
        <View style={styles.statusRow}>
          <Ionicons name="checkmark-circle" size={14} color={tone('#2E7D32')} />
          <Text style={styles.statusText}>{copy.copied}</Text>
        </View>
      )}
      {shareFailed && (
        <View style={styles.statusRow}>
          <Ionicons name="information-circle-outline" size={14} color={tone('#B26A00')} />
          <Text style={[styles.statusText, styles.statusWarn]}>{copy.shareError}</Text>
        </View>
      )}

      <View style={styles.actionRow}>
        <TouchableOpacity
          style={[styles.actionBtn, !dirty && styles.actionBtnDisabled]}
          onPress={copyReflection}
          disabled={!dirty}
          activeOpacity={0.8}
          accessibilityRole="button"
        >
          <Ionicons name="copy-outline" size={15} color={tone('#C4907A')} />
          <Text style={styles.actionText}>{copy.copy}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, !dirty && styles.actionBtnDisabled]}
          onPress={shareReflection}
          disabled={!dirty}
          activeOpacity={0.8}
          accessibilityRole="button"
        >
          <Ionicons name="share-outline" size={15} color={tone('#C4907A')} />
          <Text style={styles.actionText}>{copy.share}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, !dirty && styles.actionBtnDisabled]}
          onPress={clearAll}
          disabled={!dirty}
          activeOpacity={0.8}
          accessibilityRole="button"
        >
          <Ionicons name="trash-outline" size={15} color={tone('#C4907A')} />
          <Text style={styles.actionText}>{copy.clear}</Text>
        </TouchableOpacity>
      </View>
    </>
  );
};

const makeStyles = () =>
  StyleSheet.create({
    intro: {
      fontSize: 12.5,
      lineHeight: 18,
      color: Colors.textSecondary,
      marginBottom: 10,
    },
    temporaryNote: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 7,
      backgroundColor: toneBg('#F4F6FF'),
      borderRadius: Radius.md,
      paddingHorizontal: 10,
      paddingVertical: 9,
      marginBottom: 12,
    },
    temporaryText: {
      flex: 1,
      fontSize: 11.5,
      lineHeight: 16,
      color: '#55607A',
    },

    fieldWrap: { marginBottom: 10 },
    fieldLabel: {
      fontSize: 12,
      fontWeight: '800',
      color: Colors.textPrimary,
      marginBottom: 5,
    },
    input: {
      minHeight: 56,
      borderWidth: 1,
      borderColor: Colors.border,
      borderRadius: Radius.md,
      backgroundColor: toneBg('#FFFDFB'),
      paddingHorizontal: 11,
      paddingVertical: 9,
      fontSize: 13,
      lineHeight: 18,
      color: Colors.textPrimary,
    },
    empty: {
      fontSize: 12,
      fontStyle: 'italic',
      color: Colors.textHint,
      marginBottom: 10,
    },

    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 8,
    },
    statusText: {
      flex: 1,
      fontSize: 11.5,
      fontWeight: '700',
      color: tone('#2E7D32'),
    },
    statusWarn: { color: tone('#B26A00') },

    actionRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    actionBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      borderWidth: 1,
      borderColor: Colors.border,
      borderRadius: Radius.full,
      paddingHorizontal: 12,
      paddingVertical: 8,
      backgroundColor: Colors.surface,
    },
    actionBtnDisabled: { opacity: 0.45 },
    actionText: {
      fontSize: 12,
      fontWeight: '800',
      color: Colors.textPrimary,
    },
  });

let styles = makeStyles();
registerThemeStyles(() => {
  styles = makeStyles();
});
