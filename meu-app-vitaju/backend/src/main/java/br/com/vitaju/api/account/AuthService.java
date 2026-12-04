package br.com.vitaju.api.account;

import br.com.vitaju.api.exercise.DifficultyLevel;
import br.com.vitaju.api.exercise.ExerciseGoal;
import br.com.vitaju.api.exercise.PositionPreference;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {
    private static final Duration SESSION_TTL = Duration.ofDays(30);
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final AccountRepository accountRepository;
    private final AuthSessionRepository authSessionRepository;
    private final UserPreferenceRepository preferenceRepository;
    private final PasswordEncoder passwordEncoder;

    public AuthService(
            AccountRepository accountRepository,
            AuthSessionRepository authSessionRepository,
            UserPreferenceRepository preferenceRepository,
            PasswordEncoder passwordEncoder) {
        this.accountRepository = accountRepository;
        this.authSessionRepository = authSessionRepository;
        this.preferenceRepository = preferenceRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String email = normalizeEmail(request.email());
        if (accountRepository.existsByEmail(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Este e-mail já está cadastrado.");
        }
        if (request.password().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A senha excede o limite suportado.");
        }

        Account account = accountRepository.save(new Account(
                request.displayName().trim(),
                email,
                passwordEncoder.encode(request.password())));
        preferenceRepository.save(new UserPreference(
                account,
                request.targetDifficulty() == null ? DifficultyLevel.MEDIUM : request.targetDifficulty(),
                request.preferredPosition() == null ? PositionPreference.SEATED : request.preferredPosition(),
                request.exerciseGoal() == null ? ExerciseGoal.GENERAL_ACTIVITY : request.exerciseGoal()));
        return createSession(account);
    }

    @Transactional
    public AuthResponse login(LoginRequest request) {
        String email = normalizeEmail(request.email());
        Account account = accountRepository.findByEmail(email)
                .filter(candidate -> passwordEncoder.matches(request.password(), candidate.getPasswordHash()))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "E-mail ou senha inválidos."));
        return createSession(account);
    }

    @Transactional(readOnly = true)
    public Optional<AuthenticatedUser> authenticate(String rawToken) {
        if (rawToken == null || rawToken.isBlank() || rawToken.length() > 128) {
            return Optional.empty();
        }
        String tokenHash = hashToken(rawToken);
        return authSessionRepository.findByTokenHashAndExpiresAtAfter(tokenHash, Instant.now())
                .map(session -> new AuthenticatedUser(
                        session.getUser().getId(),
                        session.getUser().getEmail(),
                        session.getTokenHash()));
    }

    @Transactional
    public void logout(String tokenHash) {
        authSessionRepository.deleteById(tokenHash);
    }

    @Transactional(readOnly = true)
    public Account getAccount(Long accountId) {
        return accountRepository.findById(accountId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Conta não encontrada."));
    }

    private AuthResponse createSession(Account account) {
        authSessionRepository.deleteByExpiresAtBefore(Instant.now());
        byte[] tokenBytes = new byte[32];
        SECURE_RANDOM.nextBytes(tokenBytes);
        String accessToken = Base64.getUrlEncoder().withoutPadding().encodeToString(tokenBytes);
        String tokenHash = hashToken(accessToken);

        authSessionRepository.save(new AuthSession(
                tokenHash,
                account,
                Instant.now().plus(SESSION_TTL)));
        return new AuthResponse(accessToken, "Bearer", UserResponse.from(account));
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase(java.util.Locale.ROOT);
    }

    private static String hashToken(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 não está disponível nesta JVM.", exception);
        }
    }
}
