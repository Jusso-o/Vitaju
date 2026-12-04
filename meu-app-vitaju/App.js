import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Speech from 'expo-speech';
import PoseCapture from './src/PoseCapture';
import ExerciseVideoGuide from './src/ExerciseVideoGuide';
import EntryScreen from './src/components/EntryScreen';
import { ApiRequestError } from './src/api/apiRequestError';
import {
  clearStoredAuthToken,
  getStoredAuthToken,
  storeAuthToken,
} from './src/storage/authTokenStorage';
import {
  getCurrentAccount,
  getUserPreferences,
  loginAccount,
  logoutAccount,
  registerAccount,
  updateUserPreferences,
} from './src/api/authService';
import { getExerciseRecommendations } from './src/api/recommendationService';
import { getAccountProgress } from './src/api/progressService';
import { saveExerciseSession } from './src/api/sessionService';
import {
  difficultyOptions,
  exerciseGoalOptions,
  positionOptions,
} from './src/recommendationPreferences';

const colors = {
  background: '#10151D',
  surface: '#19212C',
  surfaceLight: '#222D39',
  border: '#303D49',
  text: '#F4F7F2',
  muted: '#AFBBC2',
  green: '#B9E58A',
  greenDark: '#253A2B',
  blue: '#A8D9E8',
  amber: '#F2D59A',
};

const exercises = [
  {
    id: 'bracos',
    name: 'Mobilidade dos braços',
    detail: 'Movimentos leves para ombros e braços',
    duration: '5 min',
    repetitions: 5,
    repetitionUnit: 'ciclos completos',
    position: 'Sentado ou em pé',
    icon: '🙆',
    steps: [
      'Sente-se com os pés apoiados ou fique em pé com uma postura confortável. Mantenha os ombros e as mãos visíveis na câmera.',
      'Eleve os braços devagar somente até onde for confortável.',
      'Faça uma pausa e retorne os braços lentamente.',
    ],
  },
  {
    id: 'inclinacao_lateral',
    name: 'Inclinação lateral',
    detail: 'Movimento suave do tronco para cada lado',
    duration: '5 min',
    repetitions: 5,
    repetitionUnit: 'ciclos completos',
    position: 'Em pé, com apoio',
    icon: '↔',
    steps: [
      'Fique em pé, com os pés apoiados e uma cadeira firme por perto. Mantenha os ombros e os quadris visíveis na câmera.',
      'Incline o tronco suavemente para um lado, sem forçar nem girar.',
      'Volte ao centro e repita para o outro lado.',
    ],
  },
  {
    id: 'marcha',
    name: 'Marcha no lugar',
    detail: 'Elevação alternada dos joelhos com apoio por perto',
    duration: '5 min',
    repetitions: 10,
    repetitionUnit: 'ciclos completos',
    position: 'Em pé, com apoio',
    icon: '🚶',
    steps: [
      'Fique perto de uma cadeira firme ou bancada para ter apoio. Mantenha os quadris, joelhos e tornozelos visíveis na câmera.',
      'Eleve um joelho alguns centímetros e devolva o pé ao chão.',
      'Alterne as pernas em um ritmo confortável, mantendo o apoio por perto.',
    ],
  },
  {
    id: 'elevacao_lateral_perna',
    name: 'Elevação lateral da perna',
    detail: 'Movimento controlado para cada lado com apoio',
    duration: '5 min',
    repetitions: 5,
    repetitionUnit: 'ciclos completos',
    position: 'Em pé, com apoio',
    icon: '🦵',
    steps: [
      'Fique perto de uma cadeira firme ou bancada para ter apoio. Mantenha os quadris, joelhos e tornozelos visíveis na câmera.',
      'Leve uma perna para o lado sem inclinar o tronco.',
      'Volte o pé ao chão e repita do outro lado, sem forçar a amplitude.',
    ],
  },
  {
    id: 'agachamento_parcial',
    name: 'Agachamento parcial',
    detail: 'Flexão pequena dos joelhos com apoio',
    duration: '5 min',
    repetitions: 5,
    repetitionUnit: 'ciclos completos',
    position: 'Em pé, com apoio',
    icon: '🪑',
    steps: [
      'Fique diante de uma cadeira firme ou bancada e mantenha o apoio por perto. Deixe o corpo inteiro visível na câmera, dos ombros aos pés.',
      'Flexione os joelhos um pouco, como se fosse sentar; a contagem registra essa descida parcial.',
      'Suba devagar até uma posição confortável antes da próxima repetição.',
    ],
  },
];

const tabs = [
  { id: 'inicio', label: 'Início', icon: '⌂' },
  { id: 'treinos', label: 'Exercícios', icon: '◉' },
  { id: 'camera', label: 'Câmera', icon: '◎' },
  { id: 'conquistas', label: 'Progresso', icon: '☆' },
  { id: 'perfil', label: 'Perfil', icon: '○' },
];

const EXERCISE_SETUP_COUNTDOWN_SECONDS = 5;
const EXERCISE_SET_COUNT = 3;
const EXERCISE_REST_SECONDS = 30;

function VitajuApp() {
  const [activeTab, setActiveTab] = useState('inicio');
  const [fontScale, setFontScale] = useState(1);
  const [authToken, setAuthToken] = useState(null);
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState('');
  const [accountDataLoading, setAccountDataLoading] = useState(false);
  const [progress, setProgress] = useState({
    completedSessions: 0,
    experiencePoints: 0,
    firstSessionUnlocked: false,
    consistencyUnlocked: false,
  });
  const [preferences, setPreferences] = useState({
    targetDifficulty: 'MEDIUM',
    preferredPosition: 'SEATED',
    exerciseGoal: 'GENERAL_ACTIVITY',
  });
  const [recommendationData, setRecommendationData] = useState(null);
  const [recommendationLoading, setRecommendationLoading] = useState(false);
  const [recommendationError, setRecommendationError] = useState('');
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraMounted, setCameraMounted] = useState(false);
  const [cameraCountdown, setCameraCountdown] = useState(null);
  const [isStoppingCamera, setIsStoppingCamera] = useState(false);
  const [selectedExercise, setSelectedExercise] = useState(exercises[0]);
  const [movementCount, setMovementCount] = useState(0);
  const [currentSet, setCurrentSet] = useState(1);
  const [routinePhase, setRoutinePhase] = useState('idle');
  const [restSeconds, setRestSeconds] = useState(null);
  const [sessionXpEarned, setSessionXpEarned] = useState(null);
  const [detectedFrames, setDetectedFrames] = useState(0);
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [sessionStartedAt, setSessionStartedAt] = useState(null);
  const [pendingSession, setPendingSession] = useState(null);
  const [isSavingSession, setIsSavingSession] = useState(false);
  const savingSessionRef = useRef(false);
  const nextSetStartingRef = useRef(false);
  const sessionStartingXpRef = useRef(0);
  const detectedFramesAtCameraMountRef = useRef(0);
  const cameraStopTimeoutRef = useRef(null);
  const scrollViewRef = useRef(null);
  const scrollViewportHeightRef = useRef(0);
  const cameraFrameOffsetRef = useRef(0);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    const restoreAccount = async () => {
      try {
        const token = await getStoredAuthToken();
        if (!token) return;
        const user = await getCurrentAccount(token);
        if (active) {
          setAuthToken(token);
          setAuthUser(user);
        }
      } catch (error) {
        if (error instanceof ApiRequestError && error.status === 401) {
          await clearStoredAuthToken();
        }
        if (active) setAuthError(error.message);
      } finally {
        if (active) setAuthLoading(false);
      }
    };
    restoreAccount();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authToken) return undefined;
    let active = true;
    const loadAccountData = async () => {
      setAccountDataLoading(true);
      setRecommendationError('');
      try {
        const [loadedPreferences, loadedProgress, loadedRecommendations] = await Promise.all([
          getUserPreferences(authToken),
          getAccountProgress(authToken),
          getExerciseRecommendations(authToken),
        ]);
        if (!active) return;
        setPreferences(loadedPreferences);
        setProgress(loadedProgress);
        setRecommendationData(loadedRecommendations);
      } catch (error) {
        if (active) {
          setNotice(`Não foi possível carregar seus dados: ${error.message}`);
          setRecommendationError(error.message);
        }
      } finally {
        if (active) setAccountDataLoading(false);
      }
    };
    loadAccountData();
    return () => {
      active = false;
    };
  }, [authToken]);

  const handleAuthSubmit = async ({
    mode,
    displayName,
    email,
    password,
    targetDifficulty,
    preferredPosition,
    exerciseGoal,
  }) => {
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const response = mode === 'register'
        ? await registerAccount({
          displayName,
          email,
          password,
          targetDifficulty,
          preferredPosition,
          exerciseGoal,
        })
        : await loginAccount({ email, password });
      await storeAuthToken(response.accessToken);
      setAuthUser(response.user);
      setAuthToken(response.accessToken);
      setNotice('');
      setActiveTab('inicio');
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (!authToken) return;
    const token = authToken;
    try {
      await clearStoredAuthToken();
      setAuthToken(null);
      setAuthUser(null);
      setRecommendationData(null);
      setProgress({
        completedSessions: 0,
        experiencePoints: 0,
        firstSessionUnlocked: false,
        consistencyUnlocked: false,
      });
      setNotice('');
      try {
        await logoutAccount(token);
      } catch (error) {
        Alert.alert(
          'Sessão encerrada neste aparelho',
          `O servidor não confirmou a revogação do token: ${error.message}`,
        );
      }
    } catch (error) {
      Alert.alert('Não foi possível sair', error.message);
    }
  };

  const saveRecommendationPreferences = async () => {
    if (!authToken) return;
    setRecommendationLoading(true);
    setRecommendationError('');
    try {
      const savedPreferences = await updateUserPreferences(authToken, preferences);
      const updatedRecommendations = await getExerciseRecommendations(authToken);
      setPreferences(savedPreferences);
      setRecommendationData(updatedRecommendations);
      setNotice('Preferências salvas e recomendação atualizada.');
    } catch (error) {
      setRecommendationError(error.message);
    } finally {
      setRecommendationLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab !== 'camera') {
      setCameraActive(false);
      setCameraMounted(false);
      setIsStoppingCamera(false);
      if (cameraStopTimeoutRef.current !== null) {
        clearTimeout(cameraStopTimeoutRef.current);
        cameraStopTimeoutRef.current = null;
      }
    }
  }, [activeTab]);

  useEffect(() => {
    if (!voiceEnabled) {
      Speech.stop();
      return undefined;
    }

    let message;
    switch (activeTab) {
      case 'inicio':
        message = `Início. Olá, ${authUser?.displayName || 'bem-vindo'}. Seu movimento, no seu ritmo. Encontre exercícios leves e acompanhe seu progresso.`;
        break;
      case 'treinos':
        message = `Exercícios disponíveis: ${exercises.map((exercise) => exercise.name).join(', ')}. Selecione uma atividade para ouvir as instruções.`;
        break;
      case 'camera':
        message = `Câmera. ${selectedExercise.name}. ${selectedExercise.detail} Posição: ${selectedExercise.position}. Instruções: ${selectedExercise.steps.join(' ')}`;
        break;
      case 'conquistas':
        message = `Progresso e conquistas. Você concluiu ${progress.completedSessions} sessões e tem ${progress.experiencePoints} pontos de XP. Primeiro passo: ${progress.firstSessionUnlocked ? 'conquistada' : 'pendente'}. Constância: ${progress.consistencyUnlocked ? 'conquistada' : 'pendente'}.`;
        break;
      case 'perfil': {
        const difficulty = difficultyOptions.find(
          (option) => option.value === preferences.targetDifficulty,
        )?.label || 'médio';
        const position = positionOptions.find(
          (option) => option.value === preferences.preferredPosition,
        )?.label || 'sentado';
        const goal = exerciseGoalOptions.find(
          (option) => option.value === preferences.exerciseGoal,
        )?.label || 'manter-se ativo';
        message = `Perfil de ${authUser?.displayName || 'usuário'}. Nível de exercício preferido: ${difficulty}. Posição preferida: ${position}. Objetivo: ${goal}.`;
        break;
      }
      default:
        message = 'Vitaju. Movimento e bem-estar no seu ritmo.';
    }

    Speech.stop();
    Speech.speak(message, { language: 'pt-BR', rate: 0.9 });
    return () => {
      Speech.stop();
    };
  }, [activeTab, authUser?.displayName, preferences, progress, selectedExercise, voiceEnabled]);

  const changeTab = (tab) => {
    setCameraCountdown(null);
    setNotice('');
    setActiveTab(tab);
  };

  const openExercise = (exercise) => {
    if (sessionStartedAt || routinePhase === 'completed') {
      Alert.alert(
        'Sessão em andamento',
        'Retome ou finalize a sessão atual antes de iniciar outro exercício.',
        [{ text: 'Voltar à sessão', onPress: () => setActiveTab('camera') }],
      );
      return;
    }

    setCameraCountdown(null);
    nextSetStartingRef.current = false;
    setSelectedExercise(exercise);
    setMovementCount(0);
    detectedFramesAtCameraMountRef.current = 0;
    setCurrentSet(1);
    setRoutinePhase('idle');
    setRestSeconds(null);
    setSessionXpEarned(null);
    setDetectedFrames(0);
    setIsCalibrating(false);
    setNotice('');
    setActiveTab('camera');
  };

  const enableCamera = useCallback(() => {
    setMovementCount(0);
    detectedFramesAtCameraMountRef.current = 0;
    nextSetStartingRef.current = false;
    setCurrentSet(1);
    setRoutinePhase('exercise');
    setRestSeconds(null);
    setSessionXpEarned(null);
    setDetectedFrames(0);
    setIsCalibrating(selectedExercise.id !== 'bracos');
    sessionStartingXpRef.current = progress.experiencePoints;
    setSessionStartedAt(new Date().toISOString());
    setNotice('');
    setCameraMounted(true);
    setIsStoppingCamera(false);
    setCameraActive(true);
  }, [progress.experiencePoints, selectedExercise.id]);

  const startCameraCountdown = () => {
    const cameraFrameHeight = 360;
    const centeredOffset = cameraFrameOffsetRef.current
      - Math.max(0, (scrollViewportHeightRef.current - cameraFrameHeight) / 2);
    scrollViewRef.current?.scrollTo({
      y: Math.max(0, centeredOffset),
      animated: true,
    });
    setCameraCountdown(EXERCISE_SETUP_COUNTDOWN_SECONDS);
  };

  useEffect(() => {
    if (cameraCountdown === null) return undefined;

    const countdownTimer = setTimeout(() => {
      if (cameraCountdown === 1) {
        setCameraCountdown(null);
        enableCamera();
      } else {
        setCameraCountdown((countdown) => (
          countdown === null ? null : countdown - 1
        ));
      }
    }, 1000);

    return () => clearTimeout(countdownTimer);
  }, [cameraCountdown, enableCamera]);

  const handleCameraStopped = useCallback(() => {
    if (cameraStopTimeoutRef.current !== null) {
      clearTimeout(cameraStopTimeoutRef.current);
      cameraStopTimeoutRef.current = null;
    }
    setCameraMounted(false);
    setIsStoppingCamera(false);
  }, []);

  const updatePoseMetrics = useCallback(({
    movementCount: movements,
    detectedFrames: frames,
    isCalibrating: calibrating,
  }) => {
    setMovementCount(movements);
    setDetectedFrames(detectedFramesAtCameraMountRef.current + frames);
    setIsCalibrating(calibrating);
  }, []);

  const saveSession = useCallback(async (session) => {
    if (savingSessionRef.current) return { saved: false, updatedProgress: null };
    savingSessionRef.current = true;
    setIsSavingSession(true);
    try {
      await saveExerciseSession(session, authToken);
      setPendingSession(null);
      setNotice(`Sessão salva. Movimentos registrados: ${session.movementCount}.`);
      let updatedProgress = null;
      try {
        updatedProgress = await getAccountProgress(authToken);
        setProgress(updatedProgress);
      } catch (error) {
        setNotice(
          `Sessão salva, mas o progresso não pôde ser atualizado: ${error.message}`,
        );
      }
      return { saved: true, updatedProgress };
    } catch (error) {
      setPendingSession(session);
      Alert.alert(
        'Sessão encerrada, mas não salva',
        `${error.message}\n\nConfira a conexão com o backend e tente salvar novamente.`,
      );
      return { saved: false, updatedProgress: null };
    } finally {
      savingSessionRef.current = false;
      setIsSavingSession(false);
    }
  }, [authToken]);

  const finishSession = useCallback(async ({ completed = false } = {}) => {
    if (!sessionStartedAt || savingSessionRef.current || isStoppingCamera) return;

    const totalMovementCount = completed
      ? selectedExercise.repetitions * EXERCISE_SET_COUNT
      : ((currentSet - 1) * selectedExercise.repetitions) + movementCount;
    const finishedSession = {
      exerciseId: selectedExercise.id,
      movementCount: totalMovementCount,
      detectedFrames,
      durationSeconds: Math.max(
        1,
        Math.floor((Date.now() - new Date(sessionStartedAt).getTime()) / 1000),
      ),
      startedAt: sessionStartedAt,
    };

    setCameraActive(false);
    setCameraMounted(false);
    setIsStoppingCamera(true);
    setSessionStartedAt(null);
    setPendingSession(finishedSession);
    setRoutinePhase(completed ? 'completed' : 'idle');
    setRestSeconds(null);
    setSessionXpEarned(null);
    cameraStopTimeoutRef.current = setTimeout(handleCameraStopped, 1500);
    const result = await saveSession(finishedSession);
    if (completed && result.saved && result.updatedProgress) {
      setSessionXpEarned(Math.max(
        0,
        result.updatedProgress.experiencePoints - sessionStartingXpRef.current,
      ));
    }
  }, [
    currentSet,
    detectedFrames,
    handleCameraStopped,
    isStoppingCamera,
    movementCount,
    saveSession,
    selectedExercise.id,
    selectedExercise.repetitions,
    sessionStartedAt,
  ]);

  const startNextSet = useCallback(() => {
    if (
      routinePhase !== 'rest'
      || cameraMounted
      || isStoppingCamera
      || nextSetStartingRef.current
    ) {
      return;
    }
    nextSetStartingRef.current = true;
    detectedFramesAtCameraMountRef.current = detectedFrames;
    setRestSeconds(null);
    setCurrentSet((setNumber) => setNumber + 1);
    setMovementCount(0);
    setIsCalibrating(selectedExercise.id !== 'bracos');
    setRoutinePhase('exercise');
    setCameraMounted(true);
    setCameraActive(true);
  }, [
    cameraMounted,
    detectedFrames,
    isStoppingCamera,
    routinePhase,
    selectedExercise.id,
  ]);

  useEffect(() => {
    if (
      activeTab !== 'camera'
      || routinePhase !== 'rest'
      || restSeconds === null
    ) {
      return undefined;
    }

    const restTimer = setTimeout(() => {
      if (restSeconds <= 1) {
        startNextSet();
      } else {
        setRestSeconds((seconds) => (
          seconds === null ? null : seconds - 1
        ));
      }
    }, 1000);

    return () => clearTimeout(restTimer);
  }, [
    activeTab,
    cameraMounted,
    isStoppingCamera,
    restSeconds,
    routinePhase,
    startNextSet,
  ]);

  useEffect(() => {
    if (
      routinePhase !== 'exercise'
      || !sessionStartedAt
      || movementCount < selectedExercise.repetitions
    ) {
      return;
    }

    setCameraActive(false);
    if (currentSet < EXERCISE_SET_COUNT) {
      nextSetStartingRef.current = false;
      setIsStoppingCamera(true);
      if (cameraStopTimeoutRef.current !== null) {
        clearTimeout(cameraStopTimeoutRef.current);
      }
      cameraStopTimeoutRef.current = setTimeout(handleCameraStopped, 1500);
      setRoutinePhase('rest');
      setRestSeconds(EXERCISE_REST_SECONDS);
      return;
    }

    void finishSession({ completed: true });
  }, [
    currentSet,
    finishSession,
    handleCameraStopped,
    movementCount,
    routinePhase,
    selectedExercise.repetitions,
    sessionStartedAt,
  ]);

  const resumeCurrentSet = useCallback(() => {
    if (!sessionStartedAt || routinePhase !== 'exercise') return;
    detectedFramesAtCameraMountRef.current = detectedFrames;
    setCameraMounted(true);
    setCameraActive(true);
    setIsStoppingCamera(false);
  }, [detectedFrames, routinePhase, sessionStartedAt]);

  const retryPendingSession = async () => {
    if (!pendingSession) return;
    const result = await saveSession(pendingSession);
    if (routinePhase === 'completed' && result.saved && result.updatedProgress) {
      setSessionXpEarned(Math.max(
        0,
        result.updatedProgress.experiencePoints - sessionStartingXpRef.current,
      ));
    }
  };

  const finishRoutine = () => {
    setCameraCountdown(null);
    setCameraMounted(false);
    setCameraActive(false);
    setCurrentSet(1);
    setRoutinePhase('idle');
    setRestSeconds(null);
    setSessionXpEarned(null);
    setMovementCount(0);
    detectedFramesAtCameraMountRef.current = 0;
    setDetectedFrames(0);
    setSessionStartedAt(null);
    setNotice('');
    setActiveTab('treinos');
  };

  const shareProgress = async () => {
    try {
      const earnedAchievements = [
        progress.firstSessionUnlocked ? 'Primeiro passo' : null,
        progress.consistencyUnlocked ? 'Constância' : null,
      ].filter(Boolean);
      await Share.share({
        message: `Estou seguindo meu ritmo com o Vitaju. Já completei ${progress.completedSessions} sessão(ões), alcancei ${progress.experiencePoints} pontos de XP e conquistei: ${earnedAchievements.join(', ') || 'a jornada está começando'}.`,
      });
    } catch (error) {
      Alert.alert('Não foi possível compartilhar', error.message);
    }
  };

  const Txt = ({ children, size = 15, bold = false, muted = false, style, ...props }) => (
    <Text
      {...props}
      style={[
        {
          color: muted ? colors.muted : colors.text,
          fontSize: size * fontScale,
          fontWeight: bold ? '700' : '400',
          lineHeight: size * fontScale * 1.4,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );

  const Button = ({ children, onPress, secondary = false, disabled = false, style }) => (
    <TouchableOpacity
      accessibilityRole="button"
      activeOpacity={0.78}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        secondary && styles.secondaryButton,
        disabled && styles.disabledButton,
        style,
      ]}
    >
      <Txt size={16} bold style={secondary ? styles.secondaryButtonText : styles.buttonText}>
        {children}
      </Txt>
    </TouchableOpacity>
  );

  const Card = ({ children, style }) => <View style={[styles.card, style]}>{children}</View>;

  const renderChoiceGroup = (label, options, selectedValue, onSelect) => (
    <View style={styles.preferenceGroup}>
      <Txt size={14} bold style={styles.inputLabel}>{label}</Txt>
      <View style={styles.preferenceOptions}>
        {options.map((option) => {
          const selected = selectedValue === option.value;
          return (
            <TouchableOpacity
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onSelect(option.value)}
              style={[styles.preferenceOption, selected && styles.selectedPreferenceOption]}
            >
              <Txt size={13} bold style={selected ? styles.selectedPreferenceText : null}>
                {option.label}
              </Txt>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  const renderRecommendationPreferences = () => (
    <Card style={styles.recommendationCard}>
      <Txt size={16} bold style={styles.recommendationTitle}>Personalize a recomendação</Txt>
      <Txt size={13} muted>
        Escolha seu nível, posição e objetivo. Essas preferências ficam na sua conta.
      </Txt>
      {renderChoiceGroup(
        'Nível de movimento',
        difficultyOptions,
        preferences.targetDifficulty,
        (targetDifficulty) => setPreferences((current) => ({ ...current, targetDifficulty })),
      )}
      {renderChoiceGroup(
        'Posição preferida',
        positionOptions,
        preferences.preferredPosition,
        (preferredPosition) => setPreferences((current) => ({ ...current, preferredPosition })),
      )}
      {renderChoiceGroup(
        'Objetivo principal',
        exerciseGoalOptions,
        preferences.exerciseGoal,
        (exerciseGoal) => setPreferences((current) => ({ ...current, exerciseGoal })),
      )}
      <Button
        disabled={recommendationLoading || accountDataLoading}
        onPress={saveRecommendationPreferences}
      >
        {recommendationLoading ? 'Calculando recomendação...' : 'Atualizar recomendação'}
      </Button>
      {recommendationError ? (
        <Txt accessibilityRole="alert" size={13} style={styles.errorText}>
          {recommendationError}
        </Txt>
      ) : null}
    </Card>
  );

  const renderHeader = () => (
    <View style={styles.header}>
      <View style={styles.brand}>
        <View style={styles.brandMark}>
          <Txt size={21} bold style={styles.brandLetter}>V</Txt>
        </View>
        <View>
          <Txt size={20} bold>Vitaju</Txt>
          <Txt size={10} muted style={styles.brandSubtitle}>MOVIMENTO E BEM-ESTAR</Txt>
        </View>
      </View>
      <View style={styles.headerActions}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Diminuir tamanho do texto"
          onPress={() => setFontScale((scale) => Math.max(0.9, Number((scale - 0.1).toFixed(1))))}
          style={styles.headerButton}
        >
          <Txt size={15} bold>A−</Txt>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Aumentar tamanho do texto"
          onPress={() => setFontScale((scale) => Math.min(1.5, Number((scale + 0.1).toFixed(1))))}
          style={styles.headerButton}
        >
          <Txt size={15} bold>A+</Txt>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={voiceEnabled ? 'Desativar leitura em voz alta' : 'Ativar leitura em voz alta'}
          onPress={() => setVoiceEnabled((enabled) => !enabled)}
          style={styles.headerButton}
        >
          <Txt size={17}>{voiceEnabled ? '◖' : '♪'}</Txt>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderHome = () => (
    <>
      <Txt size={15} muted>Olá, {authUser?.displayName || 'bem-vindo'}.</Txt>
      <Txt size={30} bold style={styles.pageTitle}>Seu movimento,{"\n"}no seu ritmo.</Txt>
      <Txt size={16} muted>
        Encontre exercícios leves e acompanhe seu progresso com tranquilidade.
      </Txt>

      <Card style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={styles.heroIcon}><Txt size={27}>🌿</Txt></View>
          <View style={styles.heroTag}><Txt size={11} bold style={styles.heroTagText}>PARA COMEÇAR</Txt></View>
        </View>
        <Txt size={23} bold>Uma pausa para você</Txt>
        <Txt size={15} muted>
          Escolha uma atividade simples e faça somente o que for confortável.
        </Txt>
      </Card>

      <Card style={styles.recommendationCard}>
        <Txt size={16} bold style={styles.recommendationTitle}>Recomendação inteligente</Txt>
        {recommendationData?.recommendations?.[0] ? (
          <>
            <Txt size={15} bold>{recommendationData.recommendations[0].name}</Txt>
            <Txt size={14} muted>{recommendationData.recommendations[0].rationale}</Txt>
            <Button
              onPress={() => {
                const suggestedExercise = exercises.find(
                  (exercise) => exercise.id === recommendationData.recommendations[0].exerciseId,
                );
                if (suggestedExercise) openExercise(suggestedExercise);
              }}
            >
              Ver sugestão personalizada
            </Button>
          </>
        ) : (
          <Txt size={14} muted>
            {recommendationLoading || accountDataLoading
              ? 'Preparando uma sugestão para você...'
              : recommendationError || 'Abra Exercícios para configurar suas preferências.'}
          </Txt>
        )}
        {recommendationData?.disclaimer ? (
          <Txt size={12} muted>{recommendationData.disclaimer}</Txt>
        ) : null}
      </Card>

      <View style={styles.statsRow}>
        <Card style={styles.statCard}>
          <Txt size={27} bold style={styles.statNumber}>{progress.completedSessions}</Txt>
          <Txt size={13} muted>Sessões concluídas</Txt>
        </Card>
        <Card style={styles.statCard}>
          <Txt size={27} bold style={styles.statNumber}>{progress.experiencePoints}</Txt>
          <Txt size={13} muted>Pontos de XP</Txt>
        </Card>
      </View>

      <View style={styles.sectionHeading}>
        <Txt size={20} bold>Exercícios para explorar</Txt>
        <TouchableOpacity onPress={() => changeTab('treinos')}>
          <Txt size={14} bold style={styles.linkText}>Ver todos</Txt>
        </TouchableOpacity>
      </View>
      {exercises.slice(0, 2).map((exercise) => (
        <ExerciseCard key={exercise.id} exercise={exercise} onPress={() => openExercise(exercise)} Txt={Txt} />
      ))}
      <SafetyNote Txt={Txt} />
    </>
  );

  const renderExercises = () => (
    <>
      <Txt size={13} bold style={styles.eyebrow}>NO SEU RITMO</Txt>
      <Txt size={28} bold style={styles.pageTitle}>Escolha um exercício</Txt>
      <Txt size={16} muted>
        Atividades leves para experimentar. Toque em uma delas para abrir a prévia da câmera.
      </Txt>
      {renderRecommendationPreferences()}
      {notice ? (
        <Card style={styles.successCard}>
          <Txt size={14} bold style={styles.successText}>{notice}</Txt>
        </Card>
      ) : null}
      {recommendationData?.recommendations?.map((recommendation) => {
        const exercise = exercises.find((item) => item.id === recommendation.exerciseId);
        if (!exercise) {
          return (
            <Card key={recommendation.exerciseId} style={styles.noticeCard}>
              <Txt size={14} muted>
                A recomendação “{recommendation.name}” ainda não está disponível nesta versão do app.
              </Txt>
            </Card>
          );
        }
        return (
          <View key={recommendation.exerciseId} style={styles.recommendationResult}>
            <ExerciseCard
              exercise={exercise}
              onPress={() => openExercise(exercise)}
              Txt={Txt}
            />
            <Txt size={13} muted style={styles.recommendationRationale}>
              {recommendation.rationale} Compatibilidade estimada: {Math.round(recommendation.suitabilityScore * 100)}%.
            </Txt>
          </View>
        );
      })}
      {recommendationData?.disclaimer ? (
        <Txt size={12} muted style={styles.disclaimer}>{recommendationData.disclaimer}</Txt>
      ) : null}
      {exercises.map((exercise) => (
        <ExerciseCard key={exercise.id} exercise={exercise} onPress={() => openExercise(exercise)} Txt={Txt} />
      ))}
      <SafetyNote Txt={Txt} />
    </>
  );

  const renderCamera = () => (
    <>
      <Txt size={13} bold style={styles.eyebrow}>ATIVIDADE SELECIONADA</Txt>
      <Txt size={28} bold style={styles.pageTitle}>Vamos com calma</Txt>
      <Card style={styles.selectedCard}>
        <View style={styles.selectedIcon}><Txt size={27}>{selectedExercise.icon}</Txt></View>
        <View style={styles.selectedText}>
          <Txt size={18} bold>{selectedExercise.name}</Txt>
          <Txt size={14} muted>{selectedExercise.position} · {selectedExercise.duration}</Txt>
        </View>
      </Card>

      {routinePhase === 'completed' ? (
        <Card style={styles.completionCard}>
          <View style={styles.completionIcon}><Txt size={28}>✓</Txt></View>
          <Txt size={23} bold style={styles.completionTitle}>Exercício concluído!</Txt>
          <Txt size={15} muted style={styles.centeredText}>
            {EXERCISE_SET_COUNT} séries de {selectedExercise.repetitions} repetições finalizadas.
          </Txt>
          {isSavingSession ? (
            <Txt size={15} bold style={styles.completionXp}>
              Salvando sessão e atualizando XP...
            </Txt>
          ) : pendingSession ? (
            <Txt size={14} muted style={styles.centeredText}>
              Não foi possível confirmar a sessão. Tente salvá-la novamente para atualizar seu XP.
            </Txt>
          ) : sessionXpEarned !== null ? (
            <>
              <Txt size={29} bold style={styles.completionXp}>+{sessionXpEarned} XP</Txt>
              <Txt size={14} muted>Total acumulado: {progress.experiencePoints} XP</Txt>
            </>
          ) : (
            <Txt size={14} muted style={styles.centeredText}>
              Sessão salva. O XP atual não pôde ser consultado.
            </Txt>
          )}
          {pendingSession ? (
            <Button disabled={isSavingSession} onPress={retryPendingSession}>
              {isSavingSession ? 'Salvando sessão...' : 'Tentar salvar novamente'}
            </Button>
          ) : (
            <Button onPress={finishRoutine}>Finalizar sessão</Button>
          )}
        </Card>
      ) : (
        <>
          <Txt size={15} bold style={styles.setProgress}>
            {routinePhase === 'idle'
              ? `${EXERCISE_SET_COUNT} séries · ${selectedExercise.repetitions} repetições por série`
              : `Série ${currentSet} de ${EXERCISE_SET_COUNT}`}
          </Txt>
          <View
            onLayout={(event) => {
              cameraFrameOffsetRef.current = event.nativeEvent.layout.y;
            }}
            style={styles.cameraFrame}
          >
            {routinePhase === 'rest' ? (
              <>
                {cameraMounted ? (
                  <PoseCapture
                    onMetricsChange={updatePoseMetrics}
                    renderText={Txt}
                    exerciseId={selectedExercise.id}
                    targetRepetitions={selectedExercise.repetitions}
                    isActive={cameraActive}
                    onStopped={handleCameraStopped}
                  />
                ) : null}
                <View
                  pointerEvents="none"
                  style={[styles.cameraPlaceholder, styles.restOverlay]}
                >
                  <Txt size={18} bold>Descanso</Txt>
                  <Txt
                    accessibilityLiveRegion="polite"
                    size={76}
                    bold
                    style={styles.countdownNumber}
                  >
                    {restSeconds}
                  </Txt>
                  <Txt size={14} muted style={styles.centeredText}>
                    A próxima série começa automaticamente.
                  </Txt>
                </View>
              </>
            ) : cameraCountdown !== null ? (
              <View style={styles.cameraPlaceholder}>
                <Txt
                  accessibilityLiveRegion="polite"
                  size={76}
                  bold
                  style={styles.countdownNumber}
                >
                  {cameraCountdown}
                </Txt>
                <Txt size={18} bold>Prepare-se</Txt>
                <Txt size={14} muted style={styles.centeredText}>
                  Posicione o celular e fique no enquadramento do exercício.
                </Txt>
              </View>
            ) : cameraMounted ? (
              <PoseCapture
                onMetricsChange={updatePoseMetrics}
                renderText={Txt}
                exerciseId={selectedExercise.id}
                targetRepetitions={selectedExercise.repetitions}
                isActive={cameraActive}
                onStopped={handleCameraStopped}
              />
            ) : (
              <View style={styles.cameraPlaceholder}>
                <View style={styles.cameraIcon}><Txt size={30}>◎</Txt></View>
                <Txt size={17} bold>Sua imagem aparecerá aqui ao iniciar a câmera</Txt>
                <Txt size={14} muted style={styles.centeredText}>
                  A análise acontece no aparelho. Nenhuma imagem ou vídeo é enviado ao servidor.
                </Txt>
              </View>
            )}
            <ExerciseVideoGuide
              key={selectedExercise.id}
              exerciseId={selectedExercise.id}
              exerciseName={selectedExercise.name}
              movementCount={movementCount}
              targetRepetitions={selectedExercise.repetitions}
              currentSet={currentSet}
              totalSets={EXERCISE_SET_COUNT}
              isResting={routinePhase === 'rest'}
            />
          </View>

          <Card style={styles.noticeCard}>
            <Txt size={15} bold style={styles.noticeTitle}>Captura de movimento</Txt>
            <Txt size={14} muted>
              A contagem experimental acompanha ciclos dos braços, tronco e pernas. Ela não avalia postura clínica nem confirma se o exercício é seguro para você.
            </Txt>
            <Txt size={14} bold style={styles.noticeTitle}>
              {routinePhase === 'rest'
                ? `Pausa entre séries: ${restSeconds} segundos`
                : isCalibrating
                  ? 'Fique na posição inicial por um instante para ajustar a detecção.'
                  : `Repetições detectadas: ${movementCount} de ${selectedExercise.repetitions}`}
            </Txt>
            <Txt size={12} muted>Quadros com pose identificada: {detectedFrames}</Txt>
          </Card>

          <Card style={styles.stepsCard}>
            <Txt size={17} bold>Orientações do exercício</Txt>
            {selectedExercise.steps.map((step, index) => (
              <View key={step} style={styles.stepRow}>
                <View style={styles.stepNumber}>
                  <Txt size={13} bold style={styles.stepNumberText}>{index + 1}</Txt>
                </View>
                <Txt size={14} muted style={styles.stepText}>{step}</Txt>
              </View>
            ))}
          </Card>

          {notice ? (
            <Card style={styles.successCard}>
              <Txt size={14} bold style={styles.successText}>{notice}</Txt>
            </Card>
          ) : null}
          {routinePhase === 'rest' ? (
            <>
              <Button
                disabled={isStoppingCamera || cameraMounted}
                onPress={startNextSet}
              >
                Pular pausa
              </Button>
              <Button
                secondary
                disabled={isStoppingCamera || cameraMounted || isSavingSession}
                onPress={() => finishSession()}
              >
                Encerrar sessão
              </Button>
            </>
          ) : cameraMounted ? (
            <Button
              disabled={isStoppingCamera || isSavingSession}
              onPress={() => finishSession()}
            >
              {isStoppingCamera ? 'Parando câmera...' : 'Encerrar sessão e salvar'}
            </Button>
          ) : cameraCountdown !== null ? (
            <Button secondary onPress={() => setCameraCountdown(null)}>
              Cancelar contagem
            </Button>
          ) : pendingSession ? (
            <Button disabled={isSavingSession} onPress={retryPendingSession}>
              {isSavingSession ? 'Salvando sessão...' : 'Tentar salvar sessão novamente'}
            </Button>
          ) : sessionStartedAt && routinePhase === 'exercise' ? (
            <Button onPress={resumeCurrentSet}>Retomar série</Button>
          ) : (
            <Button
              disabled={isStoppingCamera || isSavingSession}
              onPress={startCameraCountdown}
            >
              {isStoppingCamera
                ? 'Parando câmera...'
                : isSavingSession
                  ? 'Salvando sessão...'
                  : 'Iniciar exercício'}
            </Button>
          )}
        </>
      )}
      <Txt size={12} muted style={styles.disclaimer}>
        O vídeo não sai do aparelho. A sessão salva no backend contém apenas exercício, tempo, quadros detectados e contagem experimental.
      </Txt>
      <SafetyNote Txt={Txt} />
    </>
  );

  const renderProgress = () => (
    <>
      <Txt size={13} bold style={styles.eyebrow}>SEU CAMINHO</Txt>
      <Txt size={28} bold style={styles.pageTitle}>Progresso e conquistas</Txt>
      <Txt size={16} muted>
        Um registro simples para celebrar cada passo no seu ritmo.
      </Txt>
      <Card style={styles.progressCard}>
        <Txt size={16} muted>Sessões concluídas na sua conta</Txt>
        <Txt size={42} bold style={styles.statNumber}>{progress.completedSessions}</Txt>
        <Txt size={15} muted>Pontos de XP: {progress.experiencePoints}</Txt>
      </Card>
      {notice ? (
        <Card style={styles.successCard}>
          <Txt size={14} bold style={styles.successText}>{notice}</Txt>
        </Card>
      ) : null}
      <Button secondary onPress={shareProgress}>Compartilhar meu progresso</Button>
      <Txt size={19} bold style={styles.subheading}>Conquistas</Txt>
      <Card style={styles.achievementCard}>
        <View style={styles.achievementIcon}><Txt size={22}>🌱</Txt></View>
        <View style={styles.achievementText}>
          <Txt size={16} bold>Primeiro passo</Txt>
          <Txt size={13} muted>Conclua sua primeira sessão.</Txt>
        </View>
        <Txt size={14} bold style={progress.firstSessionUnlocked ? styles.earnedText : styles.pendingText}>
          {progress.firstSessionUnlocked ? 'Conquistada' : 'Pendente'}
        </Txt>
      </Card>
      <Card style={styles.achievementCard}>
        <View style={styles.achievementIcon}><Txt size={22}>⭐</Txt></View>
        <View style={styles.achievementText}>
          <Txt size={16} bold>Constância</Txt>
          <Txt size={13} muted>Conclua três sessões.</Txt>
        </View>
        <Txt size={14} bold style={progress.consistencyUnlocked ? styles.earnedText : styles.pendingText}>
          {progress.consistencyUnlocked ? 'Conquistada' : 'Pendente'}
        </Txt>
      </Card>
      <Txt size={12} muted style={styles.disclaimer}>
        O XP é calculado a partir das sessões salvas na sua conta.
      </Txt>
    </>
  );

  const renderProfile = () => (
    <>
      <Txt size={13} bold style={styles.eyebrow}>PREFERÊNCIAS</Txt>
      <Txt size={28} bold style={styles.pageTitle}>Seu perfil</Txt>
      <Txt size={15} muted>
        Seus dados de conta e preferências de recomendação.
      </Txt>
      <Card style={styles.profileCard}>
        <Txt size={15} bold>{authUser?.displayName}</Txt>
        <Txt size={14} muted>{authUser?.email}</Txt>
      </Card>
      <Button secondary onPress={handleLogout}>Sair da conta</Button>
      {renderRecommendationPreferences()}
      {notice ? (
        <Card style={styles.successCard}>
          <Txt size={14} bold style={styles.successText}>{notice}</Txt>
        </Card>
      ) : null}
    </>
  );

  const screens = {
    inicio: renderHome,
    treinos: renderExercises,
    camera: renderCamera,
    conquistas: renderProgress,
    perfil: renderProfile,
  };

  if (authLoading) {
    return (
      <SafeAreaView style={[styles.safeArea, styles.authLoading]}>
        <StatusBar style="light" backgroundColor={colors.background} />
        <ActivityIndicator color={colors.green} size="large" />
        <Text style={styles.authLoadingText}>Carregando sua conta...</Text>
      </SafeAreaView>
    );
  }

  if (!authToken || !authUser) {
    return (
      <EntryScreen
        colors={colors}
        error={authError}
        fontScale={fontScale}
        isSubmitting={authSubmitting}
        onDecreaseFont={() => setFontScale((scale) => Math.max(0.9, Number((scale - 0.1).toFixed(1))))}
        onIncreaseFont={() => setFontScale((scale) => Math.min(1.5, Number((scale + 0.1).toFixed(1))))}
        onSubmit={handleAuthSubmit}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" backgroundColor={colors.background} />
      {renderHeader()}
      <ScrollView
        ref={scrollViewRef}
        key={activeTab}
        onLayout={(event) => {
          scrollViewportHeightRef.current = event.nativeEvent.layout.height;
        }}
        contentContainerStyle={styles.content}
        removeClippedSubviews={activeTab !== 'camera'}
        showsVerticalScrollIndicator={false}
      >
        {screens[activeTab]()}
      </ScrollView>
      <View style={styles.tabBar}>
        {tabs.map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={tab.label}
              onPress={() => changeTab(tab.id)}
              style={styles.tab}
            >
              <Txt size={21} bold style={selected ? styles.selectedTabText : styles.unselectedTabText}>
                {tab.icon}
              </Txt>
              <Txt size={10} bold style={selected ? styles.selectedTabText : styles.unselectedTabText}>
                {tab.label}
              </Txt>
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return <VitajuApp />;
}

function ExerciseCard({ exercise, onPress, Txt }) {
  return (
    <TouchableOpacity accessibilityRole="button" activeOpacity={0.78} onPress={onPress}>
      <View style={styles.exerciseCard}>
        <View style={styles.exerciseIcon}><Txt size={24}>{exercise.icon}</Txt></View>
        <View style={styles.exerciseInfo}>
          <Txt size={16} bold>{exercise.name}</Txt>
          <Txt size={13} muted>{exercise.detail}</Txt>
          <Txt size={12} bold style={styles.exerciseMeta}>
            {exercise.position} · {exercise.duration} · {exercise.repetitions} repetições · {EXERCISE_SET_COUNT} séries
          </Txt>
        </View>
        <Txt size={23} bold style={styles.chevron}>›</Txt>
      </View>
    </TouchableOpacity>
  );
}

function SafetyNote({ Txt }) {
  return (
    <View style={styles.safetyNote}>
      <Txt size={17}>ℹ</Txt>
      <Txt size={12} muted style={styles.safetyText}>
        Pare se sentir dor, tontura ou falta de ar. As sugestões são informativas e não substituem a orientação de um profissional de saúde.
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  authLoading: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  authLoadingText: {
    color: colors.text,
    fontSize: 16,
  },
  header: {
    minHeight: 76,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandMark: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLetter: {
    color: colors.background,
  },
  brandSubtitle: {
    letterSpacing: 0.7,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 7,
  },
  headerButton: {
    width: 39,
    height: 42,
    borderRadius: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 23,
    paddingBottom: 28,
    gap: 14,
  },
  pageTitle: {
    marginTop: 3,
    letterSpacing: -0.5,
  },
  eyebrow: {
    color: colors.green,
    letterSpacing: 1,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 17,
    gap: 10,
  },
  heroCard: {
    marginTop: 7,
    backgroundColor: colors.greenDark,
    borderColor: '#405A42',
    padding: 19,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 3,
  },
  heroIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#314A35',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTag: {
    backgroundColor: '#D5EDB9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  heroTagText: {
    color: '#24352A',
    letterSpacing: 0.5,
  },
  button: {
    minHeight: 52,
    borderRadius: 15,
    paddingHorizontal: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.green,
    marginTop: 5,
  },
  buttonText: {
    color: '#17221A',
    textAlign: 'center',
  },
  secondaryButton: {
    backgroundColor: colors.surfaceLight,
    borderWidth: 1,
    borderColor: colors.border,
  },
  secondaryButtonText: {
    color: colors.text,
    textAlign: 'center',
  },
  disabledButton: {
    opacity: 0.5,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 11,
  },
  statCard: {
    flex: 1,
    minHeight: 96,
    justifyContent: 'center',
  },
  statNumber: {
    color: colors.green,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 7,
  },
  linkText: {
    color: colors.blue,
  },
  exerciseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 17,
    padding: 13,
    minHeight: 87,
  },
  exerciseIcon: {
    width: 49,
    height: 49,
    backgroundColor: colors.surfaceLight,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exerciseInfo: {
    flex: 1,
    gap: 2,
  },
  exerciseMeta: {
    color: colors.green,
  },
  chevron: {
    color: colors.muted,
    paddingHorizontal: 4,
  },
  safetyNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    paddingHorizontal: 3,
    paddingTop: 4,
  },
  safetyText: {
    flex: 1,
  },
  recommendationCard: {
    backgroundColor: '#202D37',
    borderColor: '#344956',
    marginTop: 5,
  },
  recommendationTitle: {
    color: colors.blue,
  },
  preferenceGroup: {
    gap: 7,
  },
  preferenceOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  preferenceOption: {
    flexGrow: 1,
    minWidth: 90,
    minHeight: 44,
    paddingHorizontal: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  selectedPreferenceOption: {
    borderColor: colors.green,
    backgroundColor: colors.greenDark,
  },
  selectedPreferenceText: {
    color: colors.green,
  },
  recommendationResult: {
    gap: 5,
  },
  recommendationRationale: {
    paddingHorizontal: 8,
  },
  errorText: {
    color: '#FFB0A8',
  },
  selectedCard: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectedIcon: {
    width: 51,
    height: 51,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceLight,
  },
  selectedText: {
    flex: 1,
    gap: 3,
  },
  cameraFrame: {
    height: 360,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#080C10',
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setProgress: {
    color: colors.green,
    textAlign: 'center',
    marginTop: 2,
  },
  completionCard: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 28,
    backgroundColor: colors.greenDark,
    borderColor: '#405A42',
  },
  completionIcon: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#304A32',
  },
  completionTitle: {
    color: colors.green,
    textAlign: 'center',
  },
  completionXp: {
    color: colors.green,
    textAlign: 'center',
  },
  cameraPlaceholder: {
    alignItems: 'center',
    paddingHorizontal: 28,
    gap: 10,
  },
  restOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 2,
    backgroundColor: '#080C10',
  },
  countdownNumber: {
    color: colors.green,
    lineHeight: 84,
  },
  cameraIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  centeredText: {
    textAlign: 'center',
  },
  noticeCard: {
    backgroundColor: '#242A2D',
    borderColor: '#484334',
  },
  noticeTitle: {
    color: colors.amber,
  },
  stepsCard: {
    gap: 14,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  stepNumber: {
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: colors.greenDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    color: colors.green,
  },
  stepText: {
    flex: 1,
  },
  successCard: {
    backgroundColor: colors.greenDark,
    borderColor: '#405A42',
  },
  successText: {
    color: colors.green,
  },
  disclaimer: {
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  progressCard: {
    marginTop: 5,
    paddingVertical: 23,
  },
  subheading: {
    marginTop: 8,
  },
  achievementCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 17,
    padding: 14,
  },
  achievementIcon: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: colors.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  achievementText: {
    flex: 1,
    gap: 3,
  },
  earnedText: {
    color: colors.green,
  },
  pendingText: {
    color: colors.muted,
    fontSize: 12,
  },
  profileCard: {
    marginTop: 8,
  },
  inputLabel: {
    marginTop: 3,
  },
  input: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 13,
    paddingHorizontal: 13,
    color: colors.text,
    backgroundColor: colors.background,
  },
  ageInput: {
    width: 130,
  },
  tabBar: {
    flexDirection: 'row',
    minHeight: Platform.OS === 'android' ? 112 : 67,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 4,
    paddingTop: 7,
    paddingBottom: Platform.OS === 'android' ? 48 : 3,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 0,
    minHeight: 52,
  },
  selectedTabText: {
    color: colors.green,
  },
  unselectedTabText: {
    color: colors.muted,
  },
});
