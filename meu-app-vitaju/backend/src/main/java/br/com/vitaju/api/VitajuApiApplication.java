package br.com.vitaju.api;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;

@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class VitajuApiApplication {
    public static void main(String[] args) {
        SpringApplication.run(VitajuApiApplication.class, args);
    }
}
