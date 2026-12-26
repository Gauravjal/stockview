package com.stockview.user;

import com.stockview.security.JwtService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Map;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class AuthController {
    private static final Pattern STOCK_SYMBOL = Pattern.compile("^[A-Za-z0-9.\\-]{1,20}$");
    private final UserRepository userRepository;
    private final BCryptPasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthController(UserRepository userRepository, JwtService jwtService) {
        this.userRepository = userRepository;
        this.jwtService = jwtService;
        this.passwordEncoder = new BCryptPasswordEncoder();
    }

    @PostMapping("/users")
    public Map<String, String> register(@Valid @RequestBody RegisterRequest request) {
        requireBcryptLength(request.password());
        String email = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "User already exists");
        }
        var user = new UserDocument();
        user.setUsername(request.username().trim());
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(request.password()));
        user.getStocks().add(new UserDocument.StockEntry("AAPL"));
        try {
            userRepository.save(user);
        } catch (org.springframework.dao.DuplicateKeyException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "User already exists");
        }
        return Map.of("token", jwtService.createToken(user.getId()));
    }

    @PostMapping("/auth")
    public Map<String, String> login(@Valid @RequestBody LoginRequest request) {
        requireBcryptLength(request.password());
        var user = userRepository.findByEmailIgnoreCase(request.email().trim())
                .filter(found -> passwordEncoder.matches(request.password(), found.getPassword()))
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "Invalid Credentials"));
        return Map.of("token", jwtService.createToken(user.getId()));
    }

    @GetMapping("/auth")
    public UserResponse currentUser(Authentication authentication) {
        return userRepository.findById((String) authentication.getPrincipal())
                .map(UserResponse::from)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
    }

    @PutMapping("/users/stocks")
    public UserResponse toggleStock(
            Authentication authentication,
            @RequestBody StockRequest request) {
        if (request.stockSymbol() == null || !STOCK_SYMBOL.matcher(request.stockSymbol()).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid stock symbol");
        }
        var user = userRepository.findById((String) authentication.getPrincipal())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));
        String symbol = request.stockSymbol().toUpperCase();
        boolean removed = user.getStocks().removeIf(
                stock -> stock.getStockSymbol().equalsIgnoreCase(symbol));
        if (!removed) {
            user.getStocks().add(0, new UserDocument.StockEntry(symbol));
        }
        return UserResponse.from(userRepository.save(user));
    }

    public record RegisterRequest(
            @NotBlank @Size(max = 80) String username,
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(min = 6, max = 72) String password) {}

    public record LoginRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(max = 72) String password) {}

    public record StockRequest(String stockSymbol) {}

    private void requireBcryptLength(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Password must be at most 72 UTF-8 bytes");
        }
    }
}
