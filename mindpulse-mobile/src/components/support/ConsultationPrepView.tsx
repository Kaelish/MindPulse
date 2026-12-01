/**
 * "Prepare for a Consultation" — four short prompts and a generated summary
 * the patient can review, copy or share before an appointment.
 *
 * Strictly local and session-only: the answers live in this component's state
 * and are dropped when the sheet closes. Nothing is written to Supabase or
 * AsyncStorage, nothing is attached to the assessment, and no text is
 * interpreted — the summary is just the patient's own words, in order.
 * Booking itself is handed back to the caller (the existing save-first
 * Clinics flow), never performed from here.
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

interface Props {
  /** Routes into the existing consultation/booking flow (guard lives above). */
  onBookConsultation: () => void;
}

/** One slot per prompt — the dictionary ships exactly four in every locale. */
const FIELD_COUNT = 4;

export const ConsultationPrepView: React.FC<Props> = ({ onBookConsultation }) => {
  const { t } = useTranslation();
  const copy = t.results.gentleReminder.support.prep;

  const [answers, setAnswers] = useState<string[]>(() => Array(FIELD_COUNT).fill(''));
  const [copied, setCopied] = useState(false);
  const [shareFailed, setShareFailed] = useState(false);

  const filled = copy.prompts
    .map((prompt, index) => ({ prompt, answer: (answers[index] ?? '').trim() }))
    .filter((entry) => entry.answer.length > 0);

  const summary = filled
    .map((entry, index) => `${index + 1}. ${entry.prompt}\n${entry.answer}`)
    .join('\n\n');
  const dirty = filled.length > 0;

  const setAnswer = (index: number, text: string) => {
    setAnswers((prev) => prev.map((value, i) => (i === index ? text : value)));
    setCopied(false);
    setShareFailed(false);
  };

  const copySummary = () => {
    setShareFailed(false);
    try {
      Clipboard.setString(summary);
      setCopied(true);
    } catch {
      setShareFailed(true);
    }
  };

  const shareSummary = async () => {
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

      {/* The generated summary — the patient's own words, nothing else. */}
      <View style={styles.notesBox}>
        <View style={styles.notesHead}>
          <Ionicons name="document-text-outline" size={14} color={tone('#B07B57')} />
          <Text style={styles.notesTitle}>{copy.notesTitle}</Text>
        </View>
        <Text style={styles.notesText}>
          {dirty ? summary : copy.empty}
        </Text>
      </View>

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
          onPress={copySummary}
          disabled={!dirty}
          activeOpacity={0.8}
          accessibilityRole="button"
        >
          <Ionicons name="copy-outline" size={15} color={tone('#C4907A')} />
          <Text style={styles.actionText}>{copy.copy}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, !dirty && styles.actionBtnDisabled]}
          onPress={shareSummary}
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

      <View style={styles.privacyPill}>
        <Ionicons name="lock-closed-outline" size={11} color={tone('#55607A')} />
        <Text style={styles.privacyText}>{copy.privacy}</Text>
      </View>

      <TouchableOpacity
        style={styles.primaryBtn}
        onPress={onBookConsultation}
        activeOpacity={0.85}
        accessibilityRole="button"
      >
        <Ionicons name="calendar-outline" size={16} color={Colors.white} />
        <Text style={styles.primaryText}>{copy.book}</Text>
      </TouchableOpacity>
    </>
  );
};

const makeStyles = () =>
  StyleSheet.create({
    intro: {
      fontSize: 12.5,
      lineHeight: 18,
      color: Colors.textSecondary,
      marginBottom: 12,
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

    notesBox: {
      backgroundColor: toneBg('#FDF6F0'),
      borderRadius: Radius.lg,
      borderWidth: 1,
      borderColor: toneBg('#F2E3D8'),
      padding: 12,
      marginTop: 4,
      marginBottom: 10,
    },
    notesHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 6,
    },
    notesTitle: {
      fontSize: 11.5,
      fontWeight: '800',
      letterSpacing: 0.3,
      color: tone('#B07B57'),
    },
    notesText: {
      fontSize: 12.5,
      lineHeight: 18,
      color: Colors.textPrimary,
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
      marginBottom: 10,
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

    privacyPill: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 6,
      backgroundColor: toneBg('#F4F6FF'),
      borderRadius: Radius.md,
      paddingHorizontal: 10,
      paddingVertical: 8,
      marginBottom: 12,
    },
    privacyText: {
      flex: 1,
      fontSize: 11,
      lineHeight: 15.5,
      color: '#55607A',
    },

    primaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: Colors.primary,
      borderRadius: Radius.full,
      paddingVertical: 12,
    },
    primaryText: {
      fontSize: 13.5,
      fontWeight: '800',
      color: Colors.white,
    },
  });

let styles = makeStyles();
registerThemeStyles(() => {
  styles = makeStyles();
});
