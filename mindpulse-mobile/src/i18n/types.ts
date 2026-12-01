/**
 * Shape shared by every translation dictionary.
 *
 * Rules:
 *  - The `en` dictionary must stay byte-identical to the strings that used to
 *    be hardcoded in the screens, so English (the default) renders exactly
 *    what users saw before this feature existed.
 *  - Every locale is typed as `Translations`, so a missing key is a *compile*
 *    error — a screen can never render `undefined`.
 *  - Question display text is localized here, but the survey screen keeps its
 *    English module-level arrays for scoring and for the doctor-facing
 *    `survey_answers` snapshot: what the doctor reads never changes.
 */

export type Language = 'en' | 'fil' | 'ceb';

import type { SelfCareTipId } from '../services/selfCareTips';
import type { JournalId } from '../services/journal';
import type { ExerciseId } from '../services/guidedExercises';

export interface PssDisplayItem {
  id: number;
  pill: string;
  text: string;
}

export interface LifestyleDisplayItem {
  id: number;
  pill: string;
  text: string;
  sub?: string;
  /** Indexed by answer value 0–3. */
  options: readonly [string, string, string, string];
}

export interface LikertOption {
  value: number;
  label: string;
}

/**
 * Labels for the eight self-reported stress-factor categories (C2). A named
 * type alias — not an inline shape — so the ids can be looked up by string at
 * runtime (a category id from a stored session) without an index-signature
 * error. Keys are the persisted ids in src/services/stressFactors.ts.
 */
export type StressFactorOptionLabels = {
  academics: string;
  living_costs: string;
  school_work_expenses: string;
  workload: string;
  time_scheduling: string;
  sleep_health: string;
  commute: string;
  social_support: string;
};

/**
 * Labels for the optional hobbies/interests question (C4). Keys are the
 * persisted ids in src/services/stressReliefPreferences.ts — never
 * translated values — so a locale switch can never corrupt the saved order.
 */
export type StressReliefPreferenceLabels = {
  music: string;
  breathe: string;
  exercise: string;
  journal: string;
  pause: string;
};

export interface Translations {
  common: {
    back: string;
    exit: string;
    cancel: string;
    nextQuestion: string;
    saving: string;
    open: string;
    go: string;
  };

  survey: {
    /** Prepended ("…, how often …") to every PSS-10 item. */
    recall: string;
    partLabel: string;
    pss: {
      q1: PssDisplayItem;
      q2: PssDisplayItem;
      q3: PssDisplayItem;
      q4: PssDisplayItem;
      q5: PssDisplayItem;
      q6: PssDisplayItem;
      q7: PssDisplayItem;
      q8: PssDisplayItem;
      q9: PssDisplayItem;
      q10: PssDisplayItem;
    };
    likert: readonly [string, string, string, string, string];
    lifestyle: {
      q101: LifestyleDisplayItem;
      q102: LifestyleDisplayItem;
      q103: LifestyleDisplayItem;
      q104: LifestyleDisplayItem;
      q105: LifestyleDisplayItem;
      q106: LifestyleDisplayItem;
      q107: LifestyleDisplayItem;
      q108: LifestyleDisplayItem;
    };
    interstitial: {
      title: string;
      sub: string;
      start: string;
      gridSleep: string;
      gridBreathing: string;
      gridMood: string;
      gridEyes: string;
      gridStressors: string;
      gridSymptoms: string;
      gridDevice: string;
      gridEnergy: string;
    };
    /**
     * Part 3 — the self-reported stress-factor multi-select (C2). The patient
     * picks from research-informed categories; nothing here feeds the score.
     */
    factors: {
      pill: string;
      question: string;
      /** Reassurance line: self-report only, never part of the calculation. */
      note: string;
      other: string;
      otherPlaceholder: string;
      preferNotToSay: string;
      options: StressFactorOptionLabels;
    };
    footer: {
      continueToPart2: string;
      /** Part 2's last question now leads into Part 3 instead of finishing. */
      continueToPart3: string;
      completeSurvey: string;
    };
  };

  hub: {
    title: string;
    subtitleReady: string;
    subtitleDone: string;
    bannerTitle: string;
    bannerSub: string;
    sectionTitle: string;
    completedToday: string;
    /** Appended after "{n}/4 " — e.g. "Completed". */
    completedSuffix: string;
    sectionNote: string;
    /**
     * Supplementary admin-published questionnaires (A-4) listed under the daily
     * steps. The Multi-Modal tool is excluded — it IS the daily survey step.
     */
    extraTools: {
      title: string;
      note: string;
      /** Duration unit shown after "{n}" on each card. */
      minutes: string;
    };
    steps: {
      survey: { title: string; subtitle: string };
      faceScan: { title: string; subtitle: string };
      heartRate: { title: string; subtitle: string };
      reaction: { title: string; subtitle: string };
    };
    required: string;
    skippable: string;
    skipped: string;
    lockedHintFace: string;
    lockedHintHeart: string;
    lockedHintReaction: string;
    lockedHintDefault: string;
    tipLabel: string;
    noteLabel: string;
    tipBody: string;
    noteBody: string;
    viewResults: string;
    viewTodayResults: string;
    alerts: {
      dayCompleteTitle: string;
      dayCompleteBody: string;
      notAvailable: string;
      completedTitle: string;
      retakePrompt: string;
      retake: string;
    };
  };

  faceScan: {
    pageTitle: string;
    pageSubtitle: string;
    cameraHint: string;
    startBtn: string;
    skipBtn: string;
    checklistTitle: string;
    checklistStep: string;
    infoBefore: string;
    infoBold: string;
    infoAfter: string;
    sectionLabel: string;
    checklist: {
      lighting: { title: string; desc: string };
      environment: { title: string; desc: string };
      camera: { title: string; desc: string };
      expression: { title: string; desc: string };
      accessories: { title: string; desc: string };
      background: { title: string; desc: string };
    };
    readyNext: string;
    privacyTitle: string;
    privacyStep: string;
    calloutTitle: string;
    calloutBefore: string;
    calloutBold1: string;
    calloutMid: string;
    calloutBold2: string;
    calloutAfter: string;
    privacyItems: {
      captured: { title: string; desc: string };
      notStored: { title: string; desc: string };
      feedsScore: { title: string; desc: string };
    };
    consentBefore: string;
    consentBold: string;
    consentAfter: string;
    understandContinue: string;
    /** Shown while the consent record is being written. */
    consentSaving: string;
    /** Fallback when the consent write throws a non-Error. */
    consentError: string;
    camera: {
      subtitle: string;
      permissionTitle: string;
      permissionText: string;
      permissionBtn: string;
      permissionHint: string;
      live: string;
      analyzing: string;
      readyTitle: string;
      readySub: string;
      preparingTitle: string;
      preparingSub: string;
      analyzingTitle: string;
      analyzingSub: string;
      shutter: string;
      shutterBusy: string;
      errorRead: string;
      errorFailed: string;
    };
    result: {
      subtitle: string;
      /** "Likely {expr} · {pct}%" — expression already localized by the caller. */
      likelyFmt: string;
      outputTitle: string;
      captured: string;
      detectedLabel: string;
      detectedHighlight: string;
      possibleLabel: string;
      confidenceLabel: string;
      aboutLabel: string;
      bullet1: string;
      bullet2: string;
      bullet3: string;
      confidenceTitle: string;
      rescan: string;
      next: string;
    };
  };

  heartRate: {
    title: string;
    row1: string;
    row2: string;
    row3: string;
    row4: string;
    /** "💡 Tip: " — emoji + label, trailing space included. */
    tipLabel: string;
    tipHighlight: string;
    tipTail: string;
    cta: string;
    entry: {
      title: string;
      subtitle: string;
      placeholder: string;
      refTitle: string;
      calc: string;
    };
    status: {
      low: { label: string; interpretation: string };
      normal: { label: string; interpretation: string };
      elevated: { label: string; interpretation: string };
      high: { label: string; interpretation: string };
    };
    timer: {
      preparingTitle: string;
      countingTitle: string;
      unit: string;
      preparingPhase: string;
      countingPhase: string;
      preparingTip: string;
      countingTip: string;
    };
    result: {
      summaryLead: string;
      /** "{beats} beats in 15 seconds" */
      beatsFmt: string;
      /** "{bpm} BPM (× 4)" */
      bpmFmt: string;
      redo: string;
      next: string;
    };
  };

  reaction: {
    howItWorks: string;
    infoBefore1: string;
    yellowWord: string;
    infoBetween: string;
    greenWord: string;
    infoAfter: string;
    tip: string;
    roundLabel: string;
    tapToBegin: string;
    waitTitle: string;
    waitSub: string;
    tapNow: string;
    reactFast: string;
    reactionTimes: string;
    averageLabel: string;
    /** Result-hero label above the big average number. */
    averageTitle: string;
    nextViewResults: string;
    bands: {
      fast: { label: string; sub: string };
      normal: { label: string; sub: string };
      slow: { label: string; sub: string };
    };
  };

  layout: {
    title: string;
    subtitle: string;
    chipSurvey: string;
    chipFaceScan: string;
    chipHeartRate: string;
    chipReaction: string;
  };

  results: {
    finalScore: string;
    outOf100: string;
    bandLow: string;
    bandModerate: string;
    bandHigh: string;
    legendLow: string;
    legendModerate: string;
    legendHigh: string;
    /**
     * Face expressions shown in results. The backend's FaceEmotion type only
     * emits happy/neutral/sad today; stressed/anxious/calm exist because the
     * camera screen's emoji map anticipates them — extended defensively.
     */
    faceExpressions: {
      happy: string;
      neutral: string;
      sad: string;
      stressed: string;
      anxious: string;
      calm: string;
    };
    fusionTitle: string;
    fusionSurvey: string;
    fusionFace: string;
    fusionHeartRate: string;
    fusionReaction: string;
    /**
     * Self-reported stress factors card (C5) — the patient's own selections,
     * worded so it can never be mistaken for a calculated/detected result.
     */
    stressFactors: {
      title: string;
      note: string;
      declined: string;
    };
    advisoryLowTitle: string;
    advisoryLowBody: string;
    advisoryElevatedTitle: string;
    advisoryElevatedBody: string;
    launcher: {
      low: { title: string; sub: string };
      moderate: { title: string; sub: string };
      high: { title: string; sub: string };
    };
    tools: {
      breathe: { label: string; meta: string; cta: string };
      music: { label: string; metaFmt: string; cta: string };
      exercise: { label: string; metaAvailableFmt: string; metaGuidedFmt: string; metaStepwise: string; cta: string };
      journal: {
        label: string;
        meta: string;
        metaPromptsFmt: string;
        cta: string;
        /** Meta under the journal card — was hardcoded in `journal.ts`. */
        templateMeta: Record<JournalId, string>;
      };
      pause: { label: string; /** `{n}` receives the pause length in minutes. */ metaFmt: string; cta: string };

      /** Controls shared by every tool sheet (Pause / Resume / Done / …). */
      player: {
        pause: string;
        resume: string;
        play: string;
        again: string;
        reset: string;
        done: string;
        wellDone: string;
        complete: string;
        /** `{n}` = minutes, e.g. "Start · 5 min". */
        startFmt: string;
        close: string;
        closeBreath: string;
        closeExercise: string;
        closeMusic: string;
        closeJournal: string;
        closePause: string;
      };

      /** Chrome of the sheet each launcher card opens. */
      views: {
        breathe: {
          headSub: string;
          phaseIn: { label: string; hint: string };
          phaseHold1: { label: string; hint: string };
          phaseOut: { label: string; hint: string };
          phaseHold2: { label: string; hint: string };
          doneCount: string;
          doneBody: string;
          statCycle: string;
          statLeft: string;
          statPerPhase: string;
          startBtn: string;
        };
        music: {
          headSub: string;
          preparing: string;
          tracksLabel: string;
          restartA11y: string;
          loopOnA11y: string;
          loopOffA11y: string;
        };
        exercise: {
          /** `{n}` = step number, `{m}` = total steps. */
          stepFmt: string;
          /** `{title}` = the localized exercise title, lowercased by the caller. */
          finishedFmt: string;
          statSteps: string;
          statTotal: string;
          statDone: string;
          nextStep: string;
        };
        journal: {
          saving: string;
          saved: string;
          saveBtn: string;
          error: string;
          privacy: string;
          recentLabel: string;
          tapCollapse: string;
          tapReadAll: string;
          collapseA11y: string;
          /** `{preview}` = the note's own text. */
          showAllFmt: string;
          hideA11y: string;
          /** Abbreviated month names for entry stamps, Jan → Dec. */
          months: string[];
        };
        pause: {
          /** `{n}` = minutes. */
          headSubFmt: string;
          kicker: { idle: string; leadin: string; running: string; paused: string };
          body: {
            idleFmt: string;
            leadinFmt: string;
            running: string;
            pausedFmt: string;
            done: string;
          };
          startNow: string;
          endEarly: string;
          hideControlsA11y: string;
          showControlsA11y: string;
          returnBlackA11y: string;
          /** `{time}` = mm:ss remaining. */
          runningA11yFmt: string;
        };
      };

      /**
       * Copy for the guided-exercise library — `services/guidedExercises.ts`
       * keeps only structure (id/icon/color/seconds), so an exercise can never
       * render in only one language. Step arrays must mirror the data file's
       * order and length (enforced by `i18n/toolCopy.test.ts`).
       */
      exercises: Record<
        ExerciseId,
        { title: string; subtitle: string; steps: { label: string; text: string }[] }
      >;

      /**
       * Copy for the journal prompts — `services/journal.ts` keeps only
       * structure (id/icon/color/field keys). Field keys must match the data
       * file (enforced by `i18n/toolCopy.test.ts`); the card meta line lives
       * at `tools.journal.templateMeta`.
       */
      journalTemplates: Record<
        JournalId,
        { title: string; subtitle: string; fields: Record<string, { label: string; placeholder: string }> }
      >;
    };
    clinics: {
      title: string;
      sub: string;
      empty: string;
      tapToView: string;
      openToBook: string;
    };
    hotlinesTitle: string;
    /**
     * Description lines under each hotline entry. The names themselves
     * (National Crisis Hotline, NCMH, …) are official organization names and
     * stay in English on every screen.
     */
    hotlineDescs: {
      /** AssessmentResultScreen list — "•" separators. */
      resultNational: string;
      resultInTouch: string;
      resultNcmh: string;
      resultCrisisText: string;
      /** FinalStressScoreScreen list — "·" separators, its own numbers. */
      finalNational: string;
      finalInTouch: string;
      finalNcmh: string;
      finalCrisisText: string;
    };
    unsaved: string;
    saveSaving: string;
    saveSavedToday: string;
    saveAction: string;
    getHelp: string;
    helpShown: string;
    dontSave: string;
    saveFirstTitle: string;
    saveFirstBody: string;
    saveAndBook: string;
    /** Save-first guard button when the detour is MindPlant, not booking. */
    saveAndContinue: string;
    leaveWithoutSaving: string;
    errorTitle: string;
    errorBody: string;
    /**
     * "A Gentle Reminder" — the supportive pop-up shown once, right after a
     * newly completed assessment lands in the High band. Warm and encouraging
     * by design: never a diagnosis, an emergency warning or a demand to book.
     * Copy is deliberately non-religious and carries no score or health data.
     */
    gentleReminder: {
      title: string;
      message: string;
      /** Small section heading inside the reminder card. */
      reminderLabel: string;
      /** Fallback body when the rotating list is unavailable. */
      reminderBody: string;
      /**
       * Eight rotating bodies for the "A little reminder" box. One index is
       * picked once per freshly completed High run (see
       * services/encouragementRotation) and stays stable for that result.
       */
      encouragements: string[];
      actions: {
        /** Routes into the existing Clinics/booking flow — never books. */
        consult: { label: string; sub: string };
        /** Opens the message-template picker (share/copy only, never sends). */
        trust: { label: string; sub: string };
        /** Opens the "More Ways to Find Support" section. */
        moreWays: { label: string; sub: string };
        /** Plain dismissal — back to the result screen. */
        later: string;
      };
      closeA11y: string;
      messageSheet: {
        title: string;
        /** Makes it explicit that the patient picks the recipient themselves. */
        intro: string;
        /** Shown above the five templates before one is chosen. */
        choosePrompt: string;
        /**
         * Five alternative openers. Each carries its own label and a short
         * description; none contains a score or any health information.
         */
        templates: { label: string; desc: string; text: string }[];
        share: string;
        copy: string;
        copied: string;
        shareError: string;
        /** Returns from the preview to the template list. */
        back: string;
        close: string;
      };
      /**
       * "More Ways to Find Support" — the four support features behind the
       * third action of the reminder (and re-openable from a High result).
       * Local/session-only: nothing in here is uploaded or auto-shared.
       */
      support: {
        title: string;
        intro: string;
        close: string;
        /** Back chevron label shared by every sub-view. */
        back: string;
        cards: {
          prep: { label: string; sub: string };
          directory: { label: string; sub: string };
          reflection: { label: string; sub: string };
          plant: { label: string; sub: string };
        };
        /** A. Prepare for a Consultation — local session notes only. */
        prep: {
          title: string;
          intro: string;
          prompts: string[];
          notesTitle: string;
          empty: string;
          /** Explicitly states the notes are neither saved nor uploaded. */
          privacy: string;
          copy: string;
          copied: string;
          share: string;
          shareError: string;
          clear: string;
          cleared: string;
          /** Hands back to the existing consultation/booking flow. */
          book: string;
        };
        /** B. Know Your Support Options — verified resources only. */
        directory: {
          title: string;
          intro: string;
          /** High result ≠ emergency: said plainly, near the top. */
          notEmergency: string;
          /** "Details checked on {date}" — date comes from the data file. */
          verifiedFmt: string;
          source: string;
          call: string;
          text: string;
          website: string;
          /** In-app action for the MindPulse doctors entry. */
          openApp: string;
          sections: {
            care: { label: string; sub: string };
            school: { label: string; sub: string };
            community: { label: string; sub: string };
            ph: { label: string; sub: string };
            emergency: { label: string; sub: string };
          };
          /** Per-resource descriptions, keyed to services/supportResources. */
          resources: {
            mindpulse: { desc: string };
            vsmmc: { desc: string };
            upCebu: { desc: string; eligibility: string };
            rhu: { desc: string };
            ncmh: { desc: string };
            intouch: { desc: string };
            hopeline: { desc: string };
            tawagPaglaum: { desc: string };
            wisupport: { desc: string };
            emergency911: { desc: string };
          };
        };
        /** C. What I Wish Someone Understood — private, temporary writing. */
        reflection: {
          title: string;
          intro: string;
          /** States plainly that the writing is temporary and never uploaded. */
          temporary: string;
          prompts: string[];
          empty: string;
          clear: string;
          cleared: string;
          copy: string;
          copied: string;
          share: string;
          shareError: string;
        };
      };
    };
  };

  /**
   * FinalStressScoreScreen (the standalone heart-rate + reaction flow).
   * Band labels, advisory titles, fusion-bar labels and "Save Result" reuse
   * their `results.*` equivalents — only this screen's own copy lives here.
   */
  finalScore: {
    /** Subtitle handed to StressAnalysisLayout on this screen. */
    subtitle: string;
    /** Score-ring legend rows ("High Stress (61-100)"). */
    guideHigh: string;
    guideModerate: string;
    guideLow: string;
    /** Per-band guidance body under the guidance-card title. */
    bandHighBody: string;
    bandModerateBody: string;
    bandLowBody: string;
    /** "{hr}/{rx} are the displayed fusion percentages (67 / 33). */
    fusionTitleFmt: string;
    bulletsHigh: {
      rest: string;
      breathe: string;
      counselor: string;
      telehealth: string;
    };
    bulletsLow: {
      sleep: string;
      hydrate: string;
      activities: string;
    };
    clinicTitle: string;
    clinicSub: string;
    /** Help button label — "Get Help" plus the arrow glyph, verbatim. */
    getHelp: string;
  };

  toolSurvey: {
    goBack: string;
    noQuestions: string;
    completeAssessment: string;
    completeAlertTitle: string;
    completeAlertBodyFmt: string;
    saveError: string;
    result: {
      resultTitle: string;
      scoreLabel: string;
      bandLow: string;
      bandModerate: string;
      bandHigh: string;
      interpretationLow: string;
      interpretationModerate: string;
      interpretationHigh: string;
      answersTitle: string;
      done: string;
    };
  };

  /**
   * Self-care suggestions: the tip bank rendered on the result screen, the
   * Home card and the self-care popup. `services/selfCareTips.ts` now carries
   * only structure (icon, action, tool id) — the wording exists exactly once
   * per locale, keyed by `SelfCareTipId`, so a tip can never render in only
   * one language. Adding a tip or a locale without copy fails this type.
   */
  selfCare: {
    modal: {
      headlineLow: string;
      headlineModerate: string;
      headlineHigh: string;
      subLow: string;
      subModerate: string;
      subHigh: string;
      bookSession: string;
      viewAnalysis: string;
      maybeLater: string;
      footer: string;
      /** Accessibility label on the popup's close buttons. */
      close: string;
    };
    dashboard: {
      careTitleHigh: string;
      careTitle: string;
      /** `{band}` receives the lowercased band label, e.g. "low stress". */
      careSubFmt: string;
      careMore: string;
      sessionsTitle: string;
      seeAll: string;
      seeLess: string;
      sessionsEmpty: string;
    };
    tips: Record<SelfCareTipId, { title: string; desc: string }>;
  };

  settings: {
    languageTitle: string;
    languageSub: string;
    optionEnglish: string;
    optionFilipino: string;
    optionCebuano: string;
    descEnglish: string;
    descFilipino: string;
    descCebuano: string;
    languageNote: string;
  };

  /**
   * Health Background wizard (HealthSetupScreen) — only the copy this feature
   * localizes. The rest of that screen still carries its original hardcoded
   * English (untouched to keep this change scoped to C4).
   *
   * `relax` is the optional multi-select hobbies/interests question (C4):
   * framed as a normal profile question — no stress wording — while the
   * selection ORDER it collects remains the preference order.
   */
  healthSetup: {
    relax: {
      title: string;
      /** Supporting line; frames the picks as personalization, not triage. */
      instruction: string;
      optional: string;
      /** One display label per persisted preference id. */
      options: StressReliefPreferenceLabels;
      /** One supporting description per persisted preference id. */
      descs: StressReliefPreferenceLabels;
    };
  };
}
