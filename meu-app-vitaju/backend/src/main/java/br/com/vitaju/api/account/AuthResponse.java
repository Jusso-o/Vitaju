package br.com.vitaju.api.account;

public record AuthResponse(String accessToken, String tokenType, UserResponse user) {
}
