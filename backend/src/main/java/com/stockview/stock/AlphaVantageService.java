package com.stockview.stock;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;

@Service
public class AlphaVantageService {
    private final RestClient restClient;
    private final ObjectMapper objectMapper;
    private final String apiKey;
    private final String baseUrl;

    public AlphaVantageService(RestClient restClient, ObjectMapper objectMapper,
            @Value("${app.alpha-vantage.api-key:}") String apiKey,
            @Value("${app.alpha-vantage.base-url}") String baseUrl) {
        this.restClient = restClient;
        this.objectMapper = objectMapper;
        this.apiKey = apiKey;
        this.baseUrl = baseUrl;
    }

    @Cacheable(cacheNames = "alphaDailyHistory", sync = true)
    public List<DailyCandle> dailyHistory(String symbol) {
        JsonNode response = request(symbol, "TIME_SERIES_DAILY", true);
        JsonNode series = response.path("Time Series (Daily)");
        if (!series.isObject() || series.isEmpty()) throw invalidResponse();
        List<DailyCandle> candles = new ArrayList<>();
        var fields = series.fields();
        while (fields.hasNext()) {
            var entry = fields.next();
            try {
                JsonNode values = entry.getValue();
                candles.add(new DailyCandle(LocalDate.parse(entry.getKey()),
                        number(values, "1. open"), number(values, "2. high"),
                        number(values, "3. low"), number(values, "4. close"),
                        number(values, "5. volume")));
            } catch (DateTimeParseException | NumberFormatException exception) {
                throw invalidResponse();
            }
        }
        candles.sort(Comparator.comparing(DailyCandle::date));
        return List.copyOf(candles);
    }

    @Cacheable(cacheNames = "alphaEarnings", sync = true)
    public JsonNode earnings(String symbol) {
        JsonNode response = request(symbol, "EARNINGS", false);
        if (!response.path("symbol").isTextual()
                || !response.path("symbol").asText().equalsIgnoreCase(symbol)
                || !response.path("quarterlyEarnings").isArray()) {
            throw invalidResponse();
        }
        return response.path("quarterlyEarnings");
    }

    private JsonNode request(String symbol, String function, boolean compact) {
        if (apiKey.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Alpha Vantage API key is not configured");
        }
        JsonNode response;
        try {
            var uri = UriComponentsBuilder.fromUriString(baseUrl)
                    .queryParam("function", function)
                    .queryParam("symbol", symbol);
            if (compact) uri.queryParam("outputsize", "compact");
            response = restClient.get().uri(uri.queryParam("apikey", apiKey)
                    .build().encode().toUri()).retrieve().body(JsonNode.class);
        } catch (RestClientResponseException exception) {
            if (exception.getStatusCode().value() == 429) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                        "Alpha Vantage rate limit reached. Try again later.");
            }
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "Alpha Vantage request failed");
        } catch (ResourceAccessException exception) {
            throw new ResponseStatusException(HttpStatus.GATEWAY_TIMEOUT,
                    "Alpha Vantage is unavailable");
        } catch (RestClientException exception) {
            throw invalidResponse();
        }
        if (response == null || !response.isObject()) {
            throw invalidResponse();
        }
        if (response.has("Note") || response.has("Information")) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Alpha Vantage could not provide data. Check your API key, quota, and subscription.");
        }
        if (response.has("Error Message")) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                    "Alpha Vantage could not find data for this symbol");
        }
        return response;
    }

    public JsonNode toCandleResponse(List<DailyCandle> history, LocalDate from, LocalDate to) {
        ObjectNode result = objectMapper.createObjectNode();
        var times = result.putArray("t");
        var opens = result.putArray("o");
        var highs = result.putArray("h");
        var lows = result.putArray("l");
        var closes = result.putArray("c");
        var volumes = result.putArray("v");
        for (DailyCandle candle : history) {
            if (candle.date().isBefore(from) || candle.date().isAfter(to)) continue;
            times.add(candle.date().atStartOfDay(ZoneOffset.UTC).toEpochSecond());
            opens.add(candle.open());
            highs.add(candle.high());
            lows.add(candle.low());
            closes.add(candle.close());
            volumes.add(candle.volume());
        }
        result.put("s", times.isEmpty() ? "no_data" : "ok");
        result.put("historyLimit", "Latest 100 trading days");
        return result;
    }

    private double number(JsonNode node, String field) {
        JsonNode value = node.path(field);
        if (!value.isNumber() && !value.isTextual()) throw invalidResponse();
        double parsed = Double.parseDouble(value.asText());
        if (!Double.isFinite(parsed)) throw invalidResponse();
        return parsed;
    }

    private ResponseStatusException invalidResponse() {
        return new ResponseStatusException(HttpStatus.BAD_GATEWAY,
                "Alpha Vantage returned invalid data");
    }

    public record DailyCandle(LocalDate date, double open, double high, double low,
            double close, double volume) {}
}
