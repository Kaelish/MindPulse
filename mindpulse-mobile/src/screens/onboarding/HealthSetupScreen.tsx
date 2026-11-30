import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../theme/colors';
import { Radius, Spacing, Typography } from '../../theme/typography';
import { Ionicons } from '@expo/vector-icons';
import { YEAR_LEVEL_OPTIONS } from '../../constants/academicOptions';
import { supabase } from '../../supabase/client';
import { useTranslation } from '../../i18n/language';
import {
  STRESS_RELIEF_PREFERENCE_IDS,
  StressReliefPreferenceId,
  sanitizeStressReliefPreferences,
  togglePreference,
} from '../../services/stressReliefPreferences';

interface HealthSetupScreenProps {
  userName?: string;
  onContinue: () => void;
  onBack?: () => void;
}

/* ─────────── Constants ─────────── */
const LIVING_OPTIONS = [
  'With family',
  'On-campus dormitory',
  'Off-campus — alone',
  'With roommates / friends',
];

const MENTAL_HEALTH_OPTIONS = [
  'Anxiety or panic attacks',
  'Depression',
  'ADHD or attention difficulties',
  'Bipolar disorder or mood swings',
  'PTSD or trauma history',
  'Sleep disorders (insomnia, etc.)',
  'OCD or intrusive thoughts',
  'Others',
];

const PHYSICAL_HEALTH_OPTIONS = [
  'Heart condition or arrhythmia',
  'Thyroid condition',
  'Chronic pain or illness',
  'Regular prescribed medication',
  'Respiratory conditions (asthma, etc.)',
  'Diabetes or blood sugar issues',
  'Others',
];

const LIFESTYLE_OPTIONS = [
  'Daily caffeine use (coffee, energy drinks)',
  'Heavy academic or work schedule',
  'Regular physical exercise (3+ times/week)',
  'Consistently poor sleep quality',
  'Currently experiencing a major life stressor',
  'Regular alcohol or substance use',
  'Others',
];

/* ─────────── Sub-components ─────────── */

const ProgressBar = ({ step }: { step: number }) => {
  const labels = ['Academic Info', 'Health Conditions', 'Review & Confirm'];
  return (
    <View style={styles.progressWrap}>
      <View style={styles.progressLabelRow}>
        <Text style={styles.progressStep}>Step {step} of 3</Text>
        <Text style={styles.progressLabel}>{labels[step - 1]}</Text>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${(step / 3) * 100}%` }]} />
      </View>
    </View>
  );
};

const InfoBanner = ({ text }: { text: string }) => (
  <View style={styles.infoBanner}>
    <View style={styles.infoIcon}>
      <Text style={styles.infoIconText}>!</Text>
    </View>
    <Text style={styles.infoBannerText}>{text}</Text>
  </View>
);

const RadioOption = ({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) => (
  <Pressable onPress={onPress} style={[styles.radioRow, selected && styles.radioRowActive]}>
    <View style={[styles.radioOuter, selected && styles.radioOuterActive]}>
      {selected && <View style={styles.radioInner} />}
    </View>
    <Text style={[styles.radioLabel, selected && styles.radioLabelActive]}>{label}</Text>
  </Pressable>
);

const CheckItem = ({ label, checked, onPress, color }: { label: string; checked: boolean; onPress: () => void, color?: string }) => (
  <Pressable onPress={onPress} style={styles.checkRow}>
    <View style={[styles.checkBox, checked && { backgroundColor: color || '#27AE60', borderColor: color || '#27AE60' }]}>
      {checked && <Text style={styles.checkMark}>✓</Text>}
    </View>
    <Text style={styles.checkLabel}>{label}</Text>
  </Pressable>
);

/* ─────────── Shared Category Card ─────────── */
const CategoryCard = ({ iconName, title, subtitle, options, checkedList, toggleFn, themeColor, bgColor }: any) => (
  <View style={[styles.categoryCard, { borderColor: themeColor }]}>
    <View style={[styles.categoryHeader, { backgroundColor: toneBg(bgColor) }]}>
      <View style={[styles.categoryIconWrap, { backgroundColor: themeColor }]}>
        <Ionicons name={iconName} size={18} color={Colors.white} />
      </View>
      <View>
        <Text style={[styles.categoryTitle, { color: Colors.textPrimary }]}>{title}</Text>
        <Text style={styles.categorySub}>{subtitle}</Text>
      </View>
    </View>
    <View style={styles.categoryBody}>
      {options.map((opt: string) => (
        <CheckItem
          key={opt}
          label={opt}
          checked={checkedList.includes(opt)}
          onPress={() => toggleFn(opt)}
          color={themeColor}
        />
      ))}
    </View>
  </View>
);

/* ─────────── Step 1 — Academic Info ─────────── */
const Step1 = ({ year, setYear, program, setProgram, living, setLiving, onContinue }: any) => {
  const isValid = year !== '' && living !== '';
  return (
    <ScrollView style={styles.stepScroll} contentContainerStyle={styles.stepContent} showsVerticalScrollIndicator={false}>
      <InfoBanner text="This information helps MindPulse contextualise your stress analysis results. All responses are stored locally and never shared externally. You may skip any item." />

      <Text style={styles.fieldLabel}>Year / Academic Level</Text>
      <View style={styles.chipGrid}>
        {YEAR_LEVEL_OPTIONS.map(opt => (
          <Pressable key={opt} onPress={() => setYear(opt)} style={[styles.chip, year === opt && styles.chipActive]}>
            <Text style={[styles.chipText, year === opt && styles.chipTextActive]}>{opt}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.fieldLabel}>Program / Course <Text style={styles.optional}>(optional)</Text></Text>
      <TextInput
        style={styles.textInput}
        placeholder="e.g. BS Computer Science, AB Psychology..."
        placeholderTextColor="#B0B8C8"
        value={program}
        onChangeText={setProgram}
      />

      <Text style={styles.fieldLabel}>Living Situation</Text>
      <View style={styles.radioGroup}>
        {LIVING_OPTIONS.map(opt => (
          <RadioOption key={opt} label={opt} selected={living === opt} onPress={() => setLiving(opt)} />
        ))}
      </View>

      {/* Year level and living situation are required; the program field is
          optional, so it never blocks Continue. */}
      <Pressable
        onPress={onContinue}
        disabled={!isValid}
        style={[styles.continueBtn, isValid && styles.continueBtnActive]}
      >
        <Text style={[styles.continueBtnText, isValid && styles.continueBtnTextActive]}>Continue  ›</Text>
      </Pressable>
    </ScrollView>
  );
};

/* ─────────── Step 2 — Health Conditions ─────────── */
const Step2 = ({ 
  mentalChecked, physicalChecked, lifestyleChecked, noneApply, 
  toggleMental, togglePhysical, toggleLifestyle, toggleNone, 
  reliefPrefs, toggleRelief, t,
  onBack, onContinue 
}: any) => {
  // C4: intentionally NOT part of isValid — the hobbies/interests question is
  // optional and must never block Continue or onboarding completion.
  const isValid = noneApply || mentalChecked.length > 0 || physicalChecked.length > 0 || lifestyleChecked.length > 0;
  return (
    <ScrollView style={styles.stepScroll} contentContainerStyle={styles.stepContent} showsVerticalScrollIndicator={false}>
      <View style={[styles.infoBanner, { backgroundColor: toneBg('#E9F5E9'), borderColor: toneBg('#A3D9A5') }]}>
        <View style={[styles.infoIcon, { backgroundColor: toneBg('#27AE60') }]}>
          <Text style={styles.infoIconText}>✓</Text>
        </View>
        <Text style={[styles.infoBannerText, { color: tone('#1B5E20') }]}>Check all that apply. This data is only used to add context to your analysis — it does not replace a medical diagnosis.</Text>
      </View>

      <CategoryCard 
        iconName="heart-half-outline" title="Mental Health Conditions" subtitle="Affects stress baselines"
        options={MENTAL_HEALTH_OPTIONS} checkedList={mentalChecked} toggleFn={toggleMental}
        themeColor="#9E85F9" bgColor="#F0EBFE"
      />

      <CategoryCard 
        iconName="medical-outline" title="Physical Health Conditions" subtitle="May affect biometric readings"
        options={PHYSICAL_HEALTH_OPTIONS} checkedList={physicalChecked} toggleFn={togglePhysical}
        themeColor="#4A90E2" bgColor="#E9F5FF"
      />

      <CategoryCard 
        iconName="leaf-outline" title="Lifestyle & Habits" subtitle="Daily patterns that affect stress"
        options={LIFESTYLE_OPTIONS} checkedList={lifestyleChecked} toggleFn={toggleLifestyle}
        themeColor="#27AE60" bgColor="#E6F8ED"
      />

      <Pressable onPress={toggleNone} style={[styles.noneBox, noneApply && styles.noneBoxActive]}>
        <View style={[styles.checkBox, noneApply && { backgroundColor: toneBg('#27AE60'), borderColor: toneBg('#27AE60') }]}>
          {noneApply && <Ionicons name="checkmark" size={12} color={Colors.white} />}
        </View>
        <Text style={[styles.checkLabel, noneApply && { fontWeight: '700' }]}>None of the above apply to me</Text>
      </Pressable>

      {/* The "None of the above" checkbox makes this section optional. At least one of the three
          condition categories (Mental Health, Physical Health, Lifestyle) must be selected, OR the user
          can simply check "None of the above" to skip the health conditions entirely. */}

      {/* C4 — optional profile question about hobbies/interests. The number
          badge shows the pick ORDER, which becomes the Bridge to Support card
          order. Tapping a picked activity deselects it; re-picking appends it
          to the end. Sits below the "None of the above" line so that
          checkbox still reads as belonging to the three condition cards
          above it. */}
      <View style={[styles.categoryCard, { borderColor: toneBg('#27AE60') }]}>
        <View style={[styles.categoryHeader, { backgroundColor: toneBg('#E6F8ED') }]}>
          <View style={[styles.categoryIconWrap, { backgroundColor: '#27AE60' }]}>
            <Ionicons name="sparkles-outline" size={18} color={Colors.white} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.categoryTitle, { color: Colors.textPrimary }]}>
              {t.healthSetup.relax.title}{' '}
              <Text style={styles.optional}>{t.healthSetup.relax.optional}</Text>
            </Text>
            <Text style={styles.categorySub}>{t.healthSetup.relax.instruction}</Text>
          </View>
        </View>
        <View style={styles.categoryBody}>
          {STRESS_RELIEF_PREFERENCE_IDS.map((id) => {
            const position = reliefPrefs.indexOf(id);
            const checked = position >= 0;
            return (
              <Pressable key={id} onPress={() => toggleRelief(id)} style={styles.checkRow}>
                <View style={[styles.checkBox, checked && { backgroundColor: '#27AE60', borderColor: '#27AE60' }]}>
                  {/* The pick order (1-based), shown in place of the tick. */}
                  {checked && <Text style={styles.checkMark}>{position + 1}</Text>}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.checkOptionLabel, checked && { fontWeight: '700' }]}>
                    {t.healthSetup.relax.options[id]}
                  </Text>
                  <Text style={styles.checkDesc}>{t.healthSetup.relax.descs[id]}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.navRow}>
        <Pressable onPress={onBack} style={styles.backBtn}><Text style={styles.backBtnText}>← Back</Text></Pressable>
        <Pressable onPress={onContinue} disabled={!isValid} style={[styles.continueBtn, styles.continueBtnActive, styles.continueBtnSmall, !isValid && { opacity: 0.5 }]}>
          <Text style={styles.continueBtnTextActive}>Continue  ›</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
};

/* ─────────── Step 3 — Review & Confirm ─────────── */
const Step3 = ({ userName, year, program, living, mentalChecked, physicalChecked, lifestyleChecked, noneApply, onEdit, onSave, loading }: any) => {
  const flaggedConditions = [...mentalChecked, ...physicalChecked, ...lifestyleChecked];
  const noConditions = noneApply || flaggedConditions.length === 0;

  return (
    <ScrollView style={styles.stepScroll} contentContainerStyle={styles.stepContent} showsVerticalScrollIndicator={false}>
      <View style={styles.successCircle}>
        <Ionicons name="checkmark" size={32} color={Colors.white} />
      </View>
      <Text style={styles.reviewHeading}>Looking good, {userName}!</Text>
      <Text style={styles.reviewSubheading}>Here's a summary of your health background profile.</Text>

      <View style={styles.summarySection}>
        <Text style={styles.summaryTitle}>ACADEMIC INFORMATION</Text>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryKey}>Year Level</Text>
          <Text style={styles.summaryValue}>{year || 'Not specified'}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryKey}>Program</Text>
          <Text style={styles.summaryValue}>{program || 'Not specified'}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryKey}>Living With</Text>
          <Text style={styles.summaryValue}>{living || 'Not specified'}</Text>
        </View>
      </View>

      <View style={styles.summarySection}>
        <Text style={styles.summaryTitle}>HEALTH CONDITIONS FLAGGED</Text>
        {noConditions ? (
          <View style={styles.summaryRow}>
            <Ionicons name="checkmark-circle" size={16} color={tone('#27AE60')} style={{marginRight: 6}} />
            <Text style={styles.summaryValue}>No conditions specified</Text>
          </View>
        ) : (
          flaggedConditions.map((c: string, idx: number) => (
            <View key={idx} style={styles.summaryRow}>
              <Ionicons name="ellipse" size={6} color={Colors.textSecondary} style={{marginRight: 8, marginTop: 6}} />
              <Text style={styles.summaryValue}>{c}</Text>
            </View>
          ))
        )}
      </View>
      
      <View style={styles.privacyNote}>
        <Text style={styles.privacyNoteText}>
          ⓘ Your health profile is saved to your private MindPulse account. It is used solely to provide more contextualised stress analysis — never shared or used for medical decisions.
        </Text>
      </View>

      <View style={styles.reviewNavRow}>
        <Pressable onPress={onEdit} style={styles.backBtn} disabled={loading}><Text style={styles.backBtnText}>← Edit</Text></Pressable>
        <Pressable onPress={onSave} style={[styles.continueBtn, styles.continueBtnActive, styles.continueBtnSmall, loading && { opacity: 0.7 }]} disabled={loading}>
          <Text style={styles.continueBtnTextActive}>{loading ? 'Saving...' : 'Save & Start Using MindPulse'}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
};

import { Alert } from 'react-native';
import { registerThemeStyles, tone, toneBg, toneBtn } from '../../theme/theme';

/* ─────────── Main Screen ─────────── */
export const HealthSetupScreen: React.FC<HealthSetupScreenProps> = ({ userName = 'friend', onContinue, onBack }) => {
  const { t } = useTranslation();
  const [step, setStep] = useState(1);
  const [year, setYear] = useState('');
  const [program, setProgram] = useState('');
  const [living, setLiving] = useState('');
  const [mentalChecked, setMentalChecked] = useState<string[]>([]);
  const [physicalChecked, setPhysicalChecked] = useState<string[]>([]);
  const [lifestyleChecked, setLifestyleChecked] = useState<string[]>([]);
  const [noneApply, setNoneApply] = useState(false);
  // C4 — ordered hobby/interest ids; [] = keep the default order.
  const [reliefPrefs, setReliefPrefs] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  /**
   * Pre-select every option that already exists in the profile so returning
   * users pick up exactly where they left off instead of starting from blank.
   */
  useEffect(() => {
    let active = true;
    const loadExisting = async () => {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;
        const { data } = await supabase
          .from('profiles')
          .select('year_level, program, living_situation, mental_conditions, physical_conditions, lifestyle_habits, none_apply, stress_relief_preferences')
          .eq('id', user.id)
          .maybeSingle();
        if (!active || !data) return;
        setYear(data.year_level ?? '');
        setProgram(data.program ?? '');
        setLiving(data.living_situation ?? '');
        setMentalChecked(Array.isArray(data.mental_conditions) ? data.mental_conditions : []);
        setPhysicalChecked(Array.isArray(data.physical_conditions) ? data.physical_conditions : []);
        setLifestyleChecked(Array.isArray(data.lifestyle_habits) ? data.lifestyle_habits : []);
        setNoneApply(Boolean(data.none_apply));
        // Returning patients pick up the same preference order they saved.
        setReliefPrefs(sanitizeStressReliefPreferences(data.stress_relief_preferences));
      } catch {
        // Leave every field at its default rather than inventing values.
      }
    };
    void loadExisting();
    return () => { active = false; };
  }, []);

  /**
   * Leaving without saving. The health form is only shown once per account,
   * so the skip is recorded too - otherwise the same screen would come back
   * on every sign-in. It can still be filled in later from Profile.
   */
  const handleExit = async () => {
    if (!onBack) return;
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { error } = await supabase
          .from('profiles')
          .upsert({ id: user.id, onboarding_complete: true }, { onConflict: 'id' });
        if (error) throw new Error(error.message);
      }
    } catch (err) {
      // Never trap the student on this screen: leave even if the flag failed.
      console.warn('Could not save onboarding flag', err);
    } finally {
      setLoading(false);
    }
    onBack();
  };

  /**
   * Header Back — one step back through the wizard (3 → 2 → 1). On Step 1
   * there is nothing before it, so Back leaves the setup exactly like the
   * hardware/exit path does. Step 3's "Edit" also returns to Step 2.
   */
  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    } else {
      handleExit();
    }
  };

  const toggle = (list: string[], setter: (v: string[]) => void, val: string) => {
    setNoneApply(false);
    setter(list.includes(val) ? list.filter(x => x !== val) : [...list, val]);
  };

  const toggleNone = () => {
    setNoneApply(prev => {
      if (!prev) {
        setMentalChecked([]);
        setPhysicalChecked([]);
        setLifestyleChecked([]);
      }
      return !prev;
    });
  };

  /**
   * C4 — selection order IS the preference order: each new pick is appended,
   * a second tap removes it, and re-picking a removed activity re-appends it
   * (so it moves to the end). Deliberately does not touch `noneApply` — that
   * flag belongs to the health conditions only.
   */
  const toggleRelief = (id: StressReliefPreferenceId) => {
    setReliefPrefs((prev) => togglePreference(prev, id));
  };

  const handleSaveToSupabase = async () => {
    setLoading(true);
    try {
      const { data: { user }, error: sessionError } = await supabase.auth.getUser();
      if (sessionError) throw sessionError;
      if (!user) {
        throw new Error('Your session has expired. Please sign in again.');
      }

      const { error } = await supabase.from('profiles').upsert({
        id: user.id,
        year_level: year || null,
        program: program || null,
        living_situation: living || null,
        mental_conditions: mentalChecked,
        physical_conditions: physicalChecked,
        lifestyle_habits: lifestyleChecked,
        none_apply: noneApply,
        // C4: sanitized ids only — duplicates, junk and unknown ids are
        // dropped before they ever reach the column. Written alongside the
        // other fields so one save keeps the whole profile consistent.
        stress_relief_preferences: sanitizeStressReliefPreferences(reliefPrefs),
        onboarding_complete: true,
      }, { onConflict: 'id' });

      if (error) {
        throw new Error(error.message);
      }
      onContinue();
    } catch (err: any) {
      Alert.alert(
        'Could not save your profile',
        err?.message || 'Please check your connection and try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <Pressable
            onPress={handleBack}
            disabled={loading}
            style={[styles.headerBack, loading && { opacity: 0.6 }]}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={18} color={Colors.textPrimary} />
            <Text style={styles.headerBackText}>Back</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Health Background</Text>
          <View style={styles.headerSpacer} />
        </View>
        <Text style={styles.headerSubtitle}>Welcome, {userName}! One last step.</Text>
        <ProgressBar step={step} />
      </View>

      {step === 1 && <Step1 year={year} setYear={setYear} program={program} setProgram={setProgram} living={living} setLiving={setLiving} onContinue={() => setStep(2)} />}
      {step === 2 && <Step2 mentalChecked={mentalChecked} physicalChecked={physicalChecked} lifestyleChecked={lifestyleChecked} noneApply={noneApply} toggleMental={(v: string) => toggle(mentalChecked, setMentalChecked, v)} togglePhysical={(v: string) => toggle(physicalChecked, setPhysicalChecked, v)} toggleLifestyle={(v: string) => toggle(lifestyleChecked, setLifestyleChecked, v)} toggleNone={toggleNone} reliefPrefs={reliefPrefs} toggleRelief={toggleRelief} t={t} onBack={() => setStep(1)} onContinue={() => setStep(3)} />}
      {step === 3 && <Step3 userName={userName} year={year} program={program} living={living} mentalChecked={mentalChecked} physicalChecked={physicalChecked} lifestyleChecked={lifestyleChecked} noneApply={noneApply} onEdit={() => setStep(2)} onSave={handleSaveToSupabase} loading={loading} />}
    </SafeAreaView>
  );
};

/* ─────────── Styles ─────────── */
const makeStyles = () => StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.pageBg },
  header: { paddingHorizontal: 24, paddingTop: 16, paddingBottom: 8, backgroundColor: Colors.pageBg },
  headerRow: { flexDirection: 'row', alignItems: 'center' },
  headerBack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: 74,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: toneBg('#F0F2F6'),
  },
  headerBackText: { color: Colors.textPrimary, fontSize: 14, fontWeight: '700' },
  headerSpacer: { width: 74 },
  headerTitle: { flex: 1, color: Colors.textPrimary, ...Typography.h2, textAlign: 'center' },
  headerSubtitle: { color: Colors.textSecondary, ...Typography.body2, textAlign: 'center', marginTop: 4, marginBottom: 16 },
  progressWrap: { marginTop: 4, marginBottom: 2 },
  progressLabelRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  progressStep: { color: Colors.textPrimary, fontSize: 12, fontWeight: '800' },
  progressLabel: { color: tone('#B0B8C8'), fontSize: 12, fontWeight: '600' },
  progressTrack: { height: 6, backgroundColor: toneBg('#E2E8F0'), borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: 6, backgroundColor: Colors.btnOrange, borderRadius: 3 },
  stepScroll: { flex: 1 },
  stepContent: { paddingHorizontal: 24, paddingTop: 20, paddingBottom: 40 },
  
  infoBanner: { flexDirection: 'row', backgroundColor: toneBg('#FFFBEB'), borderColor: toneBg('#FDE68A'), borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 24, gap: 10, alignItems: 'center' },
  infoIcon: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: toneBg('#D97706'), alignItems: 'center', justifyContent: 'center' },
  infoIconText: { color: tone('#D97706'), fontSize: 12, fontWeight: '800' },
  infoBannerText: { flex: 1, color: tone('#92400E'), fontSize: 12, lineHeight: 18 },

  fieldLabel: { color: Colors.textPrimary, ...Typography.h3, marginTop: 16, marginBottom: 12 },
  optional: { color: tone('#B0B8C8'), fontWeight: '400', fontSize: 14 },
  
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 8 },
  chip: { borderColor: toneBg('#E2E8F0'), borderWidth: 1, borderRadius: 24, paddingVertical: 10, paddingHorizontal: 16, backgroundColor: Colors.surface },
  chipActive: { backgroundColor: toneBtn(Colors.btnOrange), borderColor: Colors.btnOrange },
  chipText: { color: Colors.textPrimary, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: Colors.white },

  textInput: { backgroundColor: Colors.surface, borderColor: toneBg('#E2E8F0'), borderWidth: 1, borderRadius: 16, height: 52, paddingHorizontal: 16, fontSize: 14, color: Colors.textPrimary, marginBottom: 8 },
  
  radioGroup: { gap: 12 },
  radioRow: { flexDirection: 'row', alignItems: 'center', height: 56, borderColor: toneBg('#E2E8F0'), borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, backgroundColor: Colors.surface, gap: 12 },
  radioRowActive: { borderColor: Colors.btnOrange },
  radioOuter: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: toneBg('#D1D5DB'), alignItems: 'center', justifyContent: 'center' },
  radioOuterActive: { borderColor: Colors.btnOrange },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.btnOrange },
  radioLabel: { color: Colors.textPrimary, fontSize: 14, fontWeight: '500' },
  radioLabelActive: { color: Colors.textPrimary, fontWeight: '700' },

  continueBtn: { height: 56, borderRadius: 16, backgroundColor: toneBg('#E2E8F0'), alignItems: 'center', justifyContent: 'center', flexDirection: 'row', marginTop: 32 },
  continueBtnActive: { backgroundColor: toneBtn(Colors.btnOrange) },
  continueBtnSmall: { flex: 1, marginTop: 0 },
  continueBtnText: { color: tone('#94A3B8'), fontSize: 16, fontWeight: '800' },
  continueBtnTextActive: { color: Colors.white },

  navRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 32 },
  backBtn: { height: 56, paddingHorizontal: 24, borderRadius: 16, backgroundColor: toneBg('#F0F2F6'), alignItems: 'center', justifyContent: 'center' },
  backBtnText: { color: Colors.textPrimary, fontSize: 15, fontWeight: '700' },

  categoryCard: { backgroundColor: Colors.surface, borderRadius: 16, borderWidth: 2, marginBottom: 20, overflow: 'hidden' },
  categoryHeader: { flexDirection: 'row', alignItems: 'center', padding: 16, gap: 12 },
  categoryIconWrap: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.5)', alignItems: 'center', justifyContent: 'center' },
  cardIconText: { display: 'none' },
  categoryTitle: { fontSize: 15, fontWeight: '800' },
  categorySub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  categoryBody: { padding: 16, paddingTop: 4, gap: 16 },

  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  checkBox: { width: 20, height: 20, borderRadius: 6, borderWidth: 2, borderColor: toneBg('#D1D5DB'), backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center' },
  checkMark: { color: Colors.white, fontSize: 11, fontWeight: '800' },
  checkLabel: { flex: 1, color: Colors.textPrimary, fontSize: 13, lineHeight: 18 },
  /* Hobbies/interests rows (C4): label over a supporting description. */
  checkOptionLabel: { color: Colors.textPrimary, fontSize: 13, lineHeight: 18 },
  checkDesc: { color: Colors.textSecondary, fontSize: 11, lineHeight: 15, marginTop: 2 },

  noneBox: { flexDirection: 'row', alignItems: 'center', height: 56, borderColor: toneBg('#E2E8F0'), borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, backgroundColor: Colors.surface, gap: 12, marginBottom: 12 },
  noneBoxActive: { borderColor: toneBg('#27AE60'), backgroundColor: toneBg('#F0F8F0') },

  successCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: toneBg('#E6F8ED'), alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 20, marginTop: 10 },
  successCheck: { color: tone('#27AE60'), fontSize: 40, fontWeight: '800' },
  reviewHeading: { color: Colors.textPrimary, ...Typography.h1, textAlign: 'center', marginBottom: 8 },
  reviewSubheading: { color: Colors.textSecondary, ...Typography.body2, textAlign: 'center', marginBottom: 32 },

  summarySection: { backgroundColor: Colors.surface, borderRadius: 16, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: toneBg('#E2E8F0') },
  summaryTitle: { color: tone('#A0B4CC'), fontSize: 12, fontWeight: '800', letterSpacing: 0.5, marginBottom: 16 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10, gap: 12 },
  summaryKey: { color: Colors.textSecondary, fontSize: 14, flex: 1 },
  summaryValue: { color: Colors.textPrimary, fontSize: 14, fontWeight: '700', flex: 1.5, textAlign: 'right' },
  
  noneFlaggedWrap: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },

  privacyNote: { backgroundColor: toneBg('#F0E8FB'), borderRadius: 12, padding: 16, marginTop: 10, marginBottom: 32 },
  privacyNoteText: { color: tone('#7C4DCC'), fontSize: 12, lineHeight: 18, fontWeight: '500' },
  
  reviewNavRow: { flexDirection: 'row', gap: 12 },
});

let styles = makeStyles();
registerThemeStyles(() => { styles = makeStyles(); });