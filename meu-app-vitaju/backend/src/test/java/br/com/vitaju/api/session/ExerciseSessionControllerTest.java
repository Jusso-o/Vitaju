package br.com.vitaju.api.session;

import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.net.URI;
import java.time.Instant;
import java.util.UUID;
import br.com.vitaju.api.account.AccountRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:vitaju;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.database-platform=org.hibernate.dialect.H2Dialect"
})
class ExerciseSessionControllerTest {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AccountRepository accountRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void registrationHashesPasswordAndIssuesBearerToken() throws Exception {
        String email = uniqueEmail();
        String token = register(email);

        assertTrue(token.length() > 30);
        var account = accountRepository.findByEmail(email).orElseThrow();
        assertTrue(passwordEncoder.matches("strong-pass-123", account.getPasswordHash()));
        assertNotEquals("strong-pass-123", account.getPasswordHash());
    }

    @Test
    void preventsDuplicateAccountsIgnoringEmailCase() throws Exception {
        String email = uniqueEmail();
        register(email);

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "displayName": "Outra pessoa",
                                  "email": "%s",
                                  "password": "another-pass-123"
                                }
                                """.formatted(email.toUpperCase())))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message", is("Este e-mail já está cadastrado.")));
    }

    @Test
    void savesRecommendationAnswersProvidedDuringRegistration() throws Exception {
        String response = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "displayName": "Pessoa de teste",
                                  "email": "%s",
                                  "password": "strong-pass-123",
                                  "targetDifficulty": "EASY",
                                  "preferredPosition": "SUPPORTED_STANDING",
                                  "exerciseGoal": "BALANCE"
                                }
                                """.formatted(uniqueEmail())))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        String token = objectMapper.readTree(response).get("accessToken").asText();

        mockMvc.perform(get("/api/me/preferences")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.targetDifficulty", is("EASY")))
                .andExpect(jsonPath("$.preferredPosition", is("SUPPORTED_STANDING")))
                .andExpect(jsonPath("$.exerciseGoal", is("BALANCE")));

        mockMvc.perform(put("/api/me/preferences")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "targetDifficulty": "MEDIUM",
                                  "preferredPosition": "SEATED"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.exerciseGoal", is("BALANCE")));
    }

    @Test
    void protectsPrivateEndpointsAndRevokesLoggedOutToken() throws Exception {
        mockMvc.perform(get("/api/recommendations"))
                .andExpect(status().isUnauthorized());

        String token = register(uniqueEmail());
        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/auth/logout")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/auth/me")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void createsAndReadsSessionAndAwardsPersistentProgress() throws Exception {
        String token = register(uniqueEmail());
        String request = """
                {
                  "exerciseId": "bracos",
                  "movementCount": 3,
                  "detectedFrames": 84,
                  "durationSeconds": 90,
                  "startedAt": "%s"
                }
                """.formatted(Instant.now());

        String location = mockMvc.perform(post("/api/sessions")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isCreated())
                .andExpect(header().exists("Location"))
                .andExpect(jsonPath("$.exerciseId", is("bracos")))
                .andExpect(jsonPath("$.exerciseName", is("Mobilidade dos braços")))
                .andExpect(jsonPath("$.movementCount", is(3)))
                .andReturn()
                .getResponse()
                .getHeader("Location");

        mockMvc.perform(get(URI.create(location).getPath())
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.detectedFrames", is(84)))
                .andExpect(jsonPath("$.durationSeconds", is(90)));

        mockMvc.perform(get("/api/me/progress")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completedSessions", is(1)))
                .andExpect(jsonPath("$.experiencePoints", is(20)))
                .andExpect(jsonPath("$.firstSessionUnlocked", is(true)));
    }

    @Test
    void keepsSessionsPrivateBetweenAccounts() throws Exception {
        String ownerToken = register(uniqueEmail());
        String otherToken = register(uniqueEmail());
        String request = """
                {
                  "exerciseId": "bracos",
                  "movementCount": 1,
                  "detectedFrames": 10,
                  "durationSeconds": 20,
                  "startedAt": "%s"
                }
                """.formatted(Instant.now());

        String location = mockMvc.perform(post("/api/sessions")
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getHeader("Location");

        mockMvc.perform(get("/api/sessions")
                        .header("Authorization", bearer(otherToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()", is(0)));

        mockMvc.perform(get(URI.create(location).getPath())
                        .header("Authorization", bearer(otherToken)))
                .andExpect(status().isNotFound());
    }

    @Test
    void recommendsExercisesUsingSavedDifficultyAndPositionPreferences() throws Exception {
        String token = register(uniqueEmail());

        mockMvc.perform(put("/api/me/preferences")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "targetDifficulty": "EASY",
                                  "preferredPosition": "SEATED"
                                }
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/recommendations")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.model", is("vitaju-curated-logistic-regression-v1")))
                .andExpect(jsonPath("$.trainingExamples", is(120)))
                .andExpect(jsonPath("$.recommendations.length()", is(3)))
                .andExpect(jsonPath("$.recommendations[0].exerciseId", is("bracos")))
                .andExpect(jsonPath("$.recommendations[0].suitabilityScore").isNumber());

        mockMvc.perform(put("/api/me/preferences")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "targetDifficulty": "HARD",
                                  "preferredPosition": "SUPPORTED_STANDING"
                                }
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/recommendations")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recommendations[0].difficulty", is("HARD")));

        mockMvc.perform(put("/api/me/preferences")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "targetDifficulty": "MEDIUM",
                                  "preferredPosition": "SUPPORTED_STANDING",
                                  "exerciseGoal": "MOBILITY"
                                }
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/recommendations")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recommendations[0].exerciseId", is("inclinacao_lateral")));

        mockMvc.perform(put("/api/me/preferences")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "targetDifficulty": "MEDIUM",
                                  "preferredPosition": "SUPPORTED_STANDING",
                                  "exerciseGoal": "BALANCE"
                                }
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/recommendations")
                        .header("Authorization", bearer(token)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recommendations[0].exerciseId", is("marcha")));
    }

    @Test
    void rejectsNegativeMovementCount() throws Exception {
        String token = register(uniqueEmail());
        String startedAt = Instant.now().toString();
        mockMvc.perform(post("/api/sessions")
                        .header("Authorization", bearer(token))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "exerciseId": "bracos",
                                  "movementCount": -1,
                                  "detectedFrames": 0,
                                  "durationSeconds": 10,
                                  "startedAt": "%s"
                                }
                                """.formatted(startedAt)))
                .andExpect(status().isBadRequest());
    }

    private String register(String email) throws Exception {
        String response = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "displayName": "Pessoa de teste",
                                  "email": "%s",
                                  "password": "strong-pass-123"
                                }
                                """.formatted(email)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();
        JsonNode json = objectMapper.readTree(response);
        return json.get("accessToken").asText();
    }

    private static String uniqueEmail() {
        return UUID.randomUUID() + "@vitaju.test";
    }

    private static String bearer(String token) {
        return "Bearer " + token;
    }
}
