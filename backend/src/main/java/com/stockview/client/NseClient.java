package com.stockview.client;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
public class NseClient {

    private static final String USER_AGENT =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

    private final ObjectMapper objectMapper;
    private final String pageUrl;
    private final String apiUrl;

    public NseClient(
            ObjectMapper objectMapper,
            @Value("${nse.page-url:}") String pageUrl,
            @Value("${nse.api-url:}") String apiUrl) {
        this.objectMapper = objectMapper;
        this.pageUrl = pageUrl;
        this.apiUrl = apiUrl;
    }

    public List<Map<String, Object>> fetchShareholding(String symbol) {
        if (pageUrl.isBlank() || apiUrl.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "NSE shareholding endpoints are not configured (set nse.page-url and nse.api-url)");
        }

        CookieManager cookieManager = new CookieManager();
        cookieManager.setCookiePolicy(CookiePolicy.ACCEPT_ALL);

        HttpClient client = HttpClient.newBuilder()
                .cookieHandler(cookieManager)
                .connectTimeout(Duration.ofSeconds(10))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();

        try {
            HttpRequest warmupRequest = HttpRequest.newBuilder()
                    .uri(URI.create(pageUrl))
                    .timeout(Duration.ofSeconds(15))
                    .header("User-Agent", USER_AGENT)
                    .header("Accept", "text/html,application/xhtml+xml")
                    .header("Accept-Language", "en-US,en;q=0.9")
                    .GET()
                    .build();
            client.send(warmupRequest, HttpResponse.BodyHandlers.discarding());

            String encoded = URLEncoder.encode(symbol, StandardCharsets.UTF_8);
            HttpRequest apiRequest = HttpRequest.newBuilder()
                    .uri(URI.create(apiUrl + encoded))
                    .timeout(Duration.ofSeconds(15))
                    .header("User-Agent", USER_AGENT)
                    .header("Accept", "application/json")
                    .header("Accept-Language", "en-US,en;q=0.9")
                    .header("Referer", pageUrl)
                    .GET()
                    .build();

            HttpResponse<String> response = client.send(apiRequest, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_GATEWAY,
                        "NSE returned HTTP " + response.statusCode() + " for shareholding data");
            }

            return objectMapper.readValue(
                    response.body(), new TypeReference<List<Map<String, Object>>>() {});
        } catch (ResponseStatusException ex) {
            throw ex;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY, "Interrupted while fetching NSE shareholding data", ex);
        } catch (IOException ex) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY, "Failed to fetch NSE shareholding data", ex);
        }
    }
}
