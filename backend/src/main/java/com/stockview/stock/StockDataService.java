package com.stockview.stock;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.LocalDate;
import java.util.Map;
import java.util.function.Consumer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;
import org.springframework.web.server.ResponseStatusException;

@Service
public class StockDataService {
    private final RestClient restClient;
    private final String apiKey;
    private final String baseUrl;

    public StockDataService(
            RestClient restClient,
            @Value("${app.finnhub.api-key:}") String apiKey,
            @Value("${app.finnhub.base-url}") String baseUrl) {
        this.restClient = restClient;
        this.apiKey = apiKey;
        this.baseUrl = baseUrl;
    }

    @Cacheable(cacheNames = "stockSearch", key = "#query.trim().toLowerCase(T(java.util.Locale).ROOT)",
            unless = "#result == null || #result.isEmpty() || #result.has('error')")
    public JsonNode search(String query) {
        return get("/search", uri -> uri.queryParam("q", query));
    }

    @Cacheable(cacheNames = "stockQuote",
            unless = "#result == null || #result.isEmpty() || #result.has('error')")
    public JsonNode quote(String symbol) {
        return get("/quote", uri -> uri.queryParam("symbol", symbol));
    }

    @Cacheable(cacheNames = "stockProfile",
            unless = "#result == null || #result.isEmpty() || #result.has('error')")
    public JsonNode profile(String symbol) {
        return get("/stock/profile2", uri -> uri.queryParam("symbol", symbol));
    }

    @Cacheable(cacheNames = "stockNews",
            unless = "#result == null || #result.isEmpty() || #result.has('error')")
    public JsonNode news(String symbol, LocalDate from, LocalDate to) {
        return get("/company-news", uri -> uri
                .queryParam("symbol", symbol)
                .queryParam("from", from)
                .queryParam("to", to));
    }

    @Cacheable(cacheNames = "stockFeatures",
            unless = "#result == null || #result.isEmpty() || #result.has('error')")
    public JsonNode feature(String path, Map<String, String> parameters) {
        return get(path, uri -> parameters.forEach(uri::queryParam));
    }

    @Cacheable(cacheNames = "marketStatus",
            unless = "#result == null || #result.isEmpty() || #result.has('error')")
    public JsonNode marketStatus(String exchange) {
        return get("/stock/market-status", uri -> uri.queryParam("exchange", exchange));
    }

    private JsonNode get(
            String path,
            Consumer<UriComponentsBuilder> parameters) {
        if (apiKey.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE, "Stock data provider is not configured");
        }
        try {
            var uriBuilder = UriComponentsBuilder.fromUriString(baseUrl + path);
            parameters.accept(uriBuilder);
            return restClient.get()
                    .uri(uriBuilder.build().encode().toUri())
                    .header("X-Finnhub-Token", apiKey)
                    .retrieve()
                    .body(JsonNode.class);
        } catch (org.springframework.web.client.RestClientResponseException exception) {
            if (exception.getStatusCode().value() == 429) {
                throw new ResponseStatusException(
                        HttpStatus.TOO_MANY_REQUESTS, "Stock data rate limit reached. Try again later.");
            }
            if (exception.getStatusCode().value() == 403) {
                throw new ResponseStatusException(
                        HttpStatus.SERVICE_UNAVAILABLE, "This data is not available for the configured Finnhub subscription.");
            }
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY, "Stock data provider request failed");
        } catch (org.springframework.web.client.ResourceAccessException exception) {
            throw new ResponseStatusException(
                    HttpStatus.GATEWAY_TIMEOUT, "Stock data provider is unavailable");
        }
    }
}
