package com.stockview.stock;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.Pattern;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@Validated
@RestController
@RequestMapping("/api/stock-features")
public class StockFeatureController {
    private static final String SYMBOL_PATTERN = "^[A-Za-z0-9.\\-]{1,20}$";
    private static final Map<String, String> SYMBOL_FEATURES = Map.of(
            "metrics", "/stock/metric",
            "peers", "/stock/peers",
            "recommendations", "/stock/recommendation",
            "earnings", "/stock/earnings",
            "filings", "/stock/filings",
            "reported-financials", "/stock/financials-reported");
    private static final Map<String, String> DATED_FEATURES = Map.of(
            "insider-sentiment", "/stock/insider-sentiment",
            "insider-transactions", "/stock/insider-transactions",
            "dividends", "/stock/dividend",
            "lobbying", "/stock/lobbying",
            "government-spending", "/stock/usa-spending",
            "patents", "/stock/uspto-patent",
            "visa-applications", "/stock/visa-application");
    private final StockDataService stockDataService;

    public StockFeatureController(StockDataService stockDataService) {
        this.stockDataService = stockDataService;
    }

    @GetMapping("/companies/{symbol}/{feature}")
    public JsonNode companyFeature(
            @PathVariable @Pattern(regexp = SYMBOL_PATTERN) String symbol,
            @PathVariable String feature,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        String path = SYMBOL_FEATURES.get(feature);
        Map<String, String> params = new LinkedHashMap<>();
        params.put("symbol", symbol.toUpperCase(Locale.ROOT));
        if (path != null) {
            if (from != null || to != null) {
                throw badRequest("Date filters are not supported for this feature");
            }
            if (feature.equals("metrics")) params.put("metric", "all");
            if (feature.equals("earnings")) params.put("limit", "4");
            return stockDataService.feature(path, Map.copyOf(params));
        }
        path = DATED_FEATURES.get(feature);
        if (path == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown stock feature");
        addDates(params, from, to, 365);
        return stockDataService.feature(path, Map.copyOf(params));
    }

    @GetMapping("/market/{feature}")
    public JsonNode marketFeature(
            @PathVariable String feature,
            @RequestParam(defaultValue = "US") @Pattern(regexp = "^[A-Za-z0-9.\\-]{1,15}$") String exchange,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        String normalizedExchange = exchange.toUpperCase(Locale.ROOT);
        Map<String, String> params = new LinkedHashMap<>();
        switch (feature) {
            case "status":
                rejectDates(from, to);
                return stockDataService.marketStatus(normalizedExchange);
            case "holidays":
            case "symbols":
                rejectDates(from, to);
                params.put("exchange", normalizedExchange);
                return stockDataService.feature(feature.equals("holidays")
                        ? "/stock/market-holiday" : "/stock/symbol", Map.copyOf(params));
            case "news":
                rejectDates(from, to);
                return stockDataService.feature("/news", Map.of("category", "general"));
            case "fda-calendar":
                rejectDates(from, to);
                return stockDataService.feature("/fda-advisory-committee-calendar", Map.of());
            case "ipo-calendar":
            case "earnings-calendar":
                if (from == null && to == null) {
                    LocalDate today = LocalDate.now(ZoneOffset.UTC);
                    from = today.minusDays(30);
                    to = today.plusDays(30);
                }
                addDates(params, from, to, 30);
                return stockDataService.feature(feature.equals("ipo-calendar")
                        ? "/calendar/ipo" : "/calendar/earnings", Map.copyOf(params));
            default:
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown market feature");
        }
    }

    private void addDates(Map<String, String> params, LocalDate from, LocalDate to, int days) {
        LocalDate end = to == null ? LocalDate.now(ZoneOffset.UTC) : to;
        LocalDate start = from == null ? end.minusDays(days) : from;
        if (start.isAfter(end) || start.isBefore(end.minusDays(366))) {
            throw badRequest("Date range must be ordered and no longer than 366 days");
        }
        params.put("from", start.toString());
        params.put("to", end.toString());
    }

    private void rejectDates(LocalDate from, LocalDate to) {
        if (from != null || to != null) throw badRequest("Date filters are not supported for this feature");
    }

    private ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
