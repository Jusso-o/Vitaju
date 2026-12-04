package br.com.vitaju.api.account;

import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/me/preferences")
public class UserPreferenceController {
    private final UserPreferenceService preferenceService;

    public UserPreferenceController(UserPreferenceService preferenceService) {
        this.preferenceService = preferenceService;
    }

    @GetMapping
    public UserPreferenceResponse get(@AuthenticationPrincipal AuthenticatedUser user) {
        return preferenceService.get(user.id());
    }

    @PutMapping
    public UserPreferenceResponse update(
            @AuthenticationPrincipal AuthenticatedUser user,
            @Valid @RequestBody UserPreferenceRequest request) {
        return preferenceService.update(user.id(), request);
    }
}
