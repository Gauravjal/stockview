package com.stockview.config;

import com.stockview.security.JwtAuthenticationFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
public class SecurityConfig {
    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            JwtAuthenticationFilter jwtAuthenticationFilter) throws Exception {
        return http
                .csrf(csrf -> csrf.disable())
                .httpBasic(basic -> basic.disable())
                .formLogin(form -> form.disable())
                .exceptionHandling(exceptions -> exceptions.authenticationEntryPoint(
                        new org.springframework.security.web.authentication.HttpStatusEntryPoint(
                                HttpStatus.UNAUTHORIZED)))
                .sessionManagement(session ->
                        session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(authorize -> authorize
                        .requestMatchers(HttpMethod.GET, "/", "/index.html", "/static/**",
                                "/favicon.ico", "/manifest.json", "/robots.txt",
                                "/trend.png", "/logo192.png", "/logo512.png").permitAll()
                        .requestMatchers(HttpMethod.POST, "/api/auth", "/api/users").permitAll()
                        .requestMatchers("/api/health", "/api/stocks/**", "/api/stock-features/**").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/auth").authenticated()
                        .requestMatchers(HttpMethod.PUT, "/api/users/stocks").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/profile/users").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/profile/me").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/profile").authenticated()
                        .requestMatchers(HttpMethod.PUT, "/api/profile/experience", "/api/profile/education").authenticated()
                        .requestMatchers(HttpMethod.DELETE, "/api/profile/me",
                                "/api/profile/experience/**", "/api/profile/education/**",
                                "/api/profile/users/**").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/profile/popularUser").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/profile/**").permitAll()
                        .anyRequest().denyAll())
                .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                .build();
    }
}
