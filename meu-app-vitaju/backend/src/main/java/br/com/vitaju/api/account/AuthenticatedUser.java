package br.com.vitaju.api.account;

public record AuthenticatedUser(Long id, String email, String tokenHash) {
}
