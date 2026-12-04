package br.com.vitaju.api.session;

import br.com.vitaju.api.account.AuthenticatedUser;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@RequestMapping("/api/sessions")
public class ExerciseSessionController {
    private final ExerciseSessionService sessionService;

    public ExerciseSessionController(ExerciseSessionService sessionService) {
        this.sessionService = sessionService;
    }

    @PostMapping
    public ResponseEntity<ExerciseSessionResponse> create(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody CreateExerciseSessionRequest request) {
        ExerciseSessionResponse saved = sessionService.create(user.id(), request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(saved.id())
                .toUri();
        return ResponseEntity.created(location).body(saved);
    }

    @GetMapping
    public List<ExerciseSessionResponse> listRecent(@AuthenticationPrincipal AuthenticatedUser user) {
        return sessionService.listRecent(user.id());
    }

    @GetMapping("/{id}")
    public ResponseEntity<ExerciseSessionResponse> getById(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable Long id) {
        return sessionService.getById(user.id(), id)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }
}
