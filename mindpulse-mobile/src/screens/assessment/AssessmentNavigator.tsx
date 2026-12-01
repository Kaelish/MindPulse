import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { StressAssessmentHubScreen } from './StressAssessmentHubScreen';
import { StressSurveyScreen } from '../survey/StressSurveyScreen';
import { ToolSurveyScreen } from './ToolSurveyScreen';
import { AssessmentTool } from '../../services/assessmentTools';

import { FaceScanNavigator } from '../facescan/FaceScanNavigator';
import { HeartRateNavigator } from '../heartrate/HeartRateNavigator';
import { ReactionGameScreen, ReactionResult } from '../reaction/ReactionGameScreen';
import { loadAssessmentState, saveAssessmentState } from './StressAssessmentHubScreen';
import { AssessmentResultScreen } from './AssessmentResultScreen';
import { registerThemeStyles } from '../../theme/theme';

export const AssessmentNavigator = ({
  onExit,
  onBookSession,
  onOpenPlantProgress,
}: {
  onExit?: () => void;
  onBookSession?: () => void;
  /** Hands through to App.tsx's existing MindPlant screen — no second one. */
  onOpenPlantProgress?: () => void;
}) => {
  const [screen, setScreen] = useState<'hub' | 'survey' | 'toolSurvey' | 'faceScan' | 'heartRate' | 'reaction' | 'results'>('hub');
  const [activeTool, setActiveTool] = useState<AssessmentTool | null>(null);
  /**
   * "A Gentle Reminder" gate: true only on the transition that *finishes* a
   * run (reaction → results). Every other way into the results screen — the
   * hub's "View Results", a saved result reopened later — sets it back to
   * false, so an older High score never re-opens the pop-up. Navigation
   * context instead of a stored flag: no schema change, no persistence, and
   * the flag dies with this navigator the moment the tab is left.
   */
  const [freshResult, setFreshResult] = useState(false);

  const handleFaceScanComplete = async (data: any) => {
    const state = await loadAssessmentState();
    state.faceScan = 'completed';
    if (state.heartRate === 'locked') state.heartRate = 'unlocked';
    // Keep the expression + confidence: the face scan contributes 20% of the score.
    const expression =
      data?.expression === 'happy' || data?.expression === 'sad' ? data.expression : 'neutral';
    state.faceScanData = {
      expression,
      confidence: typeof data?.score === 'number' ? data.score : 0,
    };
    await saveAssessmentState(state);
    setScreen('hub');
  };

  const handleFaceScanSkip = async () => {
    const state = await loadAssessmentState();
    if (state.faceScan !== 'completed') state.faceScan = 'skipped';
    if (state.heartRate === 'locked') state.heartRate = 'unlocked';
    await saveAssessmentState(state);
    setScreen('hub');
  };

  const handleHeartRateComplete = async (bpm: number) => {
    const state = await loadAssessmentState();
    state.heartRate = 'completed';
    state.heartRateBpm = bpm;
    if (state.reaction === 'locked') state.reaction = 'unlocked';
    await saveAssessmentState(state);
    setScreen('hub');
  };

  const handleReactionComplete = async (result: ReactionResult) => {
    const state = await loadAssessmentState();
    state.reaction = 'completed';
    state.reactionTimeMs = result.average;
    await saveAssessmentState(state);
    // The run just finished — this result screen may open A Gentle Reminder.
    setFreshResult(true);
    setScreen('results');
  };

  const renderScreen = () => {
    switch (screen) {
      case 'hub':
        return (
          <StressAssessmentHubScreen
            onNavigate={(nextScreen: string, tool?: AssessmentTool) => {
              if (nextScreen === 'StressSurvey') {
                // The Multi-Modal tool travels with the built-in survey so its
                // saved answers can carry the real tool id + admin-managed title.
                setActiveTool(tool ?? null);
                setScreen('survey');
              }
              if (nextScreen === 'FaceScan') setScreen('faceScan');
              if (nextScreen === 'HeartRate') setScreen('heartRate');
              if (nextScreen === 'ReactionGame') setScreen('reaction');
              if (nextScreen === 'Results') {
                // Reopening a result (already saved, or from an earlier point
                // in today's run) is not a newly completed assessment.
                setFreshResult(false);
                setScreen('results');
              }
              if (nextScreen === 'ToolSurvey' && tool) {
                setActiveTool(tool);
                setScreen('toolSurvey');
              }
            }}
          />
        );
      case 'survey':
        return (
          <StressSurveyScreen
            tool={activeTool ?? undefined}
            onBack={() => setScreen('hub')}
          />
        );
      case 'toolSurvey':
        return activeTool ? (
          <ToolSurveyScreen
            tool={activeTool}
            onBack={() => {
              setActiveTool(null);
              setScreen('hub');
            }}
            onComplete={() => {
              setActiveTool(null);
              setScreen('hub');
            }}
          />
        ) : null;
      case 'faceScan':
        return (
          <FaceScanNavigator
            onBack={() => setScreen('hub')}
            onFinishScan={handleFaceScanComplete}
            onSkip={handleFaceScanSkip}
          />
        );
      case 'heartRate':
        return (
          <HeartRateNavigator
            onExit={() => setScreen('hub')}
            onModuleComplete={handleHeartRateComplete}
          />
        );
      case 'reaction':
        return (
          <ReactionGameScreen
            onBack={() => setScreen('hub')}
            onComplete={handleReactionComplete}
          />
        );
      case 'results':
        return (
          <AssessmentResultScreen
            onBack={() => setScreen('hub')}
            onBookSession={onBookSession}
            onOpenPlantProgress={onOpenPlantProgress}
            isFreshResult={freshResult}
          />
        );
      default:
        return null;
    }
  };

  return <View style={styles.container}>{renderScreen()}</View>;
};

const makeStyles = () => StyleSheet.create({
  container: {
    flex: 1,
  },
});

let styles = makeStyles();
registerThemeStyles(() => { styles = makeStyles(); });
