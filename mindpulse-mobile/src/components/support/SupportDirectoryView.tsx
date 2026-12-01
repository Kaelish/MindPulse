/**
 * "Know Your Support Options" — the verified resource directory.
 *
 * Every fact rendered here comes from `services/supportResources`: official
 * names, numbers and links published by the source itself, each with its
 * source URL and the date it was last checked. Nothing is invented — a
 * resource whose contacts could not be confirmed is shown as a general
 * category with no contact rows at all (see the RHU entry).
 *
 * The emergency group renders last, visually separated, with copy that says
 * a High MindPulse result is *not* an emergency — the list is there so the
 * patient knows where support exists, not to raise alarm. Dialing, texting
 * and browsing all require an explicit tap (Linking), and the MindPulse
 * entry simply hands back to the existing booking flow.
 */
import React from 'react';
import {
  Linking,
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
import {
  groupSupportResources,
  SupportContact,
  SupportResource,
} from '../../services/supportResources';

const SECTION_ICONS: Record<string, string> = {
  care: 'medkit-outline',
  school: 'school-outline',
  community: 'home-outline',
  ph: 'heart-outline',
  emergency: 'alert-circle-outline',
};

/** Digits (and a leading +) only, so `tel:`/`sms:` targets are dialable. */
const dialable = (value: string) => value.replace(/[^\d+]/g, '');

interface Props {
  /**
   * The MindPulse-doctors entry hands back to the existing Clinics/booking
   * flow instead of dialing anything (guard lives in the owning screen).
   */
  onOpenApp: () => void;
}

export const SupportDirectoryView: React.FC<Props> = ({ onOpenApp }) => {
  const { t } = useTranslation();
  const copy = t.results.gentleReminder.support.directory;
  const groups = groupSupportResources();

  // i18n copy is keyed by resource id; the data file is the fact sheet.
  const copyFor = (resource: SupportResource) =>
    (copy.resources as Record<string, { desc: string; eligibility?: string }>)[
      resource.id
    ] ?? { desc: '' };

  const openContact = (contact: SupportContact) => {
    // The app entry returns to the existing Clinics flow — no dialing here.
    if (contact.kind === 'app') {
      onOpenApp();
      return;
    }
    const target =
      contact.kind === 'website'
        ? contact.value
        : `${contact.kind === 'call' ? 'tel' : 'sms'}:${dialable(contact.value)}`;
    Linking.openURL(target).catch(() => {
      // A missing handler must never break the sheet — the number stays
      // visible on screen for the patient to dial by hand.
    });
  };

  const contactIcon = (kind: SupportContact['kind']) =>
    kind === 'call' ? 'call-outline'
      : kind === 'text' ? 'chatbubble-outline'
        : kind === 'website' ? 'globe-outline'
          : 'open-outline';

  const contactLabel = (kind: SupportContact['kind']) =>
    kind === 'call' ? copy.call
      : kind === 'text' ? copy.text
        : kind === 'website' ? copy.website
          : copy.openApp;

  return (
    <>
      <Text style={styles.intro}>{copy.intro}</Text>

      {/* Said before the list: a High result is not an emergency. */}
      <View style={styles.notEmergency}>
        <Ionicons name="information-circle-outline" size={14} color={tone('#55607A')} />
        <Text style={styles.notEmergencyText}>{copy.notEmergency}</Text>
      </View>

      {groups.map((group) => {
        const section = copy.sections[group.category];
        const isEmergency = group.category === 'emergency';
        const sectionColor = isEmergency ? tone('#C62828') : tone('#B07B57');
        return (
          <View key={group.category} style={styles.section}>
            <View style={styles.sectionHead}>
              <View
                style={[
                  styles.sectionIcon,
                  { backgroundColor: isEmergency ? toneBg('#FDECEA') : toneBg('#FDF6F0') },
                ]}
              >
                <Ionicons
                  name={(SECTION_ICONS[group.category] ?? 'ellipse-outline') as any}
                  size={14}
                  color={sectionColor}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectionLabel, isEmergency && { color: tone('#C62828') }]}>
                  {section.label}
                </Text>
                <Text style={styles.sectionSub}>{section.sub}</Text>
              </View>
            </View>

            {group.resources.map((resource) => {
              const resourceCopy = copyFor(resource);
              return (
                <View
                  key={resource.id}
                  style={[styles.resourceCard, isEmergency && styles.resourceCardEmergency]}
                >
                  <Text style={styles.resourceName}>{resource.name}</Text>
                  <Text style={styles.resourceDesc}>{resourceCopy.desc}</Text>
                  {resourceCopy.eligibility ? (
                    <Text style={styles.resourceNote}>{resourceCopy.eligibility}</Text>
                  ) : null}

                  {resource.contacts.map((contact) => {
                    const isApp = contact.kind === 'app';
                    return (
                      <TouchableOpacity
                        key={isApp ? 'app' : contact.value}
                        style={styles.contactRow}
                        onPress={() => openContact(contact)}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                      >
                        <View
                          style={[
                            styles.contactIcon,
                            { backgroundColor: isEmergency ? toneBg('#FDECEA') : toneBg('#FDF6F0') },
                          ]}
                        >
                          <Ionicons
                            name={contactIcon(contact.kind) as any}
                            size={13}
                            color={sectionColor}
                          />
                        </View>
                        {'value' in contact ? (
                          <>
                            <Text style={styles.contactKind}>{contactLabel(contact.kind)}</Text>
                            <Text style={styles.contactValue} numberOfLines={1}>
                              {contact.value}
                            </Text>
                          </>
                        ) : (
                          <Text style={styles.contactValue}>{copy.openApp}</Text>
                        )}
                      </TouchableOpacity>
                    );
                  })}

                  <View style={styles.sourceRow}>
                    <Text style={styles.sourceText}>
                      {copy.verifiedFmt.replace('{date}', resource.verifiedOn)}
                    </Text>
                    {resource.sourceUrl ? (
                      <TouchableOpacity
                        onPress={() => Linking.openURL(resource.sourceUrl!).catch(() => {})}
                        activeOpacity={0.7}
                        accessibilityRole="link"
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      >
                        <Text style={styles.sourceLink}>
                          {copy.source}: {resource.sourceUrl.replace(/^https?:\/\//, '')}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        );
      })}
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
    notEmergency: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 7,
      backgroundColor: toneBg('#F4F6FF'),
      borderRadius: Radius.md,
      paddingHorizontal: 10,
      paddingVertical: 9,
      marginBottom: 14,
    },
    notEmergencyText: {
      flex: 1,
      fontSize: 11.5,
      lineHeight: 16,
      color: '#55607A',
    },

    section: { marginBottom: 14 },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      marginBottom: 8,
    },
    sectionIcon: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sectionLabel: {
      fontSize: 13,
      fontWeight: '900',
      color: Colors.textPrimary,
    },
    sectionSub: {
      fontSize: 11,
      lineHeight: 15,
      color: Colors.textSecondary,
      marginTop: 1,
    },

    resourceCard: {
      backgroundColor: Colors.surface,
      borderRadius: Radius.lg,
      borderWidth: 1,
      borderColor: Colors.border,
      padding: 12,
      marginBottom: 8,
    },
    resourceCardEmergency: {
      borderColor: toneBg('#F2C4C0'),
      backgroundColor: toneBg('#FFF8F7'),
    },
    resourceName: {
      fontSize: 13,
      fontWeight: '800',
      color: Colors.textPrimary,
      marginBottom: 4,
    },
    resourceDesc: {
      fontSize: 12,
      lineHeight: 17,
      color: Colors.textSecondary,
      marginBottom: 8,
    },
    resourceNote: {
      fontSize: 11.5,
      fontStyle: 'italic',
      color: Colors.textHint,
      marginBottom: 8,
    },

    contactRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 5,
    },
    contactIcon: {
      width: 26,
      height: 26,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
    },
    contactKind: {
      fontSize: 11,
      fontWeight: '800',
      color: Colors.textHint,
      width: 54,
    },
    contactValue: {
      flex: 1,
      fontSize: 12.5,
      fontWeight: '700',
      color: Colors.textPrimary,
    },

    sourceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 8,
      paddingTop: 8,
      borderTopWidth: 1,
      borderTopColor: toneBg('#F1EFEA'),
    },
    sourceText: {
      fontSize: 10.5,
      color: Colors.textHint,
    },
    sourceLink: {
      fontSize: 10.5,
      fontWeight: '700',
      color: tone('#6B79F2'),
    },
  });

let styles = makeStyles();
registerThemeStyles(() => {
  styles = makeStyles();
});
