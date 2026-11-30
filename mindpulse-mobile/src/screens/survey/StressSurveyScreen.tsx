import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../theme/colors';
import { Typography, Radius, Spacing } from '../../theme/typography';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { loadAssessmentState, saveAssessmentState } from '../assessment/StressAssessmentHubScreen';
import { AssessmentTool } from '../../services/assessmentTools';
import {
  buildStressFactors,
  DECLINE_FACTOR_ID,
  MAX_OTHER_TEXT_LENGTH,
  OTHER_FACTOR_ID,
  STRESS_FACTOR_IDS,
} from '../../services/stressFactors';
import { registerThemeStyles, tone, toneBg } from '../../theme/theme';
import { useTranslation } from '../../i18n/language';
import { part1Display, part2Display, likertDisplay } from '../../i18n/translations';
import { en } from '../../i18n/en';
import { fil } from '../../i18n/fil';
import type { PssDisplayItem, LifestyleDisplayItem, LikertOption } from '../../i18n/types';

type SurveyOption = LikertOption;
type PssQuestion = PssDisplayItem;
type LifestyleQuestion = LifestyleDisplayItem;

/* PSS-10 (Cohen et al., 1983) — public-domain Perceived Stress Scale.
 * Items 4, 5, 7, 8 are reverse-scored (score = 4 - raw).
 * Recall window adapted from the original "last month" to "last 24 hours" so a
 * daily check-in measures today instead of the past 30 days. Scoring is
 * unchanged (0-40), so dashboard thresholds stay comparable. */
const PSS_REVERSE_IDS = new Set([4, 5, 7, 8]);

export const StressSurveyScreen = ({ onBack, tool }: { onBack: () => void; tool?: AssessmentTool }) => {
  const { lang, t } = useTranslation();
  const [phase, setPhase] = useState<'part1' | 'interstitial' | 'part2' | 'part3'>('part1');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});

  // Part 3 — self-reported stress factors (C2): the ids the patient picked,
  // the optional "Other" note, and the exclusive "Prefer not to say" flag.
  // None of it is read by the scoring code — see services/stressFactors.ts.
  const [factorSel, setFactorSel] = useState<string[]>([]);
  const [otherText, setOtherText] = useState('');
  const [factorDeclined, setFactorDeclined] = useState(false);

  const isPart1 = phase === 'part1';
  const isPart2 = phase === 'part2';

  /** English arrays — scoring and the doctor-facing snapshot read only these,
   *  so the language on screen can never change a score or what a doctor sees. */
  const pssQuestionsEn: PssQuestion[] = part1Display(en);
  const lifestyleQuestionsEn: LifestyleQuestion[] = part2Display(en);
  const likertOptionsEn: SurveyOption[] = likertDisplay(en);

  /** Primary line — the language the patient picked (English by default). */
  const pssQuestions: PssQuestion[] = part1Display(t);
  const lifestyleQuestions: LifestyleQuestion[] = part2Display(t);
  const likertOptions: SurveyOption[] = likertDisplay(t);

  /**
   * Second line beneath — Filipino under English (the bilingual look the
   * survey has always shipped with), English under Filipino or Cebuano, so
   * whichever language is picked, the other one stays visible underneath.
   */
  const secondaryDict = lang === 'en' ? fil : en;
  const pssQuestionsSecondary: PssQuestion[] = part1Display(secondaryDict);
  const lifestyleQuestionsSecondary: LifestyleQuestion[] = part2Display(secondaryDict);
  const likertOptionsSecondary: SurveyOption[] = likertDisplay(secondaryDict);

  const currentQuestions = isPart1 ? pssQuestions : lifestyleQuestions;
  const currentQuestionsSecondary = isPart1 ? pssQuestionsSecondary : lifestyleQuestionsSecondary;
  /**
   * Clamp the index onto the list before touching it. A stale index — language
   * switched mid-run, a locale that dropped a question, or an older bundle that
   * entered Part 2 without resetting the counter (the reported "Cannot read
   * property 'options' of undefined" render crash) — must degrade to the
   * nearest real question instead of white-screening the survey and destroying
   * the patient's in-progress answers.
   */
  const questionIndex = Math.max(0, Math.min(currentIndex, currentQuestions.length - 1));
  const currentQuestion = currentQuestions[questionIndex];
  /** Secondary-language counterpart of the current question; absent entries are
   *  simply not rendered (never indexed into unguarded). */
  const currentQuestionSecondary = currentQuestionsSecondary[questionIndex];
  const selectedValue = answers[currentQuestion?.id];
  const canProceed = selectedValue !== undefined;

  /** Options rendered for the current question. */
  const currentOptions = isPart1
    ? likertOptions
    : ((currentQuestion as LifestyleQuestion)?.options ?? []).map((label, value) => ({ value, label }));
  /** Secondary labels come from the secondary dictionary's own options — Part 2
   *  used to borrow the PSS Likert labels here, showing the wrong translation
   *  under every lifestyle answer. */
  const currentOptionsSecondary = isPart1
    ? likertOptionsSecondary
    : ((currentQuestionSecondary as LifestyleQuestion)?.options ?? []).map((label, value) => ({ value, label }));

  const handleNext = () => {
    if (questionIndex < currentQuestions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else if (isPart1) {
      setPhase('interstitial');
    } else if (isPart2) {
      // Finished Part 2 — the survey now flows into the self-reported
      // stress-factor step (Part 3) before it completes.
      setPhase('part3');
      setCurrentIndex(0);
    }
  };

  /**
   * Part 3 Finish — the survey's completion point. The score math and the
   * snapshot items are exactly what Part 2 used to write here; Part 3 only
   * adds the self-reported `stressFactors` sibling key, which no formula,
   * band threshold or model ever reads (C2/C5 are context only).
   */
  const handleFinish = async () => {
    const state = await loadAssessmentState();
    state.survey = 'completed';
    // The face scan stays optional: heart rate unlocks right after the
    // survey so the user can continue without facial analysis.
    if (state.faceScan === 'locked') state.faceScan = 'unlocked';
    if (state.heartRate === 'locked') state.heartRate = 'unlocked';

    // Score 0-100 (higher = more stress): PSS-10 with reverse-keyed items
    // (4,5,7,8) on a 0-40 scale + Part 2 on a 0-24 scale → max 64.
    // Computed from the English arrays regardless of what is on screen.
    const pssSum = pssQuestionsEn.reduce((sum, q) => {
      const raw = answers[q.id] ?? 0;
      return sum + (PSS_REVERSE_IDS.has(q.id) ? 4 - raw : raw);
    }, 0);
    const part2Sum = lifestyleQuestionsEn.reduce((sum, q) => sum + (answers[q.id] ?? 0), 0);
    const maxPossible = pssQuestionsEn.length * 4 + lifestyleQuestionsEn.length * 3;
    const scaledScore = Math.round(((pssSum + part2Sum) / maxPossible) * 100);

    state.surveyScore = scaledScore;

    // Carry every answered item with the run so the final save stores the
    // same {toolId, toolTitle, items} snapshot the standalone tools write.
    // All 18 items travel: the 10 PSS-10 items + the 8 physiological
    // indicators the doctor reviewed — nothing answered is dropped.
    const snapshotItems = [
      ...pssQuestionsEn.map((question) => {
        const value = answers[question.id] ?? 0;
        const option = likertOptionsEn.find((candidate) => candidate.value === value);
        return {
          id: question.id,
          text: question.text,
          reverse: PSS_REVERSE_IDS.has(question.id),
          value,
          label: option?.label ?? String(value),
        };
      }),
      ...lifestyleQuestionsEn.map((question) => {
        const value = answers[question.id] ?? 0;
        // Direct index lookup — the previous findIndex dance evaluated
        // `undefined !== -1` and then indexed into `options` anyway, which
        // crashed on a locale that ships a question without options.
        return {
          id: question.id,
          text: question.text,
          reverse: false,
          value,
          label: question.options?.[value] ?? String(value),
        };
      }),
    ];

    // Self-reported factors ride along as a sibling key (null when the
    // patient selected nothing), so legacy readers simply skip the section.
    const stressFactors = buildStressFactors(factorSel, otherText, factorDeclined);
    state.surveyAnswersSnapshot = {
      ...(tool?.id ? { toolId: tool.id } : {}),
      toolTitle: tool?.title ?? 'PSS-10 Stress Assessment',
      items: snapshotItems,
      ...(stressFactors ? { stressFactors } : {}),
    };

    await saveAssessmentState(state);
    onBack();
  };

  /** Part 3 Back → the last Part 2 question, every answer preserved. */
  const handleFactorsBack = () => {
    setPhase('part2');
    setCurrentIndex(lifestyleQuestions.length - 1);
  };

  /** Multi-select toggle; "Prefer not to say" is mutually exclusive. */
  const toggleFactor = (id: string) => {
    if (id === DECLINE_FACTOR_ID) {
      setFactorDeclined(true);
      setFactorSel([]);
      return;
    }
    setFactorDeclined(false);
    setFactorSel((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  /**
   * Last question of Part 1. The interstitial's Back and the first Part 2
   * question's Back both land here, so Back walks one continuous stack through
   * the whole survey instead of leaving it.
   */
  const goToPart1End = () => {
    setPhase('part1');
    setCurrentIndex(pssQuestions.length - 1);
  };

  /**
   * Header Back — previous question, crossing parts when needed (Part 2 q1 →
   * last Part 1 question). On the very first question there is nothing before
   * it, so Back leaves the survey exactly like the Exit button does. Answers
   * already given stay in `answers`, so the user can review or change them and
   * continue forward again. Exit is the button that always returns to the hub.
   */
  const handleBack = () => {
    if (questionIndex > 0) {
      setCurrentIndex(questionIndex - 1);
    } else if (isPart2) {
      goToPart1End();
    } else {
      onBack();
    }
  };

  const progressPercent = ((questionIndex + 1) / currentQuestions.length) * 100;

  if (phase === 'interstitial') {
    const { title, sub, start, gridSleep, gridBreathing, gridMood, gridEyes, gridStressors, gridSymptoms, gridDevice, gridEnergy } = t.survey.interstitial;
    return (
      <SafeAreaView style={styles.interstitialRoot}>
        <View style={styles.interstitialContent}>
          <View style={styles.interstitialIconBox}>
            <MaterialCommunityIcons name="chart-bell-curve" size={60} color={Colors.white} />
          </View>
          <Text style={styles.interstitialTitle}>{title}</Text>
          <Text style={styles.interstitialSub}>
            {sub}
          </Text>

          <View style={styles.interstitialGrid}>
            {[
              { label: gridSleep, icon: 'sleep' }, { label: gridBreathing, icon: 'head-outline' },
              { label: gridMood, icon: 'emoticon-outline' }, { label: gridEyes, icon: 'eye-outline' },
              { label: gridStressors, icon: 'file-document-outline' }, { label: gridSymptoms, icon: 'magnify' },
              { label: gridDevice, icon: 'cellphone' }, { label: gridEnergy, icon: 'lightning-bolt' }
            ].map((item, idx) => (
              <View key={idx} style={styles.interstitialGridItem}>
                <MaterialCommunityIcons name={item.icon as any} size={24} color={tone('#558E4C')} style={{ marginRight: 8 }} />
                <Text style={styles.interstitialGridText}>{item.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.interstitialFooter}>
          <TouchableOpacity style={styles.interstitialBackBtn} onPress={goToPart1End}>
            <Text style={styles.interstitialBackText}>{t.common.back}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.interstitialStartBtn} onPress={() => { setPhase('part2'); setCurrentIndex(0); }}>
            <Text style={styles.interstitialStartText}>{start}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  /**
   * Part 3 — the self-reported stress-factor multi-select (C2). Its own
   * branch, like the interstitial, because it is one screen rather than a
   * question in the single-answer flow. Nothing rendered here is read by the
   * scoring code: selections travel only inside survey_answers.stressFactors.
   */
  if (phase === 'part3') {
    const factors = t.survey.factors;
    const factorsSecondary = secondaryDict.survey.factors;
    const factorTheme = {
      color: '#558E4C',
      bg: '#E8F5E9',
      selectedBg: '#F1F8E9',
      selectedBorder: '#558E4C',
    };
    const canFinish = factorSel.length > 0 || factorDeclined;
    const factorRows: { id: string; label: string; secondary: string }[] = [
      ...STRESS_FACTOR_IDS.map((id) => ({
        id,
        label: factors.options[id],
        secondary: factorsSecondary.options[id],
      })),
      { id: OTHER_FACTOR_ID, label: factors.other, secondary: factorsSecondary.other },
      { id: DECLINE_FACTOR_ID, label: factors.preferNotToSay, secondary: factorsSecondary.preferNotToSay },
    ];
    const isSelected = (id: string): boolean =>
      id === DECLINE_FACTOR_ID ? factorDeclined : factorSel.includes(id);

    return (
      <SafeAreaView style={styles.root}>
        {/* Header — same shape as the question screens. Back lands on the
            last Part 2 question with every answer still in `answers`. */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.headerBtn} onPress={handleFactorsBack}>
            <Ionicons name="chevron-back" size={24} color={factorTheme.color} />
            <Text style={[styles.headerBtnText, { color: factorTheme.color }]}>{t.common.back}</Text>
          </TouchableOpacity>

          <View style={[styles.headerPill, { backgroundColor: factorTheme.bg }]}>
            <Text style={[styles.headerPillText, { color: factorTheme.color }]}>
              {t.survey.partLabel} 3 • 1/1
            </Text>
          </View>

          <TouchableOpacity style={styles.headerBtn} onPress={onBack}>
            <Text style={styles.headerExitText}>{t.common.exit}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: '100%', backgroundColor: factorTheme.color }]} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={[styles.questionPill, { backgroundColor: factorTheme.bg }]}>
            <Text style={[styles.questionPillText, { color: factorTheme.color }]}>{factors.pill}</Text>
          </View>

          {/* Question — primary language with the other one beneath, exactly
              like Parts 1 and 2, and worded as self-report, never detection. */}
          <Text style={styles.questionText}>{factors.question}</Text>
          <Text style={styles.questionTextSecondary}>{factorsSecondary.question}</Text>
          <Text style={styles.questionSubText}>{factors.note}</Text>
          <Text style={styles.questionSubTextSecondary}>{factorsSecondary.note}</Text>

          <View style={styles.optionsContainer}>
            {factorRows.map((row, index) => {
              const selected = isSelected(row.id);
              return (
                <TouchableOpacity
                  key={row.id}
                  style={[
                    styles.optionCard,
                    selected && { backgroundColor: factorTheme.selectedBg, borderColor: factorTheme.selectedBorder },
                  ]}
                  activeOpacity={0.7}
                  onPress={() => toggleFactor(row.id)}
                >
                  <View style={[styles.optionIcon, selected && { backgroundColor: factorTheme.selectedBorder }]}>
                    {selected ? (
                      <Text style={styles.optionIconCheck}>✓</Text>
                    ) : (
                      <Text style={styles.optionIconText}>{index}</Text>
                    )}
                  </View>
                  <View style={styles.optionLabelStack}>
                    <Text style={[styles.optionLabel, selected && { color: factorTheme.color }]}>
                      {row.label}
                    </Text>
                    <Text style={styles.optionLabelSecondary}>{row.secondary}</Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Optional free text behind "Other" — capped at 120 chars. */}
          {factorSel.includes(OTHER_FACTOR_ID) && (
            <TextInput
              style={styles.otherInput}
              value={otherText}
              onChangeText={setOtherText}
              placeholder={factors.otherPlaceholder}
              placeholderTextColor={Colors.textHint}
              maxLength={MAX_OTHER_TEXT_LENGTH}
              autoCapitalize="sentences"
              returnKeyType="done"
            />
          )}
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.nextBtn, canFinish && { backgroundColor: factorTheme.color }]}
            disabled={!canFinish}
            onPress={handleFinish}
          >
            <Text style={[styles.nextBtnText, canFinish && styles.nextBtnTextActive]}>
              {t.survey.footer.completeSurvey}
            </Text>
            {canFinish && <Ionicons name="chevron-forward" size={20} color={Colors.white} />}
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Common UI for Part 1 & 2
  const themeColor = isPart2 ? '#558E4C' : '#6B79F2';
  const themeBg = isPart2 ? '#E8F5E9' : '#EEF0FD';
  const selectedThemeBg = isPart2 ? '#F1F8E9' : '#FFF8E6';
  const selectedThemeBorder = isPart2 ? '#558E4C' : '#E6C252';
  const selectedThemeIconColor = isPart2 ? '#558E4C' : '#B8860B';

  return (
    <SafeAreaView style={styles.root}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerBtn} onPress={handleBack}>
          <Ionicons name="chevron-back" size={24} color={themeColor} />
          <Text style={[styles.headerBtnText, { color: themeColor }]}>{t.common.back}</Text>
        </TouchableOpacity>

        <View style={[styles.headerPill, { backgroundColor: themeBg }]}>
          <Text style={[styles.headerPillText, { color: themeColor }]}>
            {t.survey.partLabel} {isPart1 ? 1 : 2} • {questionIndex + 1}/{currentQuestions.length}
          </Text>
        </View>

        <TouchableOpacity style={styles.headerBtn} onPress={onBack}>
          <Text style={styles.headerExitText}>{t.common.exit}</Text>
        </TouchableOpacity>
      </View>

      {/* Progress Bar */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progressPercent}%`, backgroundColor: themeColor }]} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Question Pill */}
        <View style={[styles.questionPill, { backgroundColor: themeBg }]}>
          <Text style={[styles.questionPillText, { color: themeColor }]}>{currentQuestion?.pill}</Text>
        </View>

        {/* Question Text — primary language, with the other one beneath */}
        <Text style={styles.questionText}>{currentQuestion?.text}</Text>
        {currentQuestionSecondary && (
          <Text style={styles.questionTextSecondary}>{currentQuestionSecondary.text}</Text>
        )}
        {isPart2 && (currentQuestion as LifestyleQuestion)?.sub && (
          <>
            <Text style={styles.questionSubText}>{(currentQuestion as LifestyleQuestion).sub}</Text>
            {currentQuestionSecondary && (currentQuestionSecondary as LifestyleQuestion)?.sub && (
              <Text style={styles.questionSubTextSecondary}>
                {(currentQuestionSecondary as LifestyleQuestion).sub}
              </Text>
            )}
          </>
        )}

        {/* Options */}
        <View style={styles.optionsContainer}>
          {currentOptions.map((opt) => {
            const isSelected = selectedValue === opt.value;
            const secondaryOpt = currentOptionsSecondary.find((o) => o.value === opt.value);
            return (
              <TouchableOpacity
                key={opt.value}
                style={[
                  styles.optionCard,
                  isSelected && { backgroundColor: selectedThemeBg, borderColor: selectedThemeBorder }
                ]}
                activeOpacity={0.7}
                onPress={() => setAnswers({ ...answers, [currentQuestion?.id]: opt.value })}
              >
                <View style={[styles.optionIcon, isSelected && { backgroundColor: selectedThemeBorder }]}>
                  {isSelected ? (
                    <Ionicons name="checkmark" size={16} color={isPart2 ? Colors.white : selectedThemeIconColor} />
                  ) : (
                    <Text style={styles.optionIconText}>{opt.value}</Text>
                  )}
                </View>
                <View style={styles.optionLabelStack}>
                  <Text style={[styles.optionLabel, isSelected && { color: selectedThemeIconColor }]}>
                    {opt.label}
                  </Text>
                  {secondaryOpt && (
                    <Text style={styles.optionLabelSecondary}>{secondaryOpt.label}</Text>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Footer */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.nextBtn, canProceed && { backgroundColor: themeColor }]}
          disabled={!canProceed}
          onPress={handleNext}
        >
          <Text style={[styles.nextBtnText, canProceed && styles.nextBtnTextActive]}>
            {questionIndex === currentQuestions.length - 1 ? (isPart1 ? t.survey.footer.continueToPart2 : t.survey.footer.continueToPart3) : t.common.nextQuestion}
          </Text>
          {canProceed && <Ionicons name="chevron-forward" size={20} color={Colors.white} />}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const makeStyles = () => StyleSheet.create({
  root: { flex: 1, backgroundColor: toneBg('#FCFBF8') },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: 12,
  },
  headerBtn: { flexDirection: 'row', alignItems: 'center' },
  headerBtnText: { fontSize: 16, fontWeight: '600' },
  headerExitText: { color: Colors.textSecondary, fontSize: 16, fontWeight: '600' },
  headerPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
  },
  headerPillText: { fontSize: 12, fontWeight: '700' },

  progressTrack: {
    height: 6,
    backgroundColor: toneBg('#E0E0E0'),
    marginHorizontal: Spacing.lg,
    borderRadius: 3,
    marginBottom: Spacing.xl,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },

  scrollContent: { paddingHorizontal: Spacing.lg },

  questionPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.full,
    marginBottom: 16,
  },
  questionPillText: { fontSize: 13, fontWeight: '700' },

  questionText: {
    color: Colors.textPrimary,
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 28,
    marginBottom: 4,
  },
  /** Second-language rendering shown beneath the question text. */
  questionTextSecondary: {
    color: Colors.textSecondary,
    fontSize: 13,
    marginBottom: 12,
  },
  questionSubText: {
    color: Colors.textSecondary,
    fontSize: 14,
    marginBottom: 4,
  },
  /** Second-language rendering shown beneath the sub-text. */
  questionSubTextSecondary: {
    color: Colors.textSecondary,
    fontSize: 12,
    marginBottom: 24,
  },

  optionsContainer: { gap: 12, marginTop: 16 },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    backgroundColor: toneBg(Colors.white),
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: toneBg('#E0E0E0'),
  },
  optionIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: toneBg('#F0F0F0'),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  optionIconText: {
    color: Colors.textHint,
    fontSize: 14,
    fontWeight: '700',
  },
  /** Part 3 selection marker — a plain glyph so tests can read it too. */
  optionIconCheck: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '800',
  },
  optionLabelStack: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    marginRight: 16,
  },
  optionLabel: {
    color: Colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  /** Second-language rendering shown beneath each option label. */
  optionLabelSecondary: {
    color: Colors.textSecondary,
    fontSize: 12,
    marginTop: 6,
    lineHeight: 16,
  },

  /** Part 3 — optional free text behind the "Other" choice (max 120 chars). */
  otherInput: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: toneBg('#D8E6D2'),
    backgroundColor: toneBg(Colors.white),
    borderRadius: Radius.md,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: Colors.textPrimary,
  },

  footer: {
    padding: Spacing.lg,
    backgroundColor: 'transparent',
  },
  nextBtn: {
    backgroundColor: toneBg('#F0F0F0'),
    flexDirection: 'row',
    height: 56,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtnText: {
    color: Colors.textHint,
    fontSize: 16,
    fontWeight: '700',
    marginRight: 8,
  },
  nextBtnTextActive: {
    color: Colors.white,
  },

  // Interstitial styles
  interstitialRoot: { flex: 1, backgroundColor: toneBg('#FCFBF8'), padding: Spacing.lg, justifyContent: 'center' },
  interstitialContent: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  interstitialIconBox: { width: 100, height: 100, borderRadius: 32, backgroundColor: toneBg('#6CAE5B'), alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  interstitialTitle: { fontSize: 24, fontWeight: '900', color: Colors.textPrimary, marginBottom: 12, textAlign: 'center' },
  interstitialSub: { fontSize: 15, color: Colors.textSecondary, textAlign: 'center', lineHeight: 22, paddingHorizontal: 16, marginBottom: 32 },
  interstitialGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12 },
  interstitialGridItem: { flexDirection: 'row', alignItems: 'center', width: '45%', padding: 12, borderWidth: 1, borderColor: toneBg('#C8E6C9'), borderRadius: Radius.full, justifyContent: 'center' },
  interstitialGridText: { color: tone('#2E502B'), fontSize: 13, fontWeight: '700' },
  interstitialFooter: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingBottom: 24 },
  interstitialBackBtn: { flex: 1, height: 56, backgroundColor: toneBg('#E8F5E9'), borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center' },
  interstitialBackText: { color: tone('#2E502B'), fontSize: 16, fontWeight: '700' },
  interstitialStartBtn: { flex: 1, height: 56, backgroundColor: toneBg('#6CAE5B'), borderRadius: Radius.full, alignItems: 'center', justifyContent: 'center' },
  interstitialStartText: { color: Colors.white, fontSize: 16, fontWeight: '700' },
});

let styles = makeStyles();
registerThemeStyles(() => { styles = makeStyles(); });
