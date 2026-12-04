package br.com.vitaju.api.account;

public record UserResponse(Long id, String displayName, String email) {
    public static UserResponse from(Account account) {
        return new UserResponse(account.getId(), account.getDisplayName(), account.getEmail());
    }
}
