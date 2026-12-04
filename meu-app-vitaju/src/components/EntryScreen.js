import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  difficultyOptions,
  exerciseGoalOptions,
  positionOptions,
} from '../recommendationPreferences';

export default function EntryScreen({
  colors,
  fontScale,
  isSubmitting,
  error,
  onDecreaseFont,
  onIncreaseFont,
  onSubmit,
}) {
  const [mode, setMode] = useState('register');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [targetDifficulty, setTargetDifficulty] = useState('MEDIUM');
  const [preferredPosition, setPreferredPosition] = useState('SEATED');
  const [exerciseGoal, setExerciseGoal] = useState('GENERAL_ACTIVITY');
  const isRegistering = mode === 'register';

  const submit = () => {
    onSubmit({
      mode,
      displayName: displayName.trim(),
      email: email.trim(),
      password,
      targetDifficulty,
      preferredPosition,
      exerciseGoal,
    });
  };

  const renderChoiceGroup = (label, options, selectedValue, onSelect) => (
    <View style={styles.preferenceGroup}>
      <Text style={[textStyle, styles.label]}>{label}</Text>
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
              <Text style={[textStyle, styles.preferenceOptionText, selected && styles.selectedPreferenceText]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  const textStyle = {
    color: colors.text,
    fontSize: 15 * fontScale,
    lineHeight: 21 * fontScale,
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="light" backgroundColor={colors.background} />
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.accessibilityActions}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Diminuir tamanho do texto"
              onPress={onDecreaseFont}
              style={styles.accessibilityButton}
            >
              <Text style={[textStyle, styles.accessibilityText]}>A−</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Aumentar tamanho do texto"
              onPress={onIncreaseFont}
              style={styles.accessibilityButton}
            >
              <Text style={[textStyle, styles.accessibilityText]}>A+</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.brandMark}>
            <Text style={styles.brandLetter}>V</Text>
          </View>
          <Text style={[textStyle, styles.title, { fontSize: 27 * fontScale }]}>
            {isRegistering ? 'Bem-vindo ao Vitaju' : 'Que bom ter você de volta'}
          </Text>
          <Text style={[textStyle, styles.subtitle]}>
            {isRegistering
              ? 'Crie sua conta e encontre atividades no seu ritmo.'
              : 'Entre para acessar seu perfil e seu progresso.'}
          </Text>

          {isRegistering ? (
            <View style={styles.field}>
              <Text style={[textStyle, styles.label]}>Como podemos chamar você?</Text>
              <TextInput
                accessibilityLabel="Nome"
                autoCapitalize="words"
                autoComplete="name"
                maxLength={80}
                onChangeText={setDisplayName}
                placeholder="Seu nome"
                placeholderTextColor={colors.muted}
                returnKeyType="next"
                style={[textStyle, styles.input]}
                value={displayName}
              />
            </View>
          ) : null}

          <View style={styles.field}>
            <Text style={[textStyle, styles.label]}>E-mail</Text>
            <TextInput
              accessibilityLabel="E-mail"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              keyboardType="email-address"
              maxLength={254}
              onChangeText={setEmail}
              placeholder="voce@exemplo.com"
              placeholderTextColor={colors.muted}
              returnKeyType="next"
              style={[textStyle, styles.input]}
              textContentType="emailAddress"
              value={email}
            />
          </View>

          <View style={styles.field}>
            <Text style={[textStyle, styles.label]}>Senha</Text>
            <TextInput
              accessibilityLabel="Senha"
              autoCapitalize="none"
              autoComplete={isRegistering ? 'new-password' : 'password'}
              maxLength={72}
              onChangeText={setPassword}
              onSubmitEditing={submit}
              placeholder={isRegistering ? 'Mínimo de 8 caracteres' : 'Sua senha'}
              placeholderTextColor={colors.muted}
              returnKeyType="go"
              secureTextEntry
              style={[textStyle, styles.input]}
              textContentType={isRegistering ? 'newPassword' : 'password'}
              value={password}
            />
          </View>

          {isRegistering ? (
            <View style={styles.questionnaire}>
              <Text style={[textStyle, styles.questionnaireTitle]}>Personalize suas recomendações</Text>
              <Text style={[textStyle, styles.questionnaireDescription]}>
                Suas respostas ajudam a priorizar exercícios. Você pode alterá-las no perfil depois.
              </Text>
              {renderChoiceGroup(
                'Qual esforço parece confortável para você?',
                difficultyOptions,
                targetDifficulty,
                setTargetDifficulty,
              )}
              {renderChoiceGroup(
                'Em qual posição prefere se exercitar?',
                positionOptions,
                preferredPosition,
                setPreferredPosition,
              )}
              {renderChoiceGroup(
                'Qual é seu objetivo principal?',
                exerciseGoalOptions,
                exerciseGoal,
                setExerciseGoal,
              )}
            </View>
          ) : null}

          {error ? (
            <Text accessibilityRole="alert" style={[textStyle, styles.error]}>
              {error}
            </Text>
          ) : null}

          <TouchableOpacity
            accessibilityRole="button"
            disabled={isSubmitting}
            onPress={submit}
            style={[styles.submitButton, isSubmitting && styles.disabled]}
          >
            <Text style={[textStyle, styles.submitText]}>
              {isSubmitting
                ? 'Aguarde...'
                : isRegistering
                  ? 'Criar minha conta'
                  : 'Entrar'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={isRegistering ? 'Já tenho uma conta. Entrar' : 'Criar uma conta nova'}
            disabled={isSubmitting}
            onPress={() => setMode(isRegistering ? 'login' : 'register')}
            style={styles.switchMode}
          >
            <Text style={[textStyle, styles.switchText]}>
              {isRegistering ? 'Já tem uma conta? Entrar' : 'Ainda não tem conta? Cadastre-se'}
            </Text>
          </TouchableOpacity>

          <Text style={[textStyle, styles.privacy, { fontSize: 12 * fontScale }]}>
            A senha é protegida no servidor. Não pedimos informações médicas para recomendar exercícios.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = {
  screen: {
    flex: 1,
    backgroundColor: '#10151D',
  },
  keyboard: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: Platform.OS === 'android' ? 48 : 24,
  },
  accessibilityActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginBottom: 8,
  },
  accessibilityButton: {
    minWidth: 42,
    minHeight: 42,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#303D49',
    backgroundColor: '#19212C',
  },
  accessibilityText: {
    fontWeight: '700',
  },
  brandMark: {
    width: 58,
    height: 58,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#B9E58A',
    marginBottom: 20,
  },
  brandLetter: {
    color: '#253A2B',
    fontSize: 32,
    fontWeight: '800',
  },
  title: {
    fontSize: 27,
    lineHeight: 35,
    fontWeight: '700',
    marginBottom: 6,
  },
  subtitle: {
    color: '#AFBBC2',
    marginBottom: 20,
  },
  field: {
    marginBottom: 13,
  },
  questionnaire: {
    gap: 12,
    marginBottom: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#344956',
    borderRadius: 14,
    backgroundColor: '#19212C',
  },
  questionnaireTitle: {
    fontWeight: '700',
    color: '#A8D9E8',
  },
  questionnaireDescription: {
    color: '#AFBBC2',
    fontSize: 13,
    lineHeight: 18,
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
    minWidth: 96,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#303D49',
    borderRadius: 12,
    backgroundColor: '#10151D',
  },
  preferenceOptionText: {
    textAlign: 'center',
  },
  selectedPreferenceOption: {
    borderColor: '#B9E58A',
    backgroundColor: '#253A2B',
  },
  selectedPreferenceText: {
    color: '#B9E58A',
    fontWeight: '700',
  },
  label: {
    fontWeight: '700',
    marginBottom: 6,
  },
  input: {
    minHeight: 54,
    borderWidth: 1,
    borderColor: '#303D49',
    borderRadius: 13,
    paddingHorizontal: 14,
    backgroundColor: '#19212C',
  },
  error: {
    color: '#FFB0A8',
    marginVertical: 8,
  },
  submitButton: {
    minHeight: 56,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 15,
    backgroundColor: '#B9E58A',
    marginTop: 7,
  },
  submitText: {
    color: '#253A2B',
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.6,
  },
  switchMode: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  switchText: {
    color: '#A8D9E8',
    fontWeight: '700',
    textAlign: 'center',
  },
  privacy: {
    color: '#AFBBC2',
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
    marginTop: 4,
  },
};
