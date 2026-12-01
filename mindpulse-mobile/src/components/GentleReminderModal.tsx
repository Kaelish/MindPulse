/**
 * A Gentle Reminder — the supportive pop-up MindPulse opens once, right after
 * a newly completed assessment comes back High.
 *
 * Deliberately *not* an alarm: warm cream/brand tones instead of the red the
 * High band uses on the score card, no exclamation marks, no diagnosis and no
 * urgency language. It offers four ways forward and nothing is ever done on
 * the patient's behalf:
 *
 *  - "Explore doctor consultations" hands back to the caller, which routes
 *    through the existing Clinics/booking flow (no new booking logic here);
 *  - "Reach out to someone you trust" opens a second, smaller modal holding
 *    five message templates the patient picks from — list → preview →
 *    share/copy. The recipient and the send button are always theirs, nothing
 *    is sent automatically, and no template carries a score or health
 *    information;
 *  - "More ways to find support" dismisses the reminder and hands back to the
 *    caller, which opens the "More Ways to Find Support" section;
 *  - "Maybe later" closes it and leaves the result screen untouched.
 *
 * The "A little reminder" box shows ONE rotating line out of the eight in the
 * i18n dictionaries. The index is chosen once, by the result screen, the
 * moment the reminder decision is made (see services/encouragementRotation),
 * so it stays stable for this result and never reshuffles on a re-render.
 *
 * Both modals are mounted only while open, so dismissing really does remove
 * the overlay from the tree (react-tester friendly, and no lingering view on
 * small screens either).
 */
import React, { useState } from 'react';
import {
  Clipboard,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../theme/colors';
import { Radius } from '../theme/typography';
import { registerThemeStyles, tone, toneBg } from '../theme/theme';
import { useTranslation } from '../i18n/language';

interface Props {
  visible: boolean;
  /** Any dismissal: "Maybe later", backdrop tap or the Android back button. */
  onDismiss: () => void;
  /** Routes into the existing doctor consultation / booking entry point. */
  onExploreConsultations: () => void;
  /**
   * Opens "More Ways to Find Support". Called after this modal dismisses
   * itself, exactly like the consultation action, so the reminder is never
   * left sitting behind the section it opened.
   */
  onOpenSupport: () => void;
  /**
   * Which of the eight rotating encouragement lines this result shows.
   * Chosen once per freshly completed High run by AssessmentResultScreen.
   */
  encouragementIndex: number;
}

export const GentleReminderModal: React.FC<Props> = ({
  visible,
  onDismiss,
  onExploreConsultations,
  onOpenSupport,
  encouragementIndex,
}) => {
  const { t } = useTranslation();
  const copy = t.results.gentleReminder;
  const templates = copy.messageSheet.templates;

  // The suggested-message sheet lives inside the same component but in its own
  // Modal: opening it dismisses the reminder, and closing it lands straight on
  // the assessment result — the reminder is never re-opened behind it.
  const [messageOpen, setMessageOpen] = useState(false);
  // Explicit choice: null = the template list, otherwise the chosen template's
  // preview. Share/Copy only ever act on an explicit selection.
  const [selectedTemplate, setSelectedTemplate] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [shareFailed, setShareFailed] = useState(false);

  const chosen = selectedTemplate != null ? templates[selectedTemplate] : null;

  // The rotating body; `reminderBody` stays as the dictionary fallback if the
  // index ever points outside the list (older dictionary, newer component).
  const reminderBody = copy.encouragements[encouragementIndex] ?? copy.reminderBody;

  const resetSheet = () => {
    setSelectedTemplate(null);
    setCopied(false);
    setShareFailed(false);
  };

  const openMessageSheet = () => {
    onDismiss();
    resetSheet();
    setMessageOpen(true);
  };

  const closeMessageSheet = () => {
    setMessageOpen(false);
    resetSheet();
  };

  const chooseTemplate = (index: number) => {
    setSelectedTemplate(index);
    setCopied(false);
    setShareFailed(false);
  };

  /** Native share sheet only — the patient picks the recipient and sends. */
  const shareMessage = async () => {
    if (!chosen) return;
    setShareFailed(false);
    try {
      await Share.share({ message: chosen.text });
    } catch {
      // Cancelled or unavailable: stay on the sheet and offer Copy instead.
      setShareFailed(true);
    }
  };

  /** Clipboard fallback, so the message is reachable without a share target. */
  const copyMessage = () => {
    if (!chosen) return;
    setShareFailed(false);
    try {
      Clipboard.setString(chosen.text);
      setCopied(true);
    } catch {
      setShareFailed(true);
    }
  };

  const exploreConsultations = () => {
    onDismiss();
    onExploreConsultations();
  };

  const openSupport = () => {
    onDismiss();
    onOpenSupport();
  };

  return (
    <>
      {visible && (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={onDismiss}
          statusBarTranslucent
        >
          <View style={styles.backdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={onDismiss}
              accessibilityLabel={copy.closeA11y}
            />
            <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
              <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                bounces={false}
              >
                <View style={styles.dialog} accessibilityViewIsModal>
                  <View style={styles.head}>
                    <View style={styles.headIcon}>
                      <Ionicons name="heart" size={20} color={tone('#C4907A')} />
                    </View>
                    <Text style={styles.title}>{copy.title}</Text>
                  </View>

                  <Text style={styles.message}>{copy.message}</Text>

                  <View style={styles.reminderBox}>
                    <View style={styles.reminderLabelRow}>
                      <Ionicons name="sparkles-outline" size={13} color={tone('#C4907A')} />
                      <Text style={styles.reminderLabel}>{copy.reminderLabel}</Text>
                    </View>
                    <Text style={styles.reminderBody}>{reminderBody}</Text>
                  </View>

                  {/* Action 1 — the existing consultation/booking entry point. */}
                  <TouchableOpacity
                    style={styles.primaryBtn}
                    onPress={exploreConsultations}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                  >
                    <View style={styles.primaryIcon}>
                      <Ionicons name="calendar-outline" size={18} color={Colors.white} />
                    </View>
                    <View style={styles.actionTextWrap}>
                      <Text style={styles.primaryLabel}>{copy.actions.consult.label}</Text>
                      <Text style={styles.primarySub}>{copy.actions.consult.sub}</Text>
                    </View>
                    <Ionicons name="arrow-forward" size={16} color={Colors.white} />
                  </TouchableOpacity>

                  {/* Action 2 — five message templates, shared or copied by
                      hand. Nothing is ever sent from here. */}
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={openMessageSheet}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                  >
                    <View style={styles.secondaryIcon}>
                      <Ionicons name="chatbubble-ellipses-outline" size={18} color={tone('#C4907A')} />
                    </View>
                    <View style={styles.actionTextWrap}>
                      <Text style={styles.secondaryLabel}>{copy.actions.trust.label}</Text>
                      <Text style={styles.secondarySub}>{copy.actions.trust.sub}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={Colors.textHint} />
                  </TouchableOpacity>

                  {/* Action 3 — the "More Ways to Find Support" section, opened
                      by the caller once this modal has stepped aside. */}
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={openSupport}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                  >
                    <View style={styles.secondaryIcon}>
                      <Ionicons name="heart-outline" size={18} color={tone('#C4907A')} />
                    </View>
                    <View style={styles.actionTextWrap}>
                      <Text style={styles.secondaryLabel}>{copy.actions.moreWays.label}</Text>
                      <Text style={styles.secondarySub}>{copy.actions.moreWays.sub}</Text>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={Colors.textHint} />
                  </TouchableOpacity>

                  {/* Action 4 — plain dismissal, result screen stays as it was. */}
                  <TouchableOpacity
                    style={styles.laterBtn}
                    onPress={onDismiss}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                  >
                    <Text style={styles.laterText}>{copy.actions.later}</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </SafeAreaView>
          </View>
        </Modal>
      )}

      {messageOpen && (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={closeMessageSheet}
          statusBarTranslucent
        >
          <View style={styles.backdrop}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={closeMessageSheet}
              accessibilityLabel={copy.messageSheet.close}
            />
            <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
              <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                bounces={false}
              >
                <View style={styles.dialog} accessibilityViewIsModal>
                  <View style={styles.head}>
                    <View style={styles.headIcon}>
                      <Ionicons name="chatbubble-ellipses-outline" size={19} color={tone('#C4907A')} />
                    </View>
                    <Text style={styles.title}>{copy.messageSheet.title}</Text>
                  </View>

                  <Text style={styles.message}>{copy.messageSheet.intro}</Text>

                  {!chosen ? (
                    <>
                      {/* Step 1 — pick a template. Nothing is sent, nothing is
                          pre-addressed: the patient decides everything. */}
                      <Text style={styles.choosePrompt}>{copy.messageSheet.choosePrompt}</Text>
                      {templates.map((template, index) => (
                        <TouchableOpacity
                          key={template.label}
                          style={styles.templateRow}
                          onPress={() => chooseTemplate(index)}
                          activeOpacity={0.75}
                          accessibilityRole="button"
                        >
                          <View style={styles.templateIcon}>
                            <Ionicons name="chatbubble-outline" size={15} color={tone('#C4907A')} />
                          </View>
                          <View style={styles.actionTextWrap}>
                            <Text style={styles.templateLabel}>{template.label}</Text>
                            <Text style={styles.templateDesc}>{template.desc}</Text>
                          </View>
                          <Ionicons name="chevron-forward" size={16} color={Colors.textHint} />
                        </TouchableOpacity>
                      ))}

                      <TouchableOpacity
                        style={styles.laterBtn}
                        onPress={closeMessageSheet}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                      >
                        <Text style={styles.laterText}>{copy.messageSheet.close}</Text>
                      </TouchableOpacity>
                    </>
                  ) : (
                    <>
                      {/* Step 2 — preview the chosen text, then share or copy
                          it by hand. The send decision stays with the patient. */}
                      <View style={styles.messageCard}>
                        <Ionicons name="chatbubble-outline" size={16} color={tone('#C4907A')} />
                        <Text style={styles.messageText}>{chosen.text}</Text>
                      </View>

                      {copied && (
                        <View style={styles.statusRow}>
                          <Ionicons name="checkmark-circle" size={14} color={tone('#2E7D32')} />
                          <Text style={styles.statusText}>{copy.messageSheet.copied}</Text>
                        </View>
                      )}
                      {shareFailed && (
                        <View style={styles.statusRow}>
                          <Ionicons name="information-circle-outline" size={14} color={tone('#B26A00')} />
                          <Text style={[styles.statusText, styles.statusWarn]}>
                            {copy.messageSheet.shareError}
                          </Text>
                        </View>
                      )}

                      <TouchableOpacity
                        style={styles.primaryBtn}
                        onPress={shareMessage}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                      >
                        <View style={styles.primaryIcon}>
                          <Ionicons name="share-outline" size={17} color={Colors.white} />
                        </View>
                        <View style={styles.actionTextWrap}>
                          <Text style={styles.primaryLabel}>{copy.messageSheet.share}</Text>
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.secondaryBtn}
                        onPress={copyMessage}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                      >
                        <View style={styles.secondaryIcon}>
                          <Ionicons name="copy-outline" size={17} color={tone('#C4907A')} />
                        </View>
                        <View style={styles.actionTextWrap}>
                          <Text style={styles.secondaryLabel}>{copy.messageSheet.copy}</Text>
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.laterBtn}
                        onPress={() => setSelectedTemplate(null)}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                      >
                        <Text style={styles.laterText}>{copy.messageSheet.back}</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.laterBtn}
                        onPress={closeMessageSheet}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                      >
                        <Text style={styles.laterText}>{copy.messageSheet.close}</Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              </ScrollView>
            </SafeAreaView>
          </View>
        </Modal>
      )}
    </>
  );
};

const makeStyles = () => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    paddingHorizontal: 18,
  },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 20,
  },
  dialog: {
    backgroundColor: Colors.surface,
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 20,
    paddingBottom: 14,
  },

  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  headIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: toneBg('#FCEDE6'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontSize: 16.5,
    fontWeight: '900',
    lineHeight: 22,
    color: Colors.textPrimary,
  },
  message: {
    fontSize: 13,
    lineHeight: 19.5,
    color: Colors.textSecondary,
    marginBottom: 14,
  },

  reminderBox: {
    backgroundColor: toneBg('#FDF6F0'),
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: toneBg('#F2E3D8'),
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 16,
  },
  reminderLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 5,
  },
  reminderLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.4,
    color: tone('#B07B57'),
  },
  reminderBody: {
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textPrimary,
  },

  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.primary,
    borderRadius: Radius.full,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 10,
  },
  primaryIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionTextWrap: { flex: 1 },
  primaryLabel: {
    fontSize: 13.5,
    fontWeight: '800',
    color: Colors.white,
  },
  primarySub: {
    fontSize: 11,
    lineHeight: 15,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 2,
  },

  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surface,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 6,
  },
  secondaryIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: toneBg('#FCEDE6'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLabel: {
    fontSize: 13.5,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  secondarySub: {
    fontSize: 11,
    lineHeight: 15,
    color: Colors.textSecondary,
    marginTop: 2,
  },

  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  statusText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
    color: tone('#2E7D32'),
  },
  statusWarn: { color: tone('#B26A00') },

  messageCard: {
    backgroundColor: toneBg('#FDF6F0'),
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: toneBg('#F2E3D8'),
    padding: 14,
    marginBottom: 14,
    gap: 8,
  },
  messageText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: Colors.textPrimary,
    fontStyle: 'italic',
  },

  choosePrompt: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  templateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 8,
  },
  templateIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: toneBg('#FCEDE6'),
    alignItems: 'center',
    justifyContent: 'center',
  },
  templateLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  templateDesc: {
    fontSize: 11,
    lineHeight: 15,
    color: Colors.textSecondary,
    marginTop: 2,
  },

  laterBtn: {
    alignItems: 'center',
    paddingVertical: 11,
    borderRadius: Radius.full,
  },
  laterText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
});

let styles = makeStyles();
registerThemeStyles(() => { styles = makeStyles(); });
