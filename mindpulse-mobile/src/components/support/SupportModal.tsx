/**
 * "More Ways to Find Support" — the four support options behind the Gentle
 * Reminder's third action (and re-openable from a High result screen).
 *
 * One Modal, four views: the hub plus Prepare for a Consultation, Know Your
 * Support Options and What I Wish Someone Understood. MindPlant is not a view
 * at all — its card hands straight back to the caller, which reuses the
 * existing MindPlant screen (no duplicate streak or tracker, no data reset).
 *
 * Privacy rules baked in here:
 *  - the consultation notes and the private reflection never leave this
 *    component: no Supabase call, no AsyncStorage, no assessment linkage,
 *    no AI interpretation — only an explicit copy/share the patient triggers;
 *  - the directory renders facts from `services/supportResources` (official
 *    sources, checked dates) and links out with Linking — nothing is dialed
 *    or messaged without a tap;
 *  - nothing auto-shares and nothing auto-navigates: every route out of this
 *    sheet is a press the patient makes.
 *
 * Mounted only while open (like GentleReminderModal), so dismissing really
 * removes the overlay instead of hiding it.
 */
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../theme/colors';
import { Radius } from '../../theme/typography';
import { registerThemeStyles, tone, toneBg } from '../../theme/theme';
import { useTranslation } from '../../i18n/language';
import { ConsultationPrepView } from './ConsultationPrepView';
import { SupportDirectoryView } from './SupportDirectoryView';
import { PrivateReflectionView } from './PrivateReflectionView';

interface Props {
  visible: boolean;
  /** Any dismissal: the close button, backdrop tap or the Android back button. */
  onClose: () => void;
  /**
   * "Prepare for a Consultation" → the existing Clinics/booking flow. The
   * save-first guard lives in the screen that owns the result; this component
   * only asks to go.
   */
  onBookConsultation: () => void;
  /** The MindPlant card → the existing MindPlant screen (guard in the screen). */
  onOpenPlantProgress: () => void;
}

type SupportView = 'hub' | 'prep' | 'directory' | 'reflection';

const HUB_CARDS = [
  { key: 'prep', icon: 'clipboard-outline' },
  { key: 'directory', icon: 'library-outline' },
  { key: 'reflection', icon: 'create-outline' },
  { key: 'plant', icon: 'leaf-outline' },
] as const;

export const SupportModal: React.FC<Props> = ({
  visible,
  onClose,
  onBookConsultation,
  onOpenPlantProgress,
}) => {
  const { t } = useTranslation();
  const copy = t.results.gentleReminder.support;
  const [view, setView] = useState<SupportView>('hub');

  // Reopening always starts at the hub, and a dismissed sheet leaves nothing
  // typed behind for the next visit.
  useEffect(() => {
    if (!visible) setView('hub');
  }, [visible]);

  const title =
    view === 'hub' ? copy.title
      : view === 'prep' ? copy.prep.title
        : view === 'directory' ? copy.directory.title
          : copy.reflection.title;

  return (
    <>
      {visible && (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={onClose}
          statusBarTranslucent
        >
          <View style={styles.backdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={onClose}
              accessibilityLabel={copy.close}
            />
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
              style={styles.kav}
            >
              <View style={styles.card} accessibilityViewIsModal>
                <View style={styles.head}>
                  {view !== 'hub' && (
                    <Pressable
                      onPress={() => setView('hub')}
                      style={styles.headBtn}
                      accessibilityRole="button"
                      accessibilityLabel={copy.back}
                    >
                      <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
                    </Pressable>
                  )}
                  <View style={styles.headIcon}>
                    <Ionicons name="heart" size={16} color="#FFFFFF" />
                  </View>
                  <Text style={styles.headTitle} numberOfLines={2}>
                    {title}
                  </Text>
                  <Pressable
                    onPress={onClose}
                    style={styles.headBtn}
                    accessibilityRole="button"
                    accessibilityLabel={copy.close}
                  >
                    <Ionicons name="close" size={18} color="#FFFFFF" />
                  </Pressable>
                </View>

                <ScrollView
                  style={styles.body}
                  contentContainerStyle={styles.bodyContent}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  {view === 'hub' && (
                    <>
                      <Text style={styles.intro}>{copy.intro}</Text>
                      {HUB_CARDS.map((card) => {
                        const cardCopy = copy.cards[card.key];
                        // Narrowing happens inside the closure so each card
                        // type-checks against its own target.
                        const go = () => {
                          if (card.key === 'plant') onOpenPlantProgress();
                          else setView(card.key);
                        };
                        return (
                          <TouchableOpacity
                            key={card.key}
                            style={styles.hubCard}
                            onPress={go}
                            activeOpacity={0.78}
                            accessibilityRole="button"
                          >
                            <View style={styles.hubIcon}>
                              <Ionicons name={card.icon} size={18} color={tone('#C4907A')} />
                            </View>
                            <View style={styles.hubText}>
                              <Text style={styles.hubLabel}>{cardCopy.label}</Text>
                              <Text style={styles.hubSub}>{cardCopy.sub}</Text>
                            </View>
                            <Ionicons
                              name="chevron-forward"
                              size={17}
                              color={Colors.textHint}
                            />
                          </TouchableOpacity>
                        );
                      })}
                    </>
                  )}

                  {view === 'prep' && (
                    <ConsultationPrepView onBookConsultation={onBookConsultation} />
                  )}
                  {view === 'directory' && (
                    <SupportDirectoryView onOpenApp={onBookConsultation} />
                  )}
                  {view === 'reflection' && <PrivateReflectionView />}
                </ScrollView>
              </View>
            </KeyboardAvoidingView>
          </View>
        </Modal>
      )}
    </>
  );
};

const makeStyles = () =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(15, 23, 42, 0.55)',
      paddingHorizontal: 12,
    },
    kav: {
      flex: 1,
      width: '100%',
      maxWidth: 460,
      alignSelf: 'center',
      justifyContent: 'center',
      paddingVertical: 16,
    },
    card: {
      backgroundColor: Colors.surface,
      borderRadius: 22,
      overflow: 'hidden',
      maxHeight: '100%',
      flexShrink: 1,
    },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: tone('#C4907A'),
      paddingHorizontal: 14,
      paddingVertical: 13,
    },
    headBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: 'rgba(255, 255, 255, 0.18)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    headIcon: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: 'rgba(255, 255, 255, 0.22)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    headTitle: {
      flex: 1,
      fontSize: 15,
      fontWeight: '900',
      lineHeight: 20,
      color: '#FFFFFF',
    },
    body: {
      paddingHorizontal: 14,
    },
    bodyContent: {
      paddingVertical: 14,
      paddingBottom: 18,
    },
    intro: {
      fontSize: 12.5,
      lineHeight: 18,
      color: Colors.textSecondary,
      marginBottom: 12,
    },

    hubCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: Colors.surface,
      borderRadius: Radius.lg,
      borderWidth: 1,
      borderColor: Colors.border,
      paddingHorizontal: 12,
      paddingVertical: 12,
      marginBottom: 10,
    },
    hubIcon: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: toneBg('#FCEDE6'),
      alignItems: 'center',
      justifyContent: 'center',
    },
    hubText: { flex: 1 },
    hubLabel: {
      fontSize: 13.5,
      fontWeight: '800',
      color: Colors.textPrimary,
    },
    hubSub: {
      fontSize: 11.5,
      lineHeight: 16,
      color: Colors.textSecondary,
      marginTop: 2,
    },
  });

let styles = makeStyles();
registerThemeStyles(() => {
  styles = makeStyles();
});
